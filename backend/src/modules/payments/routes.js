import { Router } from 'express';
import { requireAdminRoles } from '../admin-auth/controller.js';
import {
  createPaymentOrder, getOrderReceipt, learnerOrders, listOrders, markPaymentFailed, quotePaymentTax, refundPayment, verifyPaymentSignature,
} from './controller.js';
import {
  downloadLearnerBillingPdf,
  getLearnerBillingStatus,
  resendLearnerBillingDocument,
} from './billing-controller.js';

const router = Router();

router.post('/quote', quotePaymentTax);
router.post('/create-order', createPaymentOrder);
router.post('/verify-signature', verifyPaymentSignature);
router.get('/my-orders', learnerOrders);
router.get('/my-orders/:id/receipt', getOrderReceipt);
router.get('/my-orders/:id/billing', getLearnerBillingStatus);
router.get('/my-orders/:id/documents/:documentId/pdf', downloadLearnerBillingPdf);
router.post('/my-orders/:id/documents/:documentId/resend', resendLearnerBillingDocument);
router.post('/failure', markPaymentFailed);
router.get('/orders', requireAdminRoles('owner', 'finance'), listOrders);
router.post('/orders/:id/refund', requireAdminRoles('owner', 'finance'), refundPayment);

export default router;
