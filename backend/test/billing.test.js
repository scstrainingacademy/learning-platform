import assert from 'node:assert/strict';
import test from 'node:test';
import {
  allocateMinor,
  calculateExclusiveTax,
  rupeesToMinor,
  minorToRupees,
} from '../src/modules/payments/billing-money.js';
import {
  calculateConfiguredTax,
  createImmutablePurchaseSnapshot,
  getBillingReadiness,
  validateBillingDetails,
} from '../src/modules/payments/billing-service.js';

test('billing uses exact paise and allocates an exclusive tax example', () => {
  assert.equal(rupeesToMinor('15000').toString(), '1500000');
  assert.equal(minorToRupees(1180000), '11800.00');
  const tax = calculateExclusiveTax(1000000, 1800);
  assert.deepEqual(tax, { taxableMinor: 1000000, taxMinor: 180000, grossMinor: 1180000 });
});

test('checkout tax uses the configured rate for exclusive and inclusive prices', () => {
  const exclusive = calculateConfiguredTax(49900, 0, {
    tax: { registrationStatus: 'registered', rateBasisPoints: 1800, priceBasis: 'exclusive' },
  });
  assert.deepEqual(exclusive, {
    configured: true,
    taxApplicable: true,
    rateBasisPoints: 1800,
    priceBasis: 'exclusive',
    taxableMinor: 49900,
    taxMinor: 8982,
    grossMinor: 58882,
  });

  const inclusive = calculateConfiguredTax(1180000, 0, {
    tax: { registrationStatus: 'registered', rateBasisPoints: 1800, priceBasis: 'inclusive' },
  });
  assert.deepEqual(inclusive, {
    configured: true,
    taxApplicable: true,
    rateBasisPoints: 1800,
    priceBasis: 'inclusive',
    taxableMinor: 1000000,
    taxMinor: 180000,
    grossMinor: 1180000,
  });

  const installmentExclusive = calculateConfiguredTax(5000000, 0, {
    tax: { registrationStatus: 'registered', rateBasisPoints: 1800, priceBasis: 'exclusive' },
  });
  assert.deepEqual(installmentExclusive, {
    configured: true,
    taxApplicable: true,
    rateBasisPoints: 1800,
    priceBasis: 'exclusive',
    taxableMinor: 5000000,
    taxMinor: 900000,
    grossMinor: 5900000,
  });

  const installmentInclusive = calculateConfiguredTax(5000000, 0, {
    tax: { registrationStatus: 'registered', rateBasisPoints: 1800, priceBasis: 'inclusive' },
  });
  assert.deepEqual(installmentInclusive, {
    configured: true,
    taxApplicable: true,
    rateBasisPoints: 1800,
    priceBasis: 'inclusive',
    taxableMinor: 4237288,
    taxMinor: 762712,
    grossMinor: 5000000,
  });

  const notRegistered = calculateConfiguredTax(50000, 0, {
    tax: { registrationStatus: 'not_registered', rateBasisPoints: 0, priceBasis: 'exclusive' },
  });
  assert.equal(notRegistered.configured, true);
  assert.equal(notRegistered.taxApplicable, false);
  assert.equal(notRegistered.grossMinor, 50000);
});

test('installment purchase snapshots include tax on only the current installment', () => {
  const snapshot = createImmutablePurchaseSnapshot({
    userId: 'learner-1',
    userName: 'Test Learner',
    userEmail: 'learner@example.com',
    installmentPlan: true,
    installmentBaseAmountMinor: 5000000,
    installmentTotalMinor: 10000000,
    installmentPaidMinorBefore: 0,
    installmentPaidGrossMinorBefore: 0,
    installmentNumber: 1,
    amountMinor: 5900000,
    amount: 59000,
    subtotal: 100000,
    discount: 0,
    taxSummary: {
      configured: true,
      taxApplicable: true,
      rateBasisPoints: 1800,
      priceBasis: 'exclusive',
      taxableMinor: 5000000,
      taxMinor: 900000,
      grossMinor: 5900000,
    },
    courseIds: [1],
    mockInterviewIds: [],
    courseItems: [{ courseId: 1, title: 'Test course', price: 100000 }],
  }, {
    name: 'Test Learner',
    email: 'learner@example.com',
    stateCode: '27',
  }, {
    seller: { stateCode: '27' },
    tax: { registrationStatus: 'registered', rateBasisPoints: 1800, priceBasis: 'exclusive' },
  });

  assert.equal(snapshot.subtotalMinor, 5000000);
  assert.equal(snapshot.taxMinor, 900000);
  assert.equal(snapshot.grossMinor, 5900000);
  assert.equal(snapshot.amountMinor, 5900000);
  assert.equal(snapshot.items[0].unitPrice, 50000);
  assert.equal(snapshot.items[0].description, 'Test course - installment 1');
});

test('discount allocation preserves all paise deterministically', () => {
  assert.deepEqual(allocateMinor(1001, [1, 1, 1]), [334, 334, 333]);
  assert.deepEqual(allocateMinor(1001, [100, 1, 1]), [982, 10, 9]);
  assert.deepEqual(allocateMinor(1, [0, 0]), [1, 0]);
});

test('billing details validate individual and business recipients', () => {
  const individual = validateBillingDetails({
    name: 'Test Learner',
    email: 'learner@example.com',
    contact: '+919999999999',
    address: 'Test Address',
    city: 'Pune',
    state: 'Maharashtra',
    stateCode: '27',
    pin: '411001',
    country: 'India',
  });
  assert.equal(individual.email, 'learner@example.com');
  assert.throws(() => validateBillingDetails({ ...individual, pin: '12' }), /PIN/);
  const business = validateBillingDetails({
    ...individual,
    business: true,
    legalName: 'Test Company LLP',
    gstin: '27AAPFU0939F1ZV',
    billingEmail: 'billing@example.com',
    registeredAddress: 'Registered Address',
  });
  assert.equal(business.gstin, '27AAPFU0939F1ZV');
});

test('live billing readiness reports missing approved configuration', () => {
  const readiness = getBillingReadiness({
    seller: {},
    tax: {},
    documents: {},
  });
  assert.equal(readiness.ready, false);
  assert.ok(readiness.missing.includes('seller.legalEntity'));
  assert.ok(readiness.missing.includes('tax.registrationStatus'));
});
