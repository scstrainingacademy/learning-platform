export const INSTALLMENT_THRESHOLD_MINOR = 10_000_000;
export const INSTALLMENT_AMOUNT_MINOR = 5_000_000;
export const INSTALLMENT_INTERVAL_DAYS = 30;

export function isInstallmentEligible(totalMinor) {
  return Number.isSafeInteger(totalMinor) && totalMinor >= INSTALLMENT_THRESHOLD_MINOR;
}

export function getInstallmentAmountMinor(remainingMinor) {
  if (!Number.isSafeInteger(remainingMinor) || remainingMinor < 0) {
    throw new RangeError('Remaining installment balance must be a non-negative integer.');
  }
  return Math.min(INSTALLMENT_AMOUNT_MINOR, remainingMinor);
}

export function getNextInstallmentDueAt(paidAt) {
  if (!(paidAt instanceof Date) || !Number.isFinite(paidAt.getTime())) {
    throw new TypeError('A valid payment date is required.');
  }
  return new Date(paidAt.getTime() + INSTALLMENT_INTERVAL_DAYS * 24 * 60 * 60 * 1000);
}
