import test from 'node:test';
import assert from 'node:assert/strict';
import { computeCosineSimilarity, rankDestinations } from './recommender';
import { DESTINATIONS } from '../data/destinations';
import type { TravelPreferences } from '../types/travel';

test('computeCosineSimilarity returns 1 for identical vectors', () => {
  const sim = computeCosineSimilarity([1, 0.5, 0.8], [1, 0.5, 0.8]);
  assert.equal(sim, 1);
});

test('computeCosineSimilarity returns 0 for orthogonal vectors', () => {
  const sim = computeCosineSimilarity([1, 0, 0], [0, 1, 0]);
  assert.equal(sim, 0);
});

test('computeCosineSimilarity handles zero vector safely', () => {
  const sim = computeCosineSimilarity([0, 0, 0], [0.5, 0.5, 0.5]);
  assert.equal(sim, 0);
});

test('rankDestinations prioritizes nature-heavy destinations when nature weight is maximized', () => {
  const naturePrefs: TravelPreferences = {
    cultureWeight: 1,
    gastronomyWeight: 1,
    natureWeight: 5,
    nightlifeWeight: 1,
    relaxationWeight: 4,
    architectureWeight: 1,
    climate: 'cool',
    pace: 'moderate',
    budgetTier: 'balanced',
    tripType: 'friends',
    currency: 'USD',
    budgetLimitUsd: 5000,
    durationDays: 5,
    travelers: 2,
  };

  const ranked = rankDestinations(DESTINATIONS, naturePrefs);
  assert.equal(ranked.length, DESTINATIONS.length);
  const topTwoIds = ranked.slice(0, 2).map((r) => r.destination.id);
  assert.ok(topTwoIds.includes('banff-ca') || topTwoIds.includes('reykjavik-is'));
  assert.ok(ranked[0].finalScore >= ranked[1].finalScore);
});

test('rankDestinations prioritizes architecture and nightlife when urban culture is maximized', () => {
  const urbanPrefs: TravelPreferences = {
    cultureWeight: 5,
    gastronomyWeight: 5,
    natureWeight: 1,
    nightlifeWeight: 5,
    relaxationWeight: 1,
    architectureWeight: 5,
    climate: 'warm',
    pace: 'packed',
    budgetTier: 'balanced',
    tripType: 'friends',
    currency: 'USD',
    budgetLimitUsd: 6000,
    durationDays: 5,
    travelers: 2,
  };

  const ranked = rankDestinations(DESTINATIONS, urbanPrefs);
  assert.equal(ranked[0].destination.id, 'barcelona-es');

  const tightBudgetPrefs: TravelPreferences = {
    ...urbanPrefs,
    budgetLimitUsd: 1200,
  };
  const tightRanked = rankDestinations(DESTINATIONS, tightBudgetPrefs);
  assert.notEqual(tightRanked[0].destination.id, 'barcelona-es');
});

test('rankDestinations elevates heritage cities for school educational trips', () => {
  const schoolPrefs: TravelPreferences = {
    cultureWeight: 5,
    gastronomyWeight: 3,
    natureWeight: 2,
    nightlifeWeight: 1,
    relaxationWeight: 2,
    architectureWeight: 5,
    climate: 'any',
    pace: 'moderate',
    budgetTier: 'balanced',
    tripType: 'school',
    currency: 'INR',
    budgetLimitUsd: 12000,
    durationDays: 4,
    travelers: 12,
  };

  const ranked = rankDestinations(DESTINATIONS, schoolPrefs);
  const topThreeIds = ranked.slice(0, 3).map((r) => r.destination.id);
  assert.ok(topThreeIds.includes('jaipur-in') || topThreeIds.includes('kyoto-jp'));
});
