import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateBudgetBreakdown } from './budget';
import { convertCurrencyToUsd, convertUsdToCurrency, formatCurrency, USD_TO_INR_RATE } from './currency';
import { DESTINATIONS } from '../data/destinations';

test('calculateBudgetBreakdown scales proportionally with travelers and tier', () => {
  const kyoto = DESTINATIONS.find((d) => d.id === 'kyoto-jp')!;
  const soloBackpacker = calculateBudgetBreakdown(kyoto, {
    durationDays: 5,
    travelers: 1,
    budgetTier: 'backpacker',
    tripType: 'solo',
    budgetLimitUsd: 3000,
  });

  const groupLuxury = calculateBudgetBreakdown(kyoto, {
    durationDays: 5,
    travelers: 4,
    budgetTier: 'luxury',
    tripType: 'friends',
    budgetLimitUsd: 3000,
  });

  assert.ok(soloBackpacker.totalUsd < groupLuxury.totalUsd);
  assert.equal(soloBackpacker.withinBudget, true);
  assert.equal(groupLuxury.withinBudget, false);
  assert.ok(groupLuxury.deltaFromLimitUsd > 0);
});

test('calculateBudgetBreakdown includes 5% contingency of subtotal', () => {
  const lisbon = DESTINATIONS.find((d) => d.id === 'lisbon-pt')!;
  const result = calculateBudgetBreakdown(lisbon, {
    durationDays: 4,
    travelers: 2,
    budgetTier: 'balanced',
    tripType: 'friends',
    budgetLimitUsd: 4000,
  });

  const subtotal =
    result.flightsUsd +
    result.accommodationUsd +
    result.diningUsd +
    result.activitiesUsd +
    result.localTransportUsd;

  assert.equal(result.contingencyUsd, Math.round(subtotal * 0.05));
  assert.equal(result.totalUsd, subtotal + result.contingencyUsd);
});

test('calculateBudgetBreakdown keeps 5-day domestic Budget Saver trip affordable', () => {
  const jaipur = DESTINATIONS.find((d) => d.id === 'jaipur-in')!;
  const saver = calculateBudgetBreakdown(jaipur, {
    durationDays: 5,
    travelers: 4,
    budgetTier: 'backpacker',
    tripType: 'friends',
    budgetLimitUsd: 1000,
  });

  assert.equal(saver.withinBudget, true);
  assert.ok(saver.totalUsd < 500, `Expected < $500 USD total, got ${saver.totalUsd}`);
  assert.ok(saver.perPersonUsd < 130, `Expected < $130 USD per person, got ${saver.perPersonUsd}`);
});

test('calculateBudgetBreakdown gives lower per-person lodging & activities for school group vs corporate', () => {
  const jaipur = DESTINATIONS.find((d) => d.id === 'jaipur-in')!;
  const schoolTrip = calculateBudgetBreakdown(jaipur, {
    durationDays: 4,
    travelers: 8,
    budgetTier: 'balanced',
    tripType: 'school',
    budgetLimitUsd: 8000,
  });

  const corporateTrip = calculateBudgetBreakdown(jaipur, {
    durationDays: 4,
    travelers: 8,
    budgetTier: 'balanced',
    tripType: 'corporate',
    budgetLimitUsd: 8000,
  });

  assert.ok(schoolTrip.accommodationUsd < corporateTrip.accommodationUsd);
  assert.ok(schoolTrip.activitiesUsd < corporateTrip.activitiesUsd);
  assert.ok(schoolTrip.perPersonUsd < corporateTrip.perPersonUsd);
});

test('currency utilities convert and format USD and INR cleanly', () => {
  assert.equal(convertUsdToCurrency(100, 'USD'), 100);
  assert.equal(convertUsdToCurrency(100, 'INR'), 100 * USD_TO_INR_RATE);
  assert.equal(convertCurrencyToUsd(8500, 'INR'), 100);
  assert.equal(formatCurrency(1200, 'USD'), '$1,200');
  assert.ok(formatCurrency(1000, 'INR').includes('₹'));
});
