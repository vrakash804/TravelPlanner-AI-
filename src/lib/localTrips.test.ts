import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearLocalTrips,
  createLocalTrip,
  deleteLocalTrip,
  extractFriendlyErrorMessage,
  formatAuthErrorMessage,
  loadLocalTrips,
  sanitizeDestinationId,
  updateLocalTripNotes,
  updateLocalTripStatus,
  type StorageLike,
} from './localTrips.ts';

function createMemoryStorage(): StorageLike {
  const store = new Map<string, string>();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

test('createLocalTrip, update status/notes, and delete persist cleanly', () => {
  const storage = createMemoryStorage();

  const { record, trips } = createLocalTrip(
    {
      destinationId: 'jaipur india!',
      destinationName: 'Jaipur',
      country: 'India',
      lat: 26.9124,
      lng: 75.7873,
      durationDays: 5,
      travelers: 4,
      budgetTier: 'balanced',
      tripType: 'friends',
      currency: 'INR',
      estimatedTotalUsd: 680,
      budgetLimitUsd: 1200,
      similarityScore: 0.92,
      notes: 'Book Amer Fort morning slot',
      itinerarySummary: ['Day 1: Pink City & Hawa Mahal', 'Day 2: Amer Fort'],
    },
    storage
  );

  assert.equal(trips.length, 1);
  assert.equal(record.destinationId, 'jaipur-india');
  assert.equal(record.status, 'planning');
  assert.equal(loadLocalTrips(storage).length, 1);

  const afterStatus = updateLocalTripStatus(record.id, 'confirmed', storage);
  assert.equal(afterStatus[0].status, 'confirmed');

  const afterNotes = updateLocalTripNotes(record.id, 'Updated: train at 6am', storage);
  assert.equal(afterNotes[0].notes, 'Updated: train at 6am');

  // Archived trips become read-only for status/notes updates (matching Firestore rules)
  const afterArchived = updateLocalTripStatus(record.id, 'archived', storage);
  assert.equal(afterArchived[0].status, 'archived');
  const blockedEdit = updateLocalTripNotes(record.id, 'Should not overwrite', storage);
  assert.equal(blockedEdit[0].notes, 'Updated: train at 6am');

  const afterDelete = deleteLocalTrip(record.id, storage);
  assert.equal(afterDelete.length, 0);
});

test('clearLocalTrips wipes stored trips and sanitizeDestinationId handles empty strings', () => {
  const storage = createMemoryStorage();
  createLocalTrip(
    {
      destinationId: '   ',
      destinationName: 'Kyoto',
      country: 'Japan',
      lat: 35.0116,
      lng: 135.7681,
      durationDays: 4,
      travelers: 2,
      budgetTier: 'backpacker',
      tripType: 'couple',
      currency: 'USD',
      estimatedTotalUsd: 550,
      budgetLimitUsd: 800,
      similarityScore: 0.88,
      notes: '',
      itinerarySummary: [],
    },
    storage
  );

  const loaded = loadLocalTrips(storage);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].destinationId, 'custom-place');
  assert.equal(sanitizeDestinationId('***'), 'custom-place');

  clearLocalTrips(storage);
  assert.equal(loadLocalTrips(storage).length, 0);
});

test('extractFriendlyErrorMessage & formatAuthErrorMessage never leak raw JSON', () => {
  const rawFirestoreJson = JSON.stringify({
    error: 'Missing or insufficient permissions.',
    operationType: 'update',
    path: 'trips/trip-123',
    authInfo: { userId: 'abc' },
  });

  const friendly = extractFriendlyErrorMessage(new Error(rawFirestoreJson));
  assert.ok(!friendly.includes('{'));
  assert.ok(friendly.toLowerCase().includes('permissions'));

  const popupErr = formatAuthErrorMessage(new Error('Firebase: Error (auth/popup-blocked).'));
  assert.ok(popupErr.toLowerCase().includes('popup'));
});
