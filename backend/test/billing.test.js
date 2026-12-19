import assert from 'node:assert/strict';
import test from 'node:test';
import {
  allocateMinor,
  calculateExclusiveTax,
  rupeesToMinor,
  minorToRupees,
} from '../src/modules/payments/billing-money.js';
import {
  getBillingReadiness,
  validateBillingDetails,
} from '../src/modules/payments/billing-service.js';

test('billing uses exact paise and allocates an exclusive tax example', () => {
  assert.equal(rupeesToMinor('15000').toString(), '1500000');
  assert.equal(minorToRupees(1180000), '11800.00');
  const tax = calculateExclusiveTax(1000000, 1800);
  assert.deepEqual(tax, { taxableMinor: 1000000, taxMinor: 180000, grossMinor: 1180000 });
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
