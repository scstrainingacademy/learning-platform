import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getInstallmentAmountMinor,
  getNextInstallmentDueAt,
  isInstallmentEligible,
  INSTALLMENT_AMOUNT_MINOR,
  INSTALLMENT_INTERVAL_DAYS,
  INSTALLMENT_THRESHOLD_MINOR,
} from '../src/modules/payments/installments.js';

test('a course priced at exactly ₹1,00,000 qualifies for installments', () => {
  assert.equal(isInstallmentEligible(INSTALLMENT_THRESHOLD_MINOR), true);
  assert.equal(isInstallmentEligible(INSTALLMENT_THRESHOLD_MINOR - 1), false);
  assert.equal(isInstallmentEligible(INSTALLMENT_THRESHOLD_MINOR + 1), true);
});

test('installment amount is capped at ₹50,000 and charges the final balance', () => {
  assert.equal(getInstallmentAmountMinor(12_000_000), INSTALLMENT_AMOUNT_MINOR);
  assert.equal(getInstallmentAmountMinor(2_000_000), 2_000_000);
  assert.equal(getInstallmentAmountMinor(0), 0);
});

test('next installment is due 30 days after the successful payment', () => {
  const paidAt = new Date('2026-01-01T10:00:00.000Z');
  const dueAt = getNextInstallmentDueAt(paidAt);
  assert.equal(dueAt.getTime() - paidAt.getTime(), INSTALLMENT_INTERVAL_DAYS * 24 * 60 * 60 * 1000);
});
