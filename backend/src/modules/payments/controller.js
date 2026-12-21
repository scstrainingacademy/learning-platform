import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import { ObjectId } from 'mongodb';
import { getAuthenticatedUser, getDatabase } from '../auth/service.js';
import { initializeCatalog, recordAdminAction } from '../../data/persistent-store.js';
import { createNotification } from '../notifications/service.js';
import {
  getInstallmentAmountMinor,
  getNextInstallmentDueAt,
  isInstallmentEligible,
} from './installments.js';
import {
  calculateConfiguredTax,
  createImmutablePurchaseSnapshot,
  ensureBillingWork,
  getBillingSettings,
  isBillingEnabled,
  validateBillingDetails,
} from './billing-service.js';

const indianStateCodes = new Set([
  '01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12',
  '13', '14', '15', '16', '17', '18', '19', '20', '21', '22', '23', '24',
  '26', '27', '29', '30', '31', '32', '33', '34', '35', '36', '37', '38',
]);

function makeError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

async function applyInstallmentPayment(database, order) {
  const [courseId] = order.courseIds || [];
  if (order.courseIds?.length !== 1 || order.mockInterviewIds?.length || !courseId) {
    throw makeError('Installment payments must be for one course at a time.', 409);
  }

  const enrollments = database.collection('enrollments');
  const paymentOrderId = order.razorpayOrderId;
  const enrollment = await enrollments.findOne({ userId: order.userId, courseId });
  if (enrollment?.installmentPaymentOrderIds?.includes(paymentOrderId)) {
    await database.collection('orders').updateOne(
      { _id: order._id },
      { $unset: { installmentSettlementPending: '' } },
    );
    return enrollment;
  }

  const totalMinor = Number(order.installmentTotalMinor);
  const paidMinor = Number(enrollment?.installmentPaidMinor || 0);
  if (!isInstallmentEligible(totalMinor)
    || !Number.isSafeInteger(paidMinor) || paidMinor < 0 || paidMinor >= totalMinor) {
    throw makeError('The installment plan balance is invalid.', 409);
  }
  if (enrollment && (!enrollment.installmentPlan
    || Number(enrollment.installmentTotalMinor) !== totalMinor)) {
    throw makeError('This course does not have an active installment plan.', 409);
  }
  if (enrollment?.nextInstallmentDueAt && enrollment.nextInstallmentDueAt > new Date()) {
    throw makeError('The next installment is not due yet.', 409);
  }

  const expectedBaseMinor = getInstallmentAmountMinor(totalMinor - paidMinor);
  const orderBaseMinor = Number(order.installmentBaseAmountMinor ?? order.amountMinor);
  const expectedGrossMinor = Number(order.taxSummary?.grossMinor ?? order.amountMinor);
  if (orderBaseMinor !== expectedBaseMinor || expectedGrossMinor !== Number(order.amountMinor)) {
    throw makeError('The installment amount does not match the outstanding balance.', 409);
  }

  const paidGrossBeforeMinor = Number(enrollment?.installmentPaidGrossMinor ?? paidMinor);
  if (!Number.isSafeInteger(paidGrossBeforeMinor) || paidGrossBeforeMinor < 0
    || Number(order.installmentPaidMinorBefore ?? paidMinor) !== paidMinor
    || Number(order.installmentPaidGrossMinorBefore ?? paidGrossBeforeMinor) !== paidGrossBeforeMinor) {
    throw makeError('The installment payment history is invalid.', 409);
  }
  const paidAt = order.paidAt || new Date();
  const dueAt = getNextInstallmentDueAt(paidAt);
  const paidAfterMinor = paidMinor + expectedBaseMinor;
  const paidGrossAfterMinor = paidGrossBeforeMinor + Number(order.amountMinor);
  const remainingAfterMinor = totalMinor - paidAfterMinor;
  const updateFilter = {
    userId: order.userId,
    courseId,
    installmentPaymentOrderIds: { $ne: paymentOrderId },
    ...(enrollment ? { installmentPaidMinor: enrollment.installmentPaidMinor || 0 } : {}),
  };
  try {
    const result = await enrollments.updateOne(
      updateFilter,
      {
        $setOnInsert: {
          userId: order.userId,
          courseId,
          progress: 0,
          createdAt: paidAt,
          purchasePrice: totalMinor / 100,
          purchaseCurrency: order.currency || 'INR',
          installmentPlan: true,
          installmentTotalMinor: totalMinor,
          purchasePlanId: order.purchasePlanId || null,
        },
        $inc: {
          installmentPaidMinor: expectedBaseMinor,
          installmentPaidGrossMinor: Number(order.amountMinor),
        },
        $addToSet: { installmentPaymentOrderIds: paymentOrderId },
        $set: {
          purchasePlanId: order.purchasePlanId || enrollment?.purchasePlanId || null,
          nextInstallmentDueAt: remainingAfterMinor === 0 ? null : dueAt,
          paidBeforeMinor: paidMinor,
          paidAfterMinor,
          paidGrossBeforeMinor,
          paidGrossAfterMinor,
          remainingAfterMinor,
          updatedAt: paidAt,
        },
      },
      { upsert: !enrollment },
    );
    if (!result.modifiedCount && !result.upsertedCount) {
      const current = await enrollments.findOne({ userId: order.userId, courseId });
      if (current?.installmentPaymentOrderIds?.includes(paymentOrderId)) return current;
      throw makeError('The installment balance changed while payment was being processed.', 409);
    }
  } catch (error) {
    if (error.code !== 11000) throw error;
    const current = await enrollments.findOne({ userId: order.userId, courseId });
    if (current?.installmentPaymentOrderIds?.includes(paymentOrderId)) return current;
    throw makeError('Another installment payment was processed for this course.', 409);
  }

  const updatedEnrollment = await enrollments.findOne({ userId: order.userId, courseId });
  if (!updatedEnrollment?.installmentPaymentOrderIds?.includes(paymentOrderId)) {
    throw makeError('The installment payment was captured but could not be applied to the course balance.', 503);
  }
  await database.collection('orders').updateOne(
    { _id: order._id },
    { $unset: { installmentSettlementPending: '' } },
  );
  const courseTitle = order.courseTitles?.[0] || `Course #${courseId}`;
  await createNotification({
    userId: order.userId,
    type: 'enrollment',
    title: 'Course access unlocked',
    body: `You are now enrolled in "${courseTitle}".`,
    link: '/dashboard',
    eventKey: `enrollment:${order.razorpayOrderId}:${courseId}`,
  });
  return updatedEnrollment;
}

async function grantPaidOrderEnrollments(database, userId, order) {
  if (order.installmentPlan) return applyInstallmentPayment(database, order);
  return grantOrderEnrollments(database, userId, order);
}

async function paymentSummary(database, order) {
  const summary = {
    courseIds: order.courseIds || [],
    mockInterviewIds: order.mockInterviewIds || [],
    itemTitles: order.itemTitles || order.courseTitles || [],
  };
  if (order.installmentPlan) {
    const enrollment = await database.collection('enrollments').findOne({
      userId: order.userId,
      courseId: order.installmentCourseId,
    });
    const totalMinor = Number(enrollment?.installmentTotalMinor || order.installmentTotalMinor || 0);
    const paidMinor = Number(enrollment?.installmentPaidMinor || 0);
    const remainingMinor = Math.max(0, totalMinor - paidMinor);
    const nextBaseAmountMinor = remainingMinor ? getInstallmentAmountMinor(remainingMinor) : 0;
    const nextTax = nextBaseAmountMinor && order.taxSummary?.taxApplicable
      ? calculateConfiguredTax(nextBaseAmountMinor, 0, {
        tax: {
          registrationStatus: 'registered',
          rateBasisPoints: order.taxSummary.rateBasisPoints,
          priceBasis: order.taxSummary.priceBasis,
        },
      })
      : { taxMinor: 0, grossMinor: nextBaseAmountMinor };
    summary.installment = {
      amount: Number(order.amount || 0),
      number: Number(order.installmentNumber || 1),
      total: totalMinor / 100,
      paid: paidMinor / 100,
      remaining: remainingMinor / 100,
      nextAmount: nextTax.grossMinor / 100,
      nextTax: nextTax.taxMinor / 100,
      nextDueAt: enrollment?.nextInstallmentDueAt || null,
    };
  }
  return summary;
}

async function findCurrentPendingInstallmentOrder(database, userId, courseId, baseAmountMinor, taxSummary) {
  const orders = database.collection('orders');
  const pendingOrder = await orders.findOne({
    userId,
    installmentCourseId: courseId,
    installmentPlan: true,
    status: 'pending',
  });
  if (!pendingOrder) return null;
  const taxMatches = ['stateCode', 'configured', 'taxApplicable', 'rateBasisPoints', 'priceBasis', 'taxableMinor', 'taxMinor', 'grossMinor']
    .every((key) => pendingOrder.taxSummary?.[key] === taxSummary[key]);
  if (Number(pendingOrder.installmentBaseAmountMinor) === baseAmountMinor
    && Number(pendingOrder.amountMinor) === taxSummary.grossMinor
    && taxMatches) {
    return pendingOrder;
  }
  await orders.updateOne(
    { _id: pendingOrder._id, status: 'pending' },
    {
      $set: {
        status: 'superseded',
        failureReason: 'The installment tax quote changed before payment was completed.',
        supersededAt: new Date(),
      },
      $unset: { installmentSettlementPending: '' },
    },
  );
  return null;
}

function getRazorpayInstance() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    throw makeError('Razorpay is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in the backend environment.', 503);
  }
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

async function getLearner(request) {
  return getAuthenticatedUser(request.get('authorization')?.replace(/^Bearer\s+/i, ''));
}

export async function quotePaymentTax(request, response, next) {
  try {
    const stateCode = String(request.body?.stateCode || '');
    if (!indianStateCodes.has(stateCode)) throw makeError('Select a valid state or union territory.', 400);
    const paymentMode = String(request.body?.paymentMode || 'full');
    if (!['full', 'installment'].includes(paymentMode)) throw makeError('Choose a valid payment method.', 400);
    const subtotalMinor = Number(request.body?.subtotalMinor);
    const discountMinor = Number(request.body?.discountMinor || 0);
    if (!Number.isSafeInteger(subtotalMinor) || subtotalMinor < 0
      || !Number.isSafeInteger(discountMinor) || discountMinor < 0) {
      throw makeError('Checkout subtotal and discount are invalid.', 400);
    }
    const billingSettings = await getBillingSettings();
    const tax = calculateConfiguredTax(subtotalMinor, discountMinor, billingSettings);
    if (!tax.configured && tax.grossMinor > 0) {
      throw makeError('Checkout tax is not configured. Please contact support before purchasing.', 503);
    }
    response.json({ stateCode, ...tax, totalMinor: tax.grossMinor });
  } catch (error) {
    next(error);
  }
}

function allocateOrderCourseAmounts(order) {
  const items = Array.isArray(order.courseItems) ? order.courseItems : [];
  if (!items.length) return new Map();

  const amount = Number(order.courseAmount ?? order.amount ?? 0);
  const totalMinor = Math.max(0, Math.round((Number.isFinite(amount) ? amount : 0) * 100));
  const weights = items.map((item) => Math.max(0, Number(item.price) || 0));
  const actualWeightTotal = weights.reduce((sum, weight) => sum + weight, 0);
  const weightTotal = actualWeightTotal || items.length;
  const allocations = items.map((item, index) => {
    const weight = actualWeightTotal ? weights[index] : 1;
    const rawAmount = totalMinor * (weight / weightTotal);
    return { courseId: item.courseId, amountMinor: Math.floor(rawAmount), remainder: rawAmount % 1 };
  });
  let remainder = totalMinor - allocations.reduce((sum, item) => sum + item.amountMinor, 0);
  const remainderOrder = [...allocations].sort((first, second) => second.remainder - first.remainder);
  for (let index = 0; remainder > 0; index += 1, remainder -= 1) {
    remainderOrder[index % remainderOrder.length].amountMinor += 1;
  }
  return new Map(allocations.map(({ courseId, amountMinor }) => [courseId, amountMinor / 100]));
}

async function grantOrderEnrollments(database, userId, order) {
  const courseIds = Array.isArray(order.courseIds) ? order.courseIds : [];
  if (!courseIds.length) return;
  const courseAmounts = allocateOrderCourseAmounts(order);
  await database.collection('enrollments').bulkWrite(courseIds.map((courseId) => ({
    updateOne: {
      filter: { userId, courseId },
      update: {
        $setOnInsert: {
          userId,
          courseId,
          progress: 0,
          createdAt: new Date(),
          orderId: order.razorpayOrderId,
          ...(courseAmounts.has(courseId) ? { purchasePrice: courseAmounts.get(courseId), purchaseCurrency: order.currency || 'INR' } : {}),
        },
      },
      upsert: true,
    },
  })));
  const courseTitles = Array.isArray(order.courseTitles) ? order.courseTitles : [];
  for (const courseId of courseIds) {
    const title = courseTitles[courseIds.indexOf(courseId)] || `Course #${courseId}`;
    await createNotification({
      userId,
      type: 'enrollment',
      title: 'Course access unlocked',
      body: `You are now enrolled in "${title}".`,
      link: '/dashboard',
      eventKey: `enrollment:${order.razorpayOrderId || order._id}:${courseId}`,
    });
  }
}

async function countCouponUseOnce(database, orderId, couponCode) {
  if (!couponCode) return;
  const claim = await database.collection('orders').updateOne(
    { _id: orderId, couponCounted: { $ne: true } },
    { $set: { couponCounted: true } },
  );
  if (claim.modifiedCount) await database.collection('coupons').updateOne({ code: couponCode }, { $inc: { usedCount: 1 } });
}

function hasValidSignature(signature, payload, secret) {
  if (typeof signature !== 'string' || !/^[a-f\d]{64}$/i.test(signature)) return false;
  const expected = crypto.createHmac('sha256', secret).update(payload).digest();
  const supplied = Buffer.from(signature, 'hex');
  return expected.length === supplied.length && crypto.timingSafeEqual(expected, supplied);
}

function assertPaymentMatchesOrder(payment, order) {
  if (payment.order_id !== order.razorpayOrderId
    || Number(payment.amount) !== Number(order.amountMinor)
    || payment.currency !== order.currency) {
    throw makeError('The Razorpay payment does not match this order.', 409);
  }
}

async function settleCapturedPayment(database, order, payment) {
  assertPaymentMatchesOrder(payment, order);
  if (payment.status !== 'captured' || payment.captured !== true) {
    throw makeError('Payment has not been captured yet. Please retry confirmation shortly.', 409);
  }

  const orders = database.collection('orders');
  if (order.status === 'paid') {
    if (order.razorpayPaymentId !== payment.id) throw makeError('This order was verified with a different payment.', 409);
    await grantPaidOrderEnrollments(database, order.userId, order);
    await countCouponUseOnce(database, order._id, order.couponCode);
    await ensureBillingWork(database, order);
    await createNotification({
      userId: order.userId,
      type: 'payment',
      title: 'Payment successful',
      body: `Your payment of ₹${Number(order.amount || 0).toLocaleString('en-IN')} was successful.`,
      link: '/orders',
      eventKey: `payment-success:${order.razorpayOrderId}`,
    });
    return;
  }
  if (['refund_pending', 'partially_refunded', 'refunded'].includes(order.status)) {
    if (order.razorpayPaymentId !== payment.id) throw makeError('This order was verified with a different payment.', 409);
    return;
  }
  if (!['pending', 'failed'].includes(order.status)) {
    throw makeError('This order cannot be verified in its current state.', 409);
  }

  const paidAt = new Date();
  const result = await orders.updateOne(
    { _id: order._id, status: order.status },
    { $set: { status: 'paid', razorpayPaymentId: payment.id, paidAt, updatedAt: paidAt }, $unset: { failureReason: '' } },
  );
  const settledOrder = result.modifiedCount
    ? { ...order, status: 'paid', razorpayPaymentId: payment.id, paidAt }
    : await orders.findOne({ _id: order._id });
  if (settledOrder?.status !== 'paid' || settledOrder.razorpayPaymentId !== payment.id) {
    throw makeError('The order changed while payment was being verified.', 409);
  }
  await grantPaidOrderEnrollments(database, settledOrder.userId, settledOrder);
  await countCouponUseOnce(database, settledOrder._id, settledOrder.couponCode);
  await ensureBillingWork(database, settledOrder);
  await createNotification({
    userId: settledOrder.userId,
    type: 'payment',
    title: 'Payment successful',
    body: `Your payment of ₹${Number(settledOrder.amount || 0).toLocaleString('en-IN')} was successful.`,
    link: '/orders',
    eventKey: `payment-success:${settledOrder.razorpayOrderId}`,
  });
}

export async function createPaymentOrder(request, response, next) {
  try {
    const user = await getLearner(request);
    const paymentMode = String(request.body?.paymentMode || 'full');
    if (!['full', 'installment'].includes(paymentMode)) {
      throw makeError('Choose a valid payment method.', 400);
    }
    const stateCode = String(request.body?.stateCode || '');
    if (!indianStateCodes.has(stateCode)) throw makeError('Select a valid state or union territory.', 400);
    const billingEnabled = isBillingEnabled();
    let billingDetails = null;
    if (request.body?.billingDetails !== undefined || billingEnabled) {
      billingDetails = validateBillingDetails(request.body?.billingDetails);
      if (billingDetails.stateCode !== stateCode) {
        throw makeError('Billing address state must match the selected checkout state.', 400);
      }
    }
    const courseIds = Array.isArray(request.body?.courseIds)
      ? [...new Set(request.body.courseIds.map(Number))]
      : [];
    const mockInterviewIds = Array.isArray(request.body?.mockInterviewIds)
      ? [...new Set(request.body.mockInterviewIds.map(Number))]
      : [];
    if ((!courseIds.length && !mockInterviewIds.length)
      || courseIds.length + mockInterviewIds.length > 20
      || [...courseIds, ...mockInterviewIds].some((id) => !Number.isSafeInteger(id) || id < 1)) {
      throw makeError('Select between 1 and 20 valid items to continue.', 400);
    }
    if (paymentMode === 'installment' && (courseIds.length !== 1 || mockInterviewIds.length)) {
      throw makeError('Installments are available for one course at a time, not mock interviews.', 400);
    }

    const database = await initializeCatalog();
    const courses = await database.collection('courses')
      .find({ id: { $in: courseIds }, status: 'published' })
      .toArray();
    if (courses.length !== courseIds.length) throw makeError('One or more selected courses are no longer available.', 400);

    const mockInterviews = await database.collection('mock_interviews')
      .find({ id: { $in: mockInterviewIds }, status: 'published' })
      .toArray();
    if (mockInterviews.length !== mockInterviewIds.length) {
      throw makeError('One or more selected mock interviews are no longer available.', 400);
    }

    const installmentEnrollment = paymentMode === 'installment'
      ? await database.collection('enrollments').findOne({ userId: user._id, courseId: courseIds[0] })
      : null;
    if (paymentMode === 'full') {
      const alreadyEnrolled = await database.collection('enrollments').findOne({
        userId: user._id,
        courseId: { $in: courseIds },
      });
      if (alreadyEnrolled) throw makeError('You are already enrolled in one of the selected courses.', 409);
    } else if (installmentEnrollment
      && (!installmentEnrollment.installmentPlan
        || !Number.isSafeInteger(installmentEnrollment.installmentTotalMinor)
        || !Number.isSafeInteger(installmentEnrollment.installmentPaidMinor)
        || installmentEnrollment.installmentPaidMinor >= installmentEnrollment.installmentTotalMinor)) {
      throw makeError('You are already enrolled in this course without an outstanding installment.', 409);
    }

    const courseSubtotal = courses.reduce((sum, course) => sum + Number(course.price), 0);
    const mockInterviewSubtotal = mockInterviews.reduce((sum, interview) => sum + Number(interview.price), 0);
    const subtotal = courseSubtotal + mockInterviewSubtotal;
    const installmentTotalMinor = paymentMode === 'installment'
      ? (installmentEnrollment?.installmentTotalMinor ?? Math.round(courseSubtotal * 100))
      : 0;
    if (paymentMode === 'installment' && !installmentEnrollment
      && !isInstallmentEligible(installmentTotalMinor)) {
      throw makeError('Installment payments are available for courses priced at ₹1,00,000 or more.', 400);
    }
    const installmentPaidMinor = Number(installmentEnrollment?.installmentPaidMinor || 0);
    const installmentRemainingMinor = paymentMode === 'installment'
      ? installmentTotalMinor - installmentPaidMinor
      : 0;
    if (paymentMode === 'installment' && installmentEnrollment?.nextInstallmentDueAt
      && installmentEnrollment.nextInstallmentDueAt > new Date()) {
      throw makeError(`Your next installment is due on ${installmentEnrollment.nextInstallmentDueAt.toISOString()}.`, 409);
    }
    const installmentAmountMinor = paymentMode === 'installment'
      ? getInstallmentAmountMinor(installmentRemainingMinor)
      : 0;
    let discount = 0;
    let coupon;
    const couponCode = String(request.body?.couponCode || '').trim().toUpperCase();
    if (paymentMode === 'installment' && couponCode) {
      throw makeError('Coupons cannot be combined with installment payments.', 400);
    }
    if (couponCode) {
      if (!courseIds.length) throw makeError('Coupons can only be applied to course purchases.', 400);
      coupon = await database.collection('coupons').findOne({ code: couponCode, status: 'active' });
      const now = new Date();
      if (!coupon || (coupon.startsAt && coupon.startsAt > now) || (coupon.endsAt && coupon.endsAt < now)
        || (coupon.maxUses > 0 && coupon.usedCount >= coupon.maxUses)
        || (coupon.courseIds?.length && !courseIds.some((id) => coupon.courseIds.includes(id)))) {
        throw makeError('This coupon is not currently valid for the selected courses.', 400);
      }
      const applicableSubtotal = coupon.courseIds?.length
        ? courses.filter((course) => coupon.courseIds.includes(course.id)).reduce((sum, course) => sum + Number(course.price), 0)
        : courseSubtotal;
      discount = coupon.discountType === 'percent'
        ? Math.round(applicableSubtotal * coupon.value / 100)
        : Math.min(applicableSubtotal, coupon.value);
    }
    const billingSettings = await getBillingSettings();
    const taxAmounts = calculateConfiguredTax(
      paymentMode === 'installment' ? installmentAmountMinor : Math.round(subtotal * 100),
      paymentMode === 'installment' ? 0 : Math.round(discount * 100),
      billingSettings,
    );
    if (!taxAmounts.configured && taxAmounts.grossMinor > 0) {
      throw makeError('Checkout tax is not configured. Please contact support before purchasing.', 503);
    }
    const taxSummary = {
      stateCode,
      configured: taxAmounts.configured,
      taxApplicable: taxAmounts.taxApplicable,
      rateBasisPoints: taxAmounts.rateBasisPoints,
      priceBasis: taxAmounts.priceBasis,
      taxableMinor: taxAmounts.taxableMinor,
      taxMinor: taxAmounts.taxMinor,
      grossMinor: taxAmounts.grossMinor,
    };
    const installmentRemainingAfterMinor = paymentMode === 'installment'
      ? installmentRemainingMinor - installmentAmountMinor
      : 0;
    const installmentRemainingGrossMinor = paymentMode === 'installment'
      ? calculateConfiguredTax(installmentRemainingAfterMinor, 0, billingSettings).grossMinor
      : 0;
    const amount = taxAmounts.grossMinor / 100;
    const courseAmount = paymentMode === 'installment' ? installmentAmountMinor / 100 : Math.max(0, courseSubtotal - discount);
    const courseItems = courses.map((course) => ({
      courseId: course.id,
      title: course.title,
      price: Number(course.price) || 0,
    }));
    const mockInterviewItems = mockInterviews.map((interview) => ({
      mockInterviewId: interview.id,
      title: `${interview.type} Mock Interview`,
      type: interview.type,
      interviewer: interview.interviewer,
      price: Number(interview.price) || 0,
    }));
    const courseTitles = courses.map((course) => course.title);
    const mockInterviewTitles = mockInterviewItems.map((item) => item.title);
    const itemTitles = [...courseTitles, ...mockInterviewTitles];
    if (amount === 0) {
      const order = {
        razorpayOrderId: `free_${crypto.randomUUID()}`,
        userId: user._id,
        userEmail: user.identifier,
        userName: user.name,
        courseIds,
        mockInterviewIds,
        courseTitles,
        mockInterviewTitles,
        itemTitles,
        courseItems,
        mockInterviewItems,
        taxSummary,
        subtotal,
        discount,
        courseAmount,
        stateCode,
        couponCode: coupon?.code || '',
        amount: 0,
        currency: 'INR',
        status: 'paid',
        paidAt: new Date(),
        createdAt: new Date(),
      };
      const savedOrder = await database.collection('orders').insertOne(order);
      await grantOrderEnrollments(database, user._id, { ...order, _id: savedOrder.insertedId });
      await countCouponUseOnce(database, savedOrder.insertedId, order.couponCode);
      await createNotification({
        userId: user._id,
        type: 'payment',
        title: 'Purchase complete',
        body: `Your free purchase was completed successfully.${order.itemTitles?.length ? ` ${order.itemTitles.join(', ')}` : ''}`,
        link: '/orders',
        eventKey: `payment-success:${order.razorpayOrderId}`,
      });
      return response.status(201).json({
        freeEnrollment: true,
        message: 'Your purchase is complete.',
        summary: {
          subtotal,
          discount,
          amount,
          courseIds: order.courseIds,
          mockInterviewIds: order.mockInterviewIds,
          courseTitles: order.courseTitles,
          itemTitles: order.itemTitles,
          tax: taxSummary,
        },
      });
    }

    if (paymentMode === 'installment') {
      const pendingOrder = await findCurrentPendingInstallmentOrder(
        database,
        user._id,
        courseIds[0],
        installmentAmountMinor,
        taxSummary,
      );
      if (pendingOrder) {
        return response.status(201).json({
          keyId: process.env.RAZORPAY_KEY_ID,
          order: { id: pendingOrder.razorpayOrderId, amount: pendingOrder.amountMinor, currency: pendingOrder.currency },
          summary: {
            subtotal,
            discount: 0,
            amount: pendingOrder.amount,
            tax: pendingOrder.taxSummary,
            courseTitles: pendingOrder.courseTitles,
            itemTitles: pendingOrder.itemTitles,
            installment: {
              amount: pendingOrder.amount,
              number: pendingOrder.installmentNumber,
              total: installmentTotalMinor / 100,
              remaining: installmentRemainingMinor / 100,
              nextDueAt: installmentEnrollment?.nextInstallmentDueAt || null,
            },
          },
        });
      }
    }

    const razorpay = getRazorpayInstance();
    const receipt = `skillpath_${crypto.randomUUID().replaceAll('-', '').slice(0, 32)}`;
    const razorpayOrder = await razorpay.orders.create({
      amount: Math.round(amount * 100),
      currency: 'INR',
      receipt,
      notes: {
        userId: String(user._id),
        courseIds: courseIds.join(','),
        mockInterviewIds: mockInterviewIds.join(','),
        paymentMode,
      },
    });
    if (razorpayOrder.amount !== Math.round(amount * 100) || razorpayOrder.currency !== 'INR') {
      throw makeError('Razorpay created an order with an unexpected amount or currency.', 502);
    }
    const order = {
      razorpayOrderId: razorpayOrder.id,
      receipt,
      userId: user._id,
      userEmail: user.identifier,
      userName: user.name,
      courseIds,
      mockInterviewIds,
      courseTitles,
      mockInterviewTitles,
      itemTitles,
      courseItems,
      mockInterviewItems,
      taxSummary,
      stateCode,
      purchasePlanId: paymentMode === 'installment'
        ? (installmentEnrollment?.purchasePlanId || `plan_${crypto.randomUUID()}`)
        : `purchase_${crypto.randomUUID()}`,
      billingDetails,
      subtotal,
      discount,
      courseAmount,
      ...(paymentMode === 'installment' ? {
        installmentPlan: true,
        installmentCourseId: courseIds[0],
        installmentTotalMinor,
        installmentPaidMinorBefore: installmentPaidMinor,
        installmentPaidGrossMinorBefore: Number(installmentEnrollment?.installmentPaidGrossMinor ?? installmentPaidMinor),
        installmentBaseAmountMinor: installmentAmountMinor,
        installmentRemainingGrossMinor,
        installmentNumber: (installmentEnrollment?.installmentPaymentOrderIds?.length || 0) + 1,
        installmentSettlementPending: true,
      } : {}),
      couponCode: coupon?.code || '',
      amount,
      amountMinor: razorpayOrder.amount,
      currency: 'INR',
      status: 'pending',
      createdAt: new Date(),
    };
    if (paymentMode === 'installment') {
      const currentEnrollment = await database.collection('enrollments').findOne({
        userId: user._id,
        courseId: courseIds[0],
      });
      if (currentEnrollment && (!currentEnrollment.installmentPlan
        || Number(currentEnrollment.installmentTotalMinor) !== installmentTotalMinor)) {
        throw makeError('Your course payment status changed. Reload the course and try again.', 409);
      }
      const currentPaidMinor = Number(currentEnrollment?.installmentPaidMinor || 0);
      const currentRemainingMinor = installmentTotalMinor - currentPaidMinor;
      if (currentEnrollment?.nextInstallmentDueAt && currentEnrollment.nextInstallmentDueAt > new Date()) {
        throw makeError('Your next installment is not due yet. Reload the course to see the due date.', 409);
      }
      if (!Number.isSafeInteger(currentRemainingMinor) || currentRemainingMinor <= 0
        || getInstallmentAmountMinor(currentRemainingMinor) !== order.installmentBaseAmountMinor) {
        throw makeError('Your installment balance changed. Reload the course and try again.', 409);
      }
      order.installmentNumber = (currentEnrollment?.installmentPaymentOrderIds?.length || 0) + 1;
    }
    if (billingDetails) {
      order.billingDetails = billingDetails;
      order.purchaseSnapshot = createImmutablePurchaseSnapshot(order, billingDetails, billingSettings);
      order.purchaseSnapshot.configVersion = billingSettings.version || 1;
    }
    try {
      await database.collection('orders').insertOne(order);
    } catch (error) {
      if (error.code !== 11000 || paymentMode !== 'installment') throw error;
      const pendingOrder = await findCurrentPendingInstallmentOrder(
        database,
        user._id,
        courseIds[0],
        installmentAmountMinor,
        taxSummary,
      );
      if (!pendingOrder) throw error;
      return response.status(201).json({
        keyId: process.env.RAZORPAY_KEY_ID,
        order: { id: pendingOrder.razorpayOrderId, amount: pendingOrder.amountMinor, currency: pendingOrder.currency },
        summary: {
          subtotal,
          discount: 0,
          amount: pendingOrder.amount,
          tax: pendingOrder.taxSummary,
          courseTitles: pendingOrder.courseTitles,
          itemTitles: pendingOrder.itemTitles,
          installment: {
            amount: pendingOrder.amount,
            number: pendingOrder.installmentNumber,
            total: installmentTotalMinor / 100,
            remaining: installmentRemainingMinor / 100,
            nextDueAt: installmentEnrollment?.nextInstallmentDueAt || null,
          },
        },
      });
    }
    await createNotification({
      userId: user._id,
      type: 'payment',
      title: 'Payment confirmation pending',
      body: 'Your payment is pending verification. Your course access may take a few moments.',
      link: '/checkout',
      eventKey: `payment-pending:${razorpayOrder.id}`,
    });
    response.status(201).json({
      keyId: process.env.RAZORPAY_KEY_ID,
      order: { id: razorpayOrder.id, amount: razorpayOrder.amount, currency: razorpayOrder.currency },
      summary: {
        subtotal,
        discount,
        amount,
        tax: taxSummary,
        courseTitles: order.courseTitles,
        itemTitles: order.itemTitles,
        ...(order.installmentPlan ? {
          installment: {
            amount,
            number: order.installmentNumber,
            total: installmentTotalMinor / 100,
            remaining: installmentRemainingMinor / 100,
            nextDueAt: installmentEnrollment?.nextInstallmentDueAt || null,
          },
        } : {}),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function verifyPaymentSignature(request, response, next) {
  try {
    const user = await getLearner(request);
    const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = request.body || {};
    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret) throw makeError('Razorpay secret is not configured.', 503);
    if (![orderId, paymentId, signature].every((value) => typeof value === 'string' && value.length > 0)) {
      throw makeError('Payment verification data is incomplete.', 400);
    }

    if (!hasValidSignature(signature, `${orderId}|${paymentId}`, secret)) {
      throw makeError('Payment signature could not be verified.', 400);
    }

    const database = await initializeCatalog();
    const order = await database.collection('orders').findOne({ razorpayOrderId: orderId, userId: user._id });
    if (!order) throw makeError('Payment order not found for this account.', 404);
    if (order.status === 'paid') {
      if (order.razorpayPaymentId !== paymentId) throw makeError('This order was verified with a different payment.', 409);
      await grantPaidOrderEnrollments(database, user._id, order);
      await countCouponUseOnce(database, order._id, order.couponCode);
      await createNotification({
        userId: user._id,
        type: 'payment',
        title: 'Payment successful',
        body: `Your payment of ₹${Number(order.amount || 0).toLocaleString('en-IN')} was successful.`,
        link: '/orders',
        eventKey: `payment-success:${order.razorpayOrderId}`,
      });
      return response.json({
        success: true,
        message: 'Payment was already verified.',
        summary: await paymentSummary(database, order),
      });
    }
    if (!['pending', 'failed'].includes(order.status)) {
      throw makeError('This order cannot be verified in its current state.', 409);
    }

    const razorpay = getRazorpayInstance();
    let payment = await razorpay.payments.fetch(paymentId);
    if (payment.id !== paymentId) throw makeError('Razorpay returned a different payment than requested.', 409);
    assertPaymentMatchesOrder(payment, order);
    if (payment.status === 'authorized' && payment.captured !== true) {
      payment = await razorpay.payments.capture(paymentId, Number(order.amountMinor), order.currency);
    }
    await settleCapturedPayment(database, order, payment);
    response.json({
      success: true,
      message: 'Payment verified and purchase recorded.',
      summary: await paymentSummary(database, { ...order, paidAt: new Date() }),
    });
  } catch (error) {
    next(error);
  }
}

export async function handleRazorpayWebhook(request, response, next) {
  try {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret) throw makeError('Razorpay webhook is not configured.', 503);
    const signature = request.get('x-razorpay-signature');
    if (!Buffer.isBuffer(request.body)
      || !hasValidSignature(signature, request.body, secret)) {
      throw makeError('Razorpay webhook signature could not be verified.', 400);
    }

    let event;
    try {
      event = JSON.parse(request.body.toString('utf8'));
    } catch (error) {
      if (error instanceof SyntaxError) throw makeError('Razorpay webhook body must be valid JSON.', 400);
      throw error;
    }
    if (event.event !== 'payment.captured') return response.json({ received: true });

    const payment = event.payload?.payment?.entity;
    if (!payment?.id || !payment.order_id) throw makeError('Captured payment details are missing from the webhook.', 400);
    const database = await initializeCatalog();
    const order = await database.collection('orders').findOne({ razorpayOrderId: payment.order_id });
    if (!order) throw makeError('The Razorpay order was not found.', 404);
    await settleCapturedPayment(database, order, payment);
    response.json({ received: true });
  } catch (error) {
    next(error);
  }
}

export async function listOrders(request, response, next) {
  try {
    const database = await initializeCatalog();
    const status = String(request.query.status || '');
    const search = String(request.query.search || '').trim().slice(0, 100);
    const page = Math.max(1, Number.parseInt(request.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(request.query.limit, 10) || 50));
    const filter = {};
    if (status) filter.status = status;
    if (search) filter.$or = [
      { userEmail: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
      { razorpayOrderId: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
      { userName: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
    ];
    const [orders, total] = await Promise.all([
      database.collection('orders').find(filter, { projection: { userId: 0 } })
        .sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).toArray(),
      database.collection('orders').countDocuments(filter),
    ]);
    const orderIds = orders.map((order) => order.razorpayOrderId).filter(Boolean);
    const [documents, jobs] = await Promise.all([
      orderIds.length ? database.collection('billing_documents').find({ orderId: { $in: orderIds } }).toArray() : [],
      orderIds.length ? database.collection('billing_jobs').find({ orderId: { $in: orderIds } }).toArray() : [],
    ]);
    const documentsByOrder = new Map();
    documents.forEach((document) => {
      const items = documentsByOrder.get(document.orderId) || [];
      items.push({
        id: String(document._id),
        number: document.documentNumber,
        type: document.documentType,
        status: document.status,
        issueDate: document.issueDate,
      });
      documentsByOrder.set(document.orderId, items);
    });
    const jobsByOrder = new Map(jobs.map((job) => [job.orderId, job]));
    response.json({
      orders: orders.map(({ _id, ...order }) => ({
        id: String(_id),
        ...order,
        billingStatus: jobsByOrder.get(order.razorpayOrderId)?.status || 'not-created',
        documents: documentsByOrder.get(order.razorpayOrderId) || [],
      })),
      page, limit, total,
    });
  } catch (error) {
    next(error);
  }
}

export async function refundPayment(request, response, next) {
  try {
    const id = String(request.params.id || '');
    const amount = request.body?.amount === undefined ? undefined : Number(request.body.amount);
    if (amount !== undefined && (!Number.isFinite(amount) || amount <= 0)) throw makeError('Refund amount must be greater than zero.', 400);
    const database = await initializeCatalog();
    const orders = database.collection('orders');
    const filter = id.match(/^[a-f\d]{24}$/i)
      ? { $or: [{ razorpayOrderId: id }, { _id: new ObjectId(id) }] }
      : { razorpayOrderId: id };
    const order = await orders.findOne(filter);
    if (!order) throw makeError('Order not found.', 404);
    if (!order.razorpayPaymentId || !['paid', 'partially_refunded'].includes(order.status)) throw makeError('Only captured payments can be refunded.', 409);
    const remaining = Number((order.amount - (order.refundedAmount || 0)).toFixed(2));
    const refundAmount = amount ?? remaining;
    if (refundAmount > remaining) throw makeError('Refund amount cannot exceed the remaining captured amount.', 400);

    const claim = await orders.updateOne(
      { _id: order._id, status: order.status, refundedAmount: order.refundedAmount || 0 },
      { $set: { status: 'refund_pending', updatedAt: new Date() } },
    );
    if (!claim.modifiedCount) throw makeError('Another refund is already being processed for this order.', 409);
    let refund;
    try {
      refund = await getRazorpayInstance().payments.refund(order.razorpayPaymentId, {
        amount: Math.round(refundAmount * 100),
        notes: { orderId: order.razorpayOrderId, requestedBy: request.admin.email },
      });
    } catch (error) {
      if (Number(error.statusCode) >= 400 && Number(error.statusCode) < 500) {
        await orders.updateOne({ _id: order._id, status: 'refund_pending' }, { $set: { status: order.status, updatedAt: new Date() } });
      }
      throw error;
    }
    const refundedAmount = Number(((order.refundedAmount || 0) + refundAmount).toFixed(2));
    const status = refundedAmount >= order.amount ? 'refunded' : 'partially_refunded';
    const updated = await orders.updateOne(
      { _id: order._id, status: 'refund_pending' },
      { $set: { status, refundedAmount, updatedAt: new Date() }, $push: { refunds: { id: refund.id, amount: refundAmount, status: refund.status, createdAt: new Date(), requestedBy: request.admin.email } } },
    );
    if (!updated.modifiedCount) throw makeError(`Refund ${refund.id} was accepted, but order status could not be updated. Reconcile this refund before retrying.`, 503);
    await recordAdminAction(request, 'payment.refunded', 'order', order.razorpayOrderId, { amount: refundAmount, refundId: refund.id });
    await createNotification({
      userId: order.userId,
      type: 'refund',
      title: status === 'refunded' ? 'Refund completed' : 'Partial refund completed',
      body: `A refund of ₹${refundAmount.toLocaleString('en-IN')} was processed for your purchase.`,
      link: '/orders',
      eventKey: `refund:${refund.id}`,
    });
    response.json({ refundId: refund.id, amount: refundAmount, status });
  } catch (error) {
    next(error);
  }
}

export async function learnerOrders(request, response, next) {
  try {
    const user = await getLearner(request);
    const database = await getDatabase();
    const orders = await database.collection('orders').find({ userId: user._id }, { projection: { userId: 0 } }).sort({ createdAt: -1 }).limit(50).toArray();
    const courseIds = [...new Set(orders.flatMap((order) => order.courseIds || []))];
    const mockInterviewIds = [...new Set(orders.flatMap((order) => order.mockInterviewIds || []))];
    const [courses, mockInterviews] = await Promise.all([
      courseIds.length
        ? database.collection('courses').find({ id: { $in: courseIds } }).toArray()
        : [],
      mockInterviewIds.length
        ? database.collection('mock_interviews').find({ id: { $in: mockInterviewIds } }).toArray()
        : [],
    ]);
    const courseById = new Map(courses.map((course) => [String(course.id), course]));
    const mockInterviewById = new Map(mockInterviews.map((interview) => [String(interview.id), interview]));
    const orderIds = orders.map((order) => order.razorpayOrderId).filter(Boolean);
    const [documents, jobs] = await Promise.all([
      orderIds.length ? database.collection('billing_documents').find({ orderId: { $in: orderIds }, userId: user._id }).toArray() : [],
      orderIds.length ? database.collection('billing_jobs').find({ orderId: { $in: orderIds }, userId: user._id }).toArray() : [],
    ]);
    const documentsByOrder = new Map();
    documents.forEach((document) => {
      const items = documentsByOrder.get(document.orderId) || [];
      items.push({
        id: String(document._id),
        number: document.documentNumber,
        type: document.documentType,
        scope: document.scope,
        status: document.status,
        issueDate: document.issueDate,
      });
      documentsByOrder.set(document.orderId, items);
    });
    const jobsByOrder = new Map(jobs.map((job) => [job.orderId, job]));
    response.json({
      orders: orders.map(({ _id, ...order }) => ({
        ...order,
        billingStatus: jobsByOrder.get(order.razorpayOrderId)?.status || (order.status === 'paid' ? 'not-created' : 'not-applicable'),
        documents: documentsByOrder.get(order.razorpayOrderId) || [],
        courseItems: (order.courseIds || []).map((courseId) => {
          const course = courseById.get(String(courseId));
          return {
            courseId,
            title: course?.title || order.courseItems?.find((item) => String(item.courseId) === String(courseId))?.title || 'Course',
            image: course?.image || '',
          };
        }),
        mockInterviewItems: (order.mockInterviewIds || []).map((interviewId) => {
          const interview = mockInterviewById.get(String(interviewId));
          return {
            mockInterviewId: interviewId,
            title: interview?.title || interview?.type || order.mockInterviewItems?.find((item) => String(item.mockInterviewId) === String(interviewId))?.title || 'Mock Interview',
            image: interview?.image || '',
          };
        }),
        itemTitles: [
          ...(order.courseIds || []).map((courseId) => {
            const course = courseById.get(String(courseId));
            return course?.title || order.courseItems?.find((item) => String(item.courseId) === String(courseId))?.title;
          }).filter(Boolean),
          ...(order.mockInterviewIds || []).map((interviewId) => {
            const interview = mockInterviewById.get(String(interviewId));
            return interview?.title || interview?.type || order.mockInterviewItems?.find((item) => String(item.mockInterviewId) === String(interviewId))?.title;
          }).filter(Boolean),
        ],
        refunds: order.refunds?.map(({ requestedBy, ...refund }) => refund),
      })),
    });
  } catch (error) {
    next(error);
  }
}

export async function markPaymentFailed(request, response, next) {
  try {
    const user = await getLearner(request);
    const orderId = String(request.body?.orderId || '');
    const reason = String(request.body?.reason || 'Payment was not completed.').slice(0, 500);
    const database = await initializeCatalog();
    const orders = database.collection('orders');
    const order = await orders.findOne({ razorpayOrderId: orderId, userId: user._id });
    if (!order) throw makeError('Payment order not found.', 404);
    if (order.status === 'pending') {
      await orders.updateOne(
        { _id: order._id, status: 'pending' },
        { $set: { lastPaymentAttemptFailure: reason, lastPaymentAttemptFailedAt: new Date(), updatedAt: new Date() } },
      );
      await createNotification({
        userId: user._id,
        type: 'payment',
        title: 'Payment failed',
        body: 'Your payment could not be completed. You can retry the checkout from your cart.',
        link: '/cart',
        eventKey: `payment-failed:${order.razorpayOrderId}`,
      });
    }
    response.json({ status: order.status });
  } catch (error) {
    next(error);
  }
}

export async function getOrderReceipt(request, response, next) {
  try {
    const user = await getLearner(request);
    const database = await initializeCatalog();
    const order = await database.collection('orders').findOne({
      $or: [
        { razorpayOrderId: request.params.id, userId: user._id },
        ...(ObjectId.isValid(request.params.id) ? [{ _id: new ObjectId(request.params.id), userId: user._id }] : []),
      ],
      status: { $in: ['paid', 'partially_refunded', 'refunded'] },
    }, { projection: { userId: 0 } });
    if (!order) throw makeError('Receipt is not available for this order.', 404);
    const { _id, ...receipt } = order;
    receipt.refunds = receipt.refunds?.map(({ requestedBy, ...refund }) => refund);
    response.json({ receipt: { ...receipt, id: String(_id), issuer: 'SCS Academy' } });
  } catch (error) {
    next(error);
  }
}
