import { ObjectId } from 'mongodb';
import { initializeCatalog } from '../../data/persistent-store.js';
import { getAuthenticatedUser } from '../auth/service.js';
import { getBillingReadiness, getBillingSettings, isBillingEnabled, queueBillingResend } from './billing-service.js';
import { readArchivedInvoice } from './billing-pdf.js';

function makeError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

async function learner(request) {
  return getAuthenticatedUser(request.get('authorization')?.replace(/^Bearer\s+/i, ''));
}

function findOrderFilter(params, userId) {
  const id = String(params.id || '');
  return {
    userId,
    $or: [
      { razorpayOrderId: id },
      ...(ObjectId.isValid(id) ? [{ _id: new ObjectId(id) }] : []),
    ],
  };
}

export async function getLearnerBillingStatus(request, response, next) {
  try {
    const user = await learner(request);
    const database = await initializeCatalog();
    const order = await database.collection('orders').findOne(findOrderFilter(request.params, user._id));
    if (!order) return response.status(404).json({ error: 'Order is not available for this account.' });
    const documents = await database.collection('billing_documents')
      .find({ orderId: order.razorpayOrderId, userId: user._id })
      .sort({ issueDate: -1 })
      .toArray();
    const job = await database.collection('billing_jobs').findOne({ orderId: order.razorpayOrderId });
    const deliveries = await database.collection('billing_deliveries')
      .find({ workKey: job?.workKey })
      .sort({ createdAt: -1 })
      .limit(10)
      .toArray();
    response.json({
      order: {
        id: order.razorpayOrderId,
        paymentStatus: order.status,
        fulfillmentStatus: order.installmentPlan ? 'enrolled' : 'fulfilled',
        billingStatus: job?.status || 'not-created',
        mailStatus: deliveries[0]?.status || 'not-created',
        capturedAmount: order.amount,
        currency: order.currency || 'INR',
        installment: order.installmentPlan ? {
          number: order.installmentNumber || null,
          totalMinor: order.installmentTotalMinor,
          paidMinor: Number(order.paidAfterMinor ?? order.installmentPaidMinorBefore ?? 0),
          remainingMinor: Number(order.remainingAfterMinor ?? 0),
          nextDueAt: order.nextInstallmentDueAt || null,
        } : null,
        safeReference: String(order.razorpayOrderId),
        allowedActions: {
          download: documents.length > 0,
          resend: documents.length > 0,
        },
      },
      documents: documents.map((document) => ({
        id: String(document._id),
        number: document.documentNumber,
        type: document.documentType,
        scope: document.scope,
        status: document.status,
        issueDate: document.issueDate,
        checksum: document.checksum,
      })),
      retryGuidance: job?.status === 'review-required'
        ? 'Billing review is required before a live document can be issued.'
        : job?.status === 'exhausted'
          ? 'Document delivery is exhausted. Contact support.'
          : 'No retry is required unless the document is missing.',
    });
  } catch (error) {
    next(error);
  }
}

export async function downloadLearnerBillingPdf(request, response, next) {
  try {
    const user = await learner(request);
    const database = await initializeCatalog();
    const order = await database.collection('orders').findOne(findOrderFilter(request.params, user._id));
    if (!order) return response.status(404).json({ error: 'Document is not available for this account.' });
    const documentId = request.params.documentId;
    if (!ObjectId.isValid(documentId)) return response.status(404).json({ error: 'Document is not available.' });
    const document = await database.collection('billing_documents').findOne({
      _id: new ObjectId(documentId),
      orderId: order.razorpayOrderId,
      userId: user._id,
      status: 'issued',
    });
    if (!document) return response.status(404).json({ error: 'Document is not available.' });
    const buffer = await readArchivedInvoice(document);
    response.set('Content-Type', 'application/pdf');
    response.set('Content-Disposition', `${request.query.inline === '1' ? 'inline' : 'attachment'}; filename="${document.filename}"`);
    response.set('Cache-Control', 'private, no-store');
    response.set('Content-Length', String(buffer.length));
    return response.send(buffer);
  } catch (error) {
    next(error);
  }
}

export async function resendLearnerBillingDocument(request, response, next) {
  try {
    const user = await learner(request);
    const database = await initializeCatalog();
    const order = await database.collection('orders').findOne(findOrderFilter(request.params, user._id));
    if (!order) return response.status(404).json({ error: 'Document is not available for this account.' });
    if (!ObjectId.isValid(request.params.documentId)) return response.status(404).json({ error: 'Document is not available.' });
    const document = await database.collection('billing_documents').findOne({
      _id: new ObjectId(request.params.documentId),
      orderId: order.razorpayOrderId,
      userId: user._id,
      status: 'issued',
    });
    if (!document) return response.status(404).json({ error: 'Document is not available.' });
    const recent = await database.collection('billing_jobs').findOne({
      documentId: String(document._id),
      type: 'resend',
      createdAt: { $gt: new Date(Date.now() - 60 * 1000) },
    });
    if (recent) return response.status(429).json({ error: 'Please wait 60 seconds before resending.', retryAfterSeconds: 60 });
    await queueBillingResend(database, order.razorpayOrderId, String(document._id), { userId: user._id });
    await database.collection('admin_audit_logs').insertOne({
      actor: user.identifier,
      action: 'billing.document.resend.requested',
      resource: 'billing-document',
      resourceId: String(document._id),
      details: { orderId: order.razorpayOrderId },
      createdAt: new Date(),
    }).catch(() => {});
    return response.status(202).json({ status: 'queued', documentId: String(document._id), retryGuidance: 'A delivery attempt was queued.' });
  } catch (error) {
    next(error);
  }
}

export async function getBillingSettingsReadiness(request, response, next) {
  try {
    const environmentName = String(request.query.environment || process.env.BILLING_ENVIRONMENT || 'test');
    const settings = await getBillingSettings({ ...process.env, BILLING_ENVIRONMENT: environmentName });
    const readiness = getBillingReadiness(settings);
    response.json({
      environment: environmentName,
      enabled: isBillingEnabled(),
      liveBilling: settings.rollout?.liveBilling === true,
      readiness,
      settings,
    });
  } catch (error) {
    next(error);
  }
}
