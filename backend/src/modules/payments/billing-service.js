import crypto from 'node:crypto';
import { ObjectId } from 'mongodb';
import { initializeCatalog, recordAdminAction } from '../../data/persistent-store.js';
import { sendEmail } from '../../utils/mail.js';
import { generateAndArchiveBillingDocument } from './billing-pdf.js';
import { calculateExclusiveTax, integerMultiplyRound } from './billing-money.js';

export const BILLING_FEATURE_FLAG = 'BILLING_ENABLED';

export function isBillingEnabled(environment = process.env) {
  return String(environment[BILLING_FEATURE_FLAG] || '').trim().toLowerCase() === 'true';
}

function makeError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

export function validateBillingDetails(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw makeError('Billing details are required.');
  }
  const text = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max;
  if (!text(input.name, 120) || !text(input.email, 254) || !text(input.address, 300)
    || !text(input.city, 100) || !text(input.state, 100) || !text(input.stateCode, 10)
    || !text(input.pin, 12) || !text(input.country, 100)) {
    throw makeError('Complete billing name, email, address, city, state/code, PIN and country.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) throw makeError('Billing email is invalid.');
  if (!/^\d{6}$/.test(input.pin.trim())) throw makeError('PIN must contain 6 digits.');
  if (input.business === true) {
    if (!text(input.legalName, 180) || !text(input.billingEmail, 254) || !text(input.registeredAddress, 300)) {
      throw makeError('Business billing requires legal name, billing email and registered address.');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.billingEmail.trim())) throw makeError('Business billing email is invalid.');
  }
  if (input.gstin !== undefined && input.gstin !== '') {
    if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(String(input.gstin).trim().toUpperCase())) {
      throw makeError('GSTIN format is invalid. It must be reviewed before live issue.');
    }
  }
  return {
    name: input.name.trim(),
    email: input.email.trim().toLowerCase(),
    contact: String(input.contact || '').trim().slice(0, 30),
    address: input.address.trim(),
    city: input.city.trim(),
    state: input.state.trim(),
    stateCode: input.stateCode.trim(),
    pin: input.pin.trim(),
    country: input.country.trim(),
    business: input.business === true,
    ...(input.business === true ? {
      legalName: input.legalName.trim(),
      gstin: String(input.gstin || '').trim().toUpperCase(),
      billingEmail: input.billingEmail.trim().toLowerCase(),
      registeredAddress: input.registeredAddress.trim(),
    } : {}),
  };
}

export async function getBillingSettings(environment = process.env) {
  const database = await initializeCatalog();
  const settings = await database.collection('billing_settings').findOne({
    _id: `billing:${environment.BILLING_ENVIRONMENT || (environment.NODE_ENV === 'production' ? 'live' : 'test')}`,
  });
  return settings?.values || getDefaultBillingSettings(environment);
}

export function getDefaultBillingSettings(environment = process.env) {
  return {
    enabled: isBillingEnabled(environment),
    environment: environment.BILLING_ENVIRONMENT || (environment.NODE_ENV === 'production' ? 'live' : 'test'),
    seller: {},
    tax: {},
    documents: {},
    delivery: {},
    rollout: { liveBilling: false },
  };
}

export function getBillingReadiness(settings) {
  const missing = [];
  const seller = settings.seller || {};
  const tax = settings.tax || {};
  const documents = settings.documents || {};
  if (!seller.legalEntity) missing.push('seller.legalEntity');
  if (!seller.tradeName) missing.push('seller.tradeName');
  if (!seller.address) missing.push('seller.address');
  if (!seller.state || !seller.stateCode) missing.push('seller.state/stateCode');
  if (!seller.country) missing.push('seller.country');
  if (!seller.supportEmail) missing.push('seller.supportEmail');
  if (!tax.registrationStatus) missing.push('tax.registrationStatus');
  if (!tax.courseTaxCategory) missing.push('tax.courseTaxCategory');
  if (!tax.priceBasis) missing.push('tax.priceBasis');
  if (!documents.seriesPrefix) missing.push('documents.seriesPrefix');
  if (!documents.timeZone) missing.push('documents.timeZone');
  if (!documents.footer) missing.push('documents.footer');
  if (tax.registrationStatus === 'registered' && !seller.gstin) missing.push('seller.gstin');
  if (tax.registrationStatus === 'registered' && !tax.sac) missing.push('tax.sac');
  if (tax.registrationStatus === 'registered' && (!Number.isSafeInteger(tax.rateBasisPoints) || tax.rateBasisPoints < 0)) missing.push('tax.rateBasisPoints');
  return { ready: missing.length === 0, missing };
}

export async function saveBillingSettings(environmentName, values, actorEmail) {
  const database = await initializeCatalog();
  const id = `billing:${environmentName}`;
  const existing = await database.collection('billing_settings').findOne({ _id: id });
  const next = {
    enabled: values.enabled === true,
    environment: environmentName,
    seller: values.seller || {},
    tax: values.tax || {},
    documents: values.documents || {},
    delivery: values.delivery || {},
    rollout: values.rollout || {},
  };
  const version = Number(existing?.version || 0) + 1;
  await database.collection('billing_settings').updateOne(
    { _id: id },
    { $set: { values: next, version, effectiveAt: values.effectiveAt ? new Date(values.effectiveAt) : new Date(), updatedAt: new Date(), updatedBy: actorEmail } },
    { upsert: true },
  );
  return { ...next, version };
}

export function calculateConfiguredTax(subtotalMinor, discountMinor, settings) {
  if (!Number.isSafeInteger(subtotalMinor) || subtotalMinor < 0
    || !Number.isSafeInteger(discountMinor) || discountMinor < 0) {
    throw new RangeError('Checkout subtotal and discount must be non-negative safe integers.');
  }
  const taxSettings = settings.tax || {};
  const rateBasisPoints = Number(taxSettings.rateBasisPoints);
  const priceBasis = taxSettings.priceBasis;
  const registered = taxSettings.registrationStatus === 'registered';
  const notRegistered = taxSettings.registrationStatus === 'not_registered';
  const validRate = Number.isSafeInteger(rateBasisPoints)
    && rateBasisPoints >= 0
    && Number.isSafeInteger(10000 + rateBasisPoints);
  const validPriceBasis = ['exclusive', 'inclusive'].includes(priceBasis);
  const configured = validPriceBasis && (notRegistered || (registered && validRate));
  const taxApplicable = registered && rateBasisPoints > 0;
  const grossMinor = Math.max(0, subtotalMinor - discountMinor);
  if (!configured || !taxApplicable) {
    return {
      configured,
      taxApplicable: false,
      rateBasisPoints: configured && registered ? rateBasisPoints : 0,
      priceBasis: configured ? priceBasis : null,
      taxableMinor: grossMinor,
      taxMinor: 0,
      grossMinor,
    };
  }
  if (priceBasis === 'exclusive') {
    return {
      configured,
      taxApplicable,
      rateBasisPoints,
      priceBasis,
      ...calculateExclusiveTax(grossMinor, rateBasisPoints),
    };
  }
  const taxableMinor = integerMultiplyRound(10000, 10000 + rateBasisPoints, grossMinor);
  return {
    configured,
    taxApplicable,
    rateBasisPoints,
    priceBasis,
    taxableMinor,
    taxMinor: grossMinor - taxableMinor,
    grossMinor,
  };
}

export function createImmutablePurchaseSnapshot(order, billingDetails, settings) {
  const isInstallment = order.installmentPlan === true;
  const installmentBaseAmountMinor = Number(order.installmentBaseAmountMinor ?? order.amountMinor);
  const subtotalMinor = isInstallment && Number.isSafeInteger(installmentBaseAmountMinor)
    ? installmentBaseAmountMinor
    : Math.round(Number(order.subtotal || 0) * 100);
  const discountMinor = isInstallment ? 0 : Math.round(Number(order.discount || 0) * 100);
  const amountMinor = order.installmentPlan
    ? Number(order.amountMinor)
    : Math.round(Number(order.amount || 0) * 100);
  const hasSavedTaxAmounts = order.taxSummary
    && Number.isSafeInteger(order.taxSummary.taxableMinor)
    && Number.isSafeInteger(order.taxSummary.taxMinor)
    && Number.isSafeInteger(order.taxSummary.grossMinor);
  const taxAmounts = hasSavedTaxAmounts
    ? {
      configured: order.taxSummary.configured === true,
      taxApplicable: order.taxSummary.taxApplicable === true,
      rateBasisPoints: Number(order.taxSummary.rateBasisPoints) || 0,
      priceBasis: order.taxSummary.priceBasis || null,
      taxableMinor: order.taxSummary.taxableMinor,
      taxMinor: order.taxSummary.taxMinor,
      grossMinor: order.taxSummary.grossMinor,
    }
    : calculateConfiguredTax(subtotalMinor, discountMinor, settings);
  const { rateBasisPoints, taxableMinor, taxMinor, grossMinor } = taxAmounts;
  let taxBreakdown = [];
  if (taxMinor > 0) {
    const intraState = String(billingDetails.stateCode || '') === String(settings.seller?.stateCode || '');
    if (intraState) {
      const cgst = Math.floor(taxMinor / 2);
      taxBreakdown = [
        { name: 'CGST', amountMinor: cgst },
        { name: 'SGST', amountMinor: taxMinor - cgst },
      ];
    } else {
      taxBreakdown = [{ name: 'IGST', amountMinor: taxMinor }];
    }
  }
  return {
    schemaVersion: 1,
    seller: settings.seller || {},
    buyer: {
      userId: String(order.userId),
      name: order.userName,
      email: order.userEmail,
    },
    billingRecipient: billingDetails,
    items: [
      ...(order.courseItems || []).map((item) => ({
        type: isInstallment ? 'course-installment' : 'course',
        id: item.courseId,
        description: isInstallment ? `${item.title} - installment ${order.installmentNumber || 1}` : item.title,
        quantity: 1,
        unitPrice: isInstallment ? installmentBaseAmountMinor / 100 : item.price,
      })),
      ...(order.mockInterviewItems || []).map((item) => ({ type: 'mock-interview', id: item.mockInterviewId, description: item.title, quantity: 1, unitPrice: item.price })),
    ],
    currency: order.currency || 'INR',
    subtotalMinor,
    discountMinor,
    taxableMinor,
    taxMinor,
    grossMinor,
    taxBreakdown,
    tax: { configurationVersion: settings.version || 1, ...(settings.tax || {}) },
    amountMinor,
    provider: { orderId: order.razorpayOrderId },
    installment: order.installmentPlan ? {
      planId: order.purchasePlanId,
      totalMinor: Number(order.installmentTotalMinor),
      number: Number(order.installmentNumber || 1),
      amountMinor: Number(order.amountMinor),
      baseAmountMinor: installmentBaseAmountMinor,
      paidMinor: Number(order.installmentPaidMinorBefore || 0),
      paidGrossMinor: Number(order.installmentPaidGrossMinorBefore || 0),
    } : null,
  };
}

export async function ensureBillingWork(database, order) {
  if (!order || order.status !== 'paid' || !order.razorpayPaymentId
    || String(order.razorpayOrderId || '').startsWith('free_')) return null;
  const settings = await getBillingSettings();
  const existing = await database.collection('billing_jobs').findOne({ workKey: `billing:${order.razorpayOrderId}` });
  if (existing) return existing;
  const snapshot = order.purchaseSnapshot;
  const workKey = `billing:${order.razorpayOrderId}`;
  const result = await database.collection('billing_jobs').insertOne({
    workKey,
    orderId: order.razorpayOrderId,
    orderObjectId: order._id,
    userId: order.userId,
    type: 'issue-and-deliver',
    status: snapshot && settings.enabled && settings.rollout?.liveBilling
      ? 'ready'
      : snapshot ? 'review-required' : 'review-required',
    attempts: 0,
    dueAt: new Date(),
    snapshot,
    environment: settings.environment || 'test',
    createdAt: new Date(),
    updatedAt: new Date(),
  }).catch((error) => {
    if (error.code !== 11000) throw error;
    return null;
  });
  return result ? await database.collection('billing_jobs').findOne({ workKey }) : await database.collection('billing_jobs').findOne({ workKey });
}

export async function processBillingJob(database, job) {
  if (job.status === 'completed') return job;
  if (job.type === 'resend' && job.documentId) {
    const document = await database.collection('billing_documents').findOne({ _id: new ObjectId(job.documentId) });
    if (!document) throw makeError('Billing document not found.', 404);
    const order = await database.collection('orders').findOne({ razorpayOrderId: job.orderId, userId: job.userId });
    const recipient = order?.billingDetails?.email;
    if (!recipient) throw makeError('A verified billing recipient is required.', 400);
    const buffer = await (await import('./billing-pdf.js')).readArchivedInvoice(document);
    const result = await sendEmail({
      to: recipient,
      subject: `Payment confirmed | SCS Academy document ${document.documentNumber}`,
      text: `Please find your original SCS Academy document ${document.documentNumber} attached.`,
      html: `<p>Please find your original SCS Academy document attached.</p><p><a href="${String(process.env.LEARNER_APP_URL || 'http://127.0.0.1:5173')}/orders">Open purchase history</a></p>`,
      attachments: [{ filename: document.filename, content: buffer, contentType: 'application/pdf' }],
      fromName: 'SCS Academy',
    });
    await database.collection('billing_deliveries').insertOne({
      workKey: job.workKey,
      documentId: String(document._id),
      status: 'accepted',
      provider: result.provider,
      providerStatus: result.status,
      attempts: 1,
      recipient,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await database.collection('billing_jobs').updateOne(
      { _id: job._id },
      { $set: { status: 'completed', completedAt: new Date(), updatedAt: new Date() } },
    );
    return await database.collection('billing_jobs').findOne({ _id: job._id });
  }
  const settings = await getBillingSettings({ ...process.env, BILLING_ENVIRONMENT: job.environment });
  if (!settings.enabled || !settings.rollout?.liveBilling) {
    await database.collection('billing_jobs').updateOne(
      { _id: job._id },
      { $set: { status: 'review-required', lastSafeError: 'Billing is disabled or live rollout is not approved.', updatedAt: new Date() } },
    );
    return await database.collection('billing_jobs').findOne({ _id: job._id });
  }
  const readiness = getBillingReadiness(settings);
  if (!readiness.ready) {
    await database.collection('billing_jobs').updateOne(
      { _id: job._id },
      { $set: { status: 'review-required', lastSafeError: `Missing billing configuration: ${readiness.missing.join(', ')}`, updatedAt: new Date() } },
    );
    return await database.collection('billing_jobs').findOne({ _id: job._id });
  }

  const order = await database.collection('orders').findOne({ razorpayOrderId: job.orderId, userId: job.userId });
  if (!order) throw makeError('Billing order not found.', 404);
  const generated = await generateAndArchiveBillingDocument(database, order, settings, job);
  await database.collection('billing_jobs').updateOne(
    { _id: job._id },
    { $set: { status: 'delivering', documentId: generated.documentId, attempts: job.attempts + 1, updatedAt: new Date() } },
  );

  const user = await database.collection('users').findOne({ _id: job.userId });
  const recipient = order.billingDetails?.email || user?.identifier;
  if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    await database.collection('billing_deliveries').insertOne({
      workKey: job.workKey,
      documentId: generated.documentId,
      status: 'failed',
      provider: 'none',
      error: 'A verified billing recipient email is required.',
      attempts: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  } else {
    try {
      const subject = `Payment confirmed | SCS Academy document ${generated.documentNumber}`;
      const html = `<p>Payment confirmed. Please find the original attached document.</p><p><a href="${String(process.env.LEARNER_APP_URL || process.env.ADMIN_APP_URL || 'http://127.0.0.1:5173')}/orders">Open purchase history</a></p>`;
      const delivery = await sendEmail({
        to: recipient,
        subject,
        text: `Payment confirmed. Document: ${generated.documentNumber}`,
        html,
        attachments: [{ filename: generated.filename, content: generated.buffer, contentType: 'application/pdf' }],
        fromName: 'SCS Academy',
      });
      await database.collection('billing_deliveries').insertOne({
        workKey: job.workKey,
        documentId: generated.documentId,
        status: 'accepted',
        provider: delivery.provider,
        providerStatus: delivery.status,
        attempts: 1,
        recipient,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    } catch (error) {
      await database.collection('billing_deliveries').insertOne({
        workKey: job.workKey,
        documentId: generated.documentId,
        status: 'failed',
        provider: 'none',
        error: error.message?.slice(0, 500) || 'Email delivery failed.',
        attempts: 1,
        recipient,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
  }
  await database.collection('billing_jobs').updateOne(
    { _id: job._id },
    { $set: { status: 'completed', completedAt: new Date(), updatedAt: new Date() } },
  );
  return await database.collection('billing_jobs').findOne({ _id: job._id });
}

export async function queueBillingResend(database, orderId, documentId, actor) {
  const workKey = `resend:${documentId}:${crypto.randomUUID()}`;
  await database.collection('billing_jobs').insertOne({
    workKey,
    orderId,
    documentId,
    userId: actor.userId,
    type: 'resend',
    status: 'ready',
    attempts: 0,
    dueAt: new Date(),
    environment: process.env.BILLING_ENVIRONMENT || 'test',
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  return workKey;
}
