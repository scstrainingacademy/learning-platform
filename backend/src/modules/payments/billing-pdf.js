import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import { uploadPrivateFile, downloadPrivateFile } from '../../utils/cpanel-ftps-storage.js';

function indiaFiscalYear(issueDate) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(issueDate);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const year = Number(values.year);
  const month = Number(values.month);
  const aprilYear = month >= 4 ? year : year - 1;
  return `${String(aprilYear).slice(-2)}-${String(aprilYear + 1).slice(-2)}`;
}

function formatInr(minor) {
  return `₹${(Number(minor || 0) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

async function allocateDocumentNumber(database, settings) {
  const issueDate = new Date();
  const fiscalYear = indiaFiscalYear(issueDate);
  const prefix = String(settings.documents?.seriesPrefix || 'SCS').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 8) || 'SCS';
  const id = `billing-counter:${settings.environment || 'test'}:${prefix}:${fiscalYear}`;
  const result = await database.collection('billing_counters').findOneAndUpdate(
    { _id: id },
    { $set: { sellerEnvironment: settings.environment || 'test', prefix, fiscalYear, updatedAt: issueDate }, $inc: { lastUsed: 1 } },
    { upsert: true, returnDocument: 'after' },
  );
  const lastUsed = Number(result?.lastUsed);
  if (!Number.isSafeInteger(lastUsed) || lastUsed < 1) throw new Error('Billing counter could not be reserved.');
  if (lastUsed > 99999) throw new Error('Billing document series overflow.');
  return {
    issueDate,
    fiscalYear,
    number: `${prefix}/${fiscalYear}/${String(lastUsed).padStart(5, '0')}`,
  };
}

function generatePdfBuffer(document) {
  return new Promise((resolve, reject) => {
    const pdf = new PDFDocument({ size: 'A4', margin: 45, info: { Title: document.title, Author: 'SCS Academy' } });
    const chunks = [];
    pdf.on('data', (chunk) => chunks.push(chunk));
    pdf.on('end', () => resolve(Buffer.concat(chunks)));
    pdf.on('error', reject);

    pdf.fillColor('#26242a').fontSize(18).text(document.seller.tradeName || 'SCS Academy', 45, 45);
    pdf.fillColor('#7A1F2B').fontSize(11).text(document.title.toUpperCase(), 45, 72);
    pdf.fillColor('#26242a').fontSize(10);
    pdf.text(`Document: ${document.documentNumber}`, 45, 96);
    pdf.text(`Issue date (IST): ${document.issueDate}`, 45, 112);
    pdf.text(`Payment date (IST): ${document.paymentDate}`, 45, 128);

    pdf.moveTo(45, 152).lineTo(550, 152).strokeColor('#ded8dc').lineWidth(0.8).stroke();
    pdf.fillColor('#26242a').fontSize(10).text('SELLER', 45, 166, { underline: true });
    pdf.text(document.seller.legalEntity || document.seller.tradeName || 'SCS Academy', 45, 182, { width: 230 });
    pdf.text(document.seller.address || '', 45, 198, { width: 230 });
    if (document.seller.gstin) pdf.text(`GSTIN: ${document.seller.gstin}`, 45, 214);
    pdf.text(`Support: ${document.seller.supportEmail || ''}`, 45, 230);

    pdf.text('BILL TO', 310, 166, { underline: true });
    pdf.text(document.buyer.legalName || document.buyer.name || '', 310, 182, { width: 240 });
    pdf.text(document.buyer.registeredAddress || document.buyer.address || '', 310, 198, { width: 240 });
    pdf.text(document.buyer.billingEmail || document.buyer.email || '', 310, 214, { width: 240 });
    if (document.buyer.gstin) pdf.text(`GSTIN: ${document.buyer.gstin}`, 310, 230);

    pdf.moveTo(45, 258).lineTo(550, 258).stroke();
    pdf.fillColor('#26242a').fontSize(9);
    const tableTop = 274;
    pdf.font('Helvetica-Bold');
    pdf.text('Description', 45, tableTop, { width: 255 });
    pdf.text('Qty', 300, tableTop, { width: 35 });
    pdf.text('Rate', 335, tableTop, { width: 75, align: 'right' });
    pdf.text('Amount', 410, tableTop, { width: 140, align: 'right' });
    pdf.font('Helvetica');
    let y = tableTop + 20;
    for (const item of document.items) {
      pdf.text(item.description || 'Training item', 45, y, { width: 255 });
      pdf.text(String(item.quantity || 1), 300, y, { width: 35 });
      pdf.text(formatInr(item.unitPriceMinor), 335, y, { width: 75, align: 'right' });
      pdf.text(formatInr(item.amountMinor), 410, y, { width: 140, align: 'right' });
      y += 30;
      if (item.sac) {
        pdf.fillColor('#686774').text(`SAC: ${item.sac}`, 45, y - 12);
        pdf.fillColor('#26242a');
      }
    }

    pdf.moveTo(45, y + 6).lineTo(550, y + 6).strokeColor('#ded8dc').stroke();
    const totalsTop = y + 18;
    const totals = [
      ['Subtotal', document.subtotalMinor],
      ['Discount', -document.discountMinor],
      ['Taxable amount', document.taxableMinor],
      ['Tax', document.taxMinor],
      ['This payment', document.thisPaymentMinor],
      ['Total paid to date', document.paidToDateMinor],
      ['Balance remaining', document.remainingMinor],
    ];
    for (let index = 0; index < totals.length; index += 1) {
      const [label, value] = totals[index];
      pdf.font(index >= 4 ? 'Helvetica-Bold' : 'Helvetica');
      pdf.text(label, 335, totalsTop + index * 18, { width: 115, align: 'right' });
      pdf.text(formatInr(Math.max(0, value)), 450, totalsTop + index * 18, { width: 100, align: 'right' });
    }

    const footerY = 790;
    pdf.moveTo(45, footerY - 18).lineTo(550, footerY - 18).strokeColor('#ded8dc').stroke();
    pdf.fillColor('#686774').fontSize(8);
    pdf.text(document.seller.footer || 'This document is for payment acknowledgment.', 45, footerY - 8, { width: 505, align: 'center' });
    pdf.text(`Purchase: ${document.purchaseReference} · Payment: ${document.paymentReference}`, 45, footerY + 7, { width: 505, align: 'center' });
    if (document.nextDueAt) pdf.text(`Next payable date: ${document.nextDueAt}`, 45, footerY + 19, { width: 505, align: 'center' });
    pdf.end();
  });
}

async function archiveBuffer(buffer, filename) {
  const configured = String(process.env.UPLOAD_FILE_STORAGE || 'legacy').trim().toLowerCase();
  if (configured === 'cpanel-ftps') {
    const remotePath = await uploadPrivateFile(buffer, 'invoices', '.pdf');
    return { archiveProvider: 'cpanel-ftps', archiveKey: remotePath };
  }
  const root = path.resolve(String(process.env.INVOICE_LOCAL_ROOT || path.join(process.cwd(), '.private-invoices')));
  await fs.mkdir(root, { recursive: true, mode: 0o700 });
  const target = path.join(root, filename);
  await fs.writeFile(target, buffer, { flag: 'wx', mode: 0o600 });
  return { archiveProvider: 'local-private', archiveKey: target };
}

export async function readArchivedInvoice(document) {
  if (document.archiveProvider === 'cpanel-ftps') return downloadPrivateFile(document.archiveKey);
  if (document.archiveProvider === 'local-private') {
    return fs.readFile(document.archiveKey);
  }
  throw new Error('No supported private archive is configured.');
}

export async function generateAndArchiveBillingDocument(database, order, settings, job) {
  const existing = await database.collection('billing_documents').findOne({
    orderId: order.razorpayOrderId,
    scope: order.installmentPlan ? `installment:${order.installmentNumber || 1}` : 'order',
  });
  if (existing) return {
    documentId: String(existing._id),
    documentNumber: existing.documentNumber,
    filename: existing.filename,
    buffer: await readArchivedInvoice(existing),
  };

  const { issueDate, fiscalYear, number } = await allocateDocumentNumber(database, settings);
  const snapshot = order.purchaseSnapshot || {};
  const isInstallment = Boolean(order.installmentPlan);
  const paidBeforeMinor = isInstallment
    ? Number(order.installmentPaidMinorBefore || snapshot?.installment?.paidMinor || 0)
    : 0;
  const paidBeforeGrossMinor = isInstallment
    ? Number(order.installmentPaidGrossMinorBefore ?? snapshot?.installment?.paidGrossMinor ?? paidBeforeMinor)
    : 0;
  const basePaymentMinor = isInstallment
    ? Number(order.installmentBaseAmountMinor ?? order.amountMinor ?? 0)
    : 0;
  const remainingMinor = isInstallment
    ? Number.isSafeInteger(order.installmentRemainingGrossMinor)
      ? order.installmentRemainingGrossMinor
      : Math.max(0, Number(order.installmentTotalMinor || 0) - (paidBeforeMinor + basePaymentMinor))
    : 0;
  const paidToDateMinor = isInstallment
    ? paidBeforeGrossMinor + Number(order.amountMinor || 0)
    : Number(order.amountMinor);
  const documentNumber = `${number}${isInstallment ? `-I${order.installmentNumber || 1}` : ''}`;
  const filename = `${String(number).replaceAll('/', '-').replace(/[^A-Za-z0-9_-]/g, '-')}${isInstallment ? `-I${order.installmentNumber || 1}` : ''}.pdf`;
  const items = (snapshot.items || order.courseItems || []).map((item) => ({
    description: item.description || item.title || 'Training service',
    quantity: item.quantity || 1,
    unitPriceMinor: Number.isSafeInteger(item.unitPriceMinor) ? item.unitPriceMinor : Math.round(Number(item.unitPrice || item.price || 0) * 100),
    amountMinor: Number.isSafeInteger(item.amountMinor) ? item.amountMinor : Math.round(Number(item.amount || item.unitPrice || item.price || 0) * 100),
    sac: settings.tax?.sac || '',
  }));
  const taxMinor = Number(snapshot.taxMinor || 0);
  const subtotalMinor = Number(snapshot.subtotalMinor || Math.round(Number(order.subtotal || 0) * 100));
  const discountMinor = Number(snapshot.discountMinor || Math.round(Number(order.discount || 0) * 100));
  const taxableMinor = Number.isSafeInteger(snapshot.taxableMinor)
    ? snapshot.taxableMinor
    : Math.max(0, subtotalMinor - discountMinor);
  const billTo = snapshot.billingRecipient || {
    name: order.userName,
    email: order.userEmail,
  };
  const document = {
    title: isInstallment ? `Installment Payment Receipt ${order.installmentNumber || 1}` : 'Payment Receipt',
    documentNumber,
    fiscalYear,
    issueDate: issueDate.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }),
    paymentDate: new Date(order.paidAt || Date.now()).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }),
    seller: { ...settings.seller, footer: settings.documents?.footer || '' },
    buyer: billTo,
    items,
    subtotalMinor,
    discountMinor,
    taxableMinor,
    taxMinor,
    thisPaymentMinor: Number(order.amountMinor || Math.round(Number(order.amount || 0) * 100)),
    paidToDateMinor,
    remainingMinor,
    purchaseReference: order.receipt || order.razorpayOrderId,
    paymentReference: order.razorpayPaymentId || order.razorpayOrderId,
    nextDueAt: order.installmentPlan && remainingMinor > 0
      ? new Date(order.nextInstallmentDueAt || order.paidAt || Date.now()).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })
      : '',
  };
  const buffer = await generatePdfBuffer(document);
  const checksum = crypto.createHash('sha256').update(buffer).digest('hex');
  const archive = await archiveBuffer(buffer, filename);
  const record = {
    documentNumber,
    documentType: isInstallment ? 'installment_receipt' : 'payment_receipt',
    scope: isInstallment ? `installment:${order.installmentNumber || 1}` : 'order',
    orderId: order.razorpayOrderId,
    orderObjectId: order._id,
    purchasePlanId: order.purchasePlanId || null,
    userId: order.userId,
    environment: settings.environment || 'test',
    templateVersion: 1,
    configVersion: settings.version || 1,
    issueDate,
    paymentDate: order.paidAt || new Date(),
    snapshot: document,
    filename,
    checksum,
    size: buffer.length,
    status: 'issued',
    ...archive,
    irp: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const inserted = await database.collection('billing_documents').insertOne(record).catch((error) => {
    if (error.code === 11000) return null;
    throw error;
  });
  if (!inserted) {
    const existingReplay = await database.collection('billing_documents').findOne({
      orderId: order.razorpayOrderId,
      scope: record.scope,
    });
    if (!existingReplay) throw new Error('Billing document uniqueness conflict could not be recovered.');
    return {
      documentId: String(existingReplay._id),
      documentNumber: existingReplay.documentNumber,
      filename: existingReplay.filename,
      buffer: await readArchivedInvoice(existingReplay),
    };
  }
  return { documentId: String(inserted.insertedId), documentNumber, filename, buffer };
}
