function assertSafeMinor(value, label) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} must be a non-negative safe integer.`);
  }
}

export function rupeesToMinor(value) {
  const text = String(value).trim();
  const match = /^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) throw new TypeError('Rupee amount must be a non-negative decimal with at most two fractional digits.');
  const minor = BigInt(match[1]) * 100n + BigInt((match[2] || '').padEnd(2, '0') || '0');
  if (minor > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError('Rupee amount exceeds the supported range.');
  return minor;
}

export function minorToRupees(value) {
  assertSafeMinor(value, 'Minor-unit amount');
  const amount = BigInt(value);
  return `${amount / 100n}.${String(amount % 100n).padStart(2, '0')}`;
}

export function integerMultiplyRound(numerator, denominator, value) {
  assertSafeMinor(numerator, 'Numerator');
  assertSafeMinor(value, 'Amount');
  if (!Number.isSafeInteger(denominator) || denominator <= 0) {
    throw new RangeError('Denominator must be a positive safe integer.');
  }
  const rounded = (BigInt(numerator) * BigInt(value) * 2n + BigInt(denominator))
    / (2n * BigInt(denominator));
  if (rounded > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError('Calculated amount exceeds the supported range.');
  return Number(rounded);
}

export function calculateExclusiveTax(taxableMinor, rateBasisPoints) {
  assertSafeMinor(taxableMinor, 'Taxable amount');
  assertSafeMinor(rateBasisPoints, 'Tax rate');
  const taxMinor = integerMultiplyRound(rateBasisPoints, 10000, taxableMinor);
  const grossMinor = taxableMinor + taxMinor;
  assertSafeMinor(grossMinor, 'Gross amount');
  return { taxableMinor, taxMinor, grossMinor };
}

export function allocateMinor(totalMinor, weights) {
  assertSafeMinor(totalMinor, 'Total amount');
  if (!Array.isArray(weights)) throw new TypeError('Weights must be an array.');
  if (weights.length === 0) {
    if (totalMinor === 0) return [];
    throw new RangeError('At least one weight is required to allocate a non-zero amount.');
  }
  weights.forEach((weight) => assertSafeMinor(weight, 'Allocation weight'));

  const effectiveWeights = weights.some((weight) => weight > 0)
    ? weights.map(BigInt)
    : weights.map(() => 1n);
  let remainingAmount = BigInt(totalMinor);
  let remainingWeight = effectiveWeights.reduce((sum, weight) => sum + weight, 0n);
  const allocations = [];

  for (let index = 0; index < effectiveWeights.length; index += 1) {
    if (index === effectiveWeights.length - 1) {
      allocations.push(Number(remainingAmount));
      break;
    }
    const weight = effectiveWeights[index];
    const allocation = weight === 0n
      ? 0n
      : (remainingAmount * weight + remainingWeight - 1n) / remainingWeight;
    allocations.push(Number(allocation));
    remainingAmount -= allocation;
    remainingWeight -= weight;
  }

  return allocations;
}