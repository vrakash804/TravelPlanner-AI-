import type { BudgetTier, CurrencyCode, SavedTripRecord, TripStatus, TripType } from '../types/travel';

export const LOCAL_TRIPS_STORAGE_KEY = 'travelplanner_saved_trips_v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface CreateLocalTripInput {
  destinationId: string;
  destinationName: string;
  country: string;
  lat: number;
  lng: number;
  durationDays: number;
  travelers: number;
  budgetTier: BudgetTier;
  tripType: TripType;
  currency: CurrencyCode;
  estimatedTotalUsd: number;
  budgetLimitUsd: number;
  similarityScore: number;
  notes: string;
  itinerarySummary: string[];
}

function getDefaultStorage(): StorageLike | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function getUpdatedTimestampMs(record: Pick<SavedTripRecord, 'updatedAt' | 'createdAt'>): number {
  const value = record.updatedAt ?? record.createdAt;
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if (value && typeof value === 'object' && 'seconds' in value) {
    const seconds = Number((value as { seconds?: unknown }).seconds);
    return Number.isFinite(seconds) ? seconds * 1000 : 0;
  }
  return 0;
}

export function sortTripsByUpdatedAt(trips: SavedTripRecord[]): SavedTripRecord[] {
  return [...trips].sort((a, b) => getUpdatedTimestampMs(b) - getUpdatedTimestampMs(a));
}

export function loadLocalTrips(storage: StorageLike | null = getDefaultStorage()): SavedTripRecord[] {
  if (!storage) {
    return [];
  }
  try {
    const raw = storage.getItem(LOCAL_TRIPS_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    const valid = parsed.filter(
      (item): item is SavedTripRecord =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as SavedTripRecord).id === 'string' &&
        typeof (item as SavedTripRecord).destinationName === 'string'
    );
    return sortTripsByUpdatedAt(valid);
  } catch {
    return [];
  }
}

function persistLocalTrips(trips: SavedTripRecord[], storage: StorageLike | null): SavedTripRecord[] {
  const sorted = sortTripsByUpdatedAt(trips);
  if (storage) {
    try {
      storage.setItem(LOCAL_TRIPS_STORAGE_KEY, JSON.stringify(sorted));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }
  return sorted;
}

export function sanitizeDestinationId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
  return cleaned || 'custom-place';
}

export function createLocalTrip(
  input: CreateLocalTripInput,
  storage: StorageLike | null = getDefaultStorage()
): { record: SavedTripRecord; trips: SavedTripRecord[] } {
  const existing = loadLocalTrips(storage);
  const nowIso = new Date().toISOString();
  const record: SavedTripRecord = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    userId: 'local-browser',
    destinationId: sanitizeDestinationId(input.destinationId),
    destinationName: (input.destinationName || 'Custom Destination').slice(0, 120),
    country: (input.country || 'Global').slice(0, 100),
    lat: Math.max(-90, Math.min(90, Number(input.lat) || 0)),
    lng: Math.max(-180, Math.min(180, Number(input.lng) || 0)),
    durationDays: Math.max(1, Math.min(14, Math.round(input.durationDays || 1))),
    travelers: Math.max(1, Math.min(20, Math.round(input.travelers || 1))),
    budgetTier: input.budgetTier || 'balanced',
    tripType: input.tripType || 'friends',
    currency: input.currency || 'INR',
    estimatedTotalUsd: Math.max(0, Math.min(1000000, Number(input.estimatedTotalUsd) || 0)),
    budgetLimitUsd: Math.max(0, Math.min(1000000, Number(input.budgetLimitUsd) || 0)),
    similarityScore: Math.max(0, Math.min(1, Number(input.similarityScore) || 0.85)),
    status: 'planning',
    notes: (input.notes || '').slice(0, 1000),
    itinerarySummary: (input.itinerarySummary || [])
      .slice(0, 14)
      .map((line) => String(line).slice(0, 400)),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const trips = persistLocalTrips([record, ...existing], storage);
  return { record, trips };
}

export function updateLocalTripStatus(
  tripId: string,
  status: TripStatus,
  storage: StorageLike | null = getDefaultStorage()
): SavedTripRecord[] {
  const existing = loadLocalTrips(storage);
  const nowIso = new Date().toISOString();
  const next = existing.map((trip) => {
    if (trip.id !== tripId || trip.status === 'archived') {
      return trip;
    }
    return {
      ...trip,
      status,
      updatedAt: nowIso,
    };
  });
  return persistLocalTrips(next, storage);
}

export function updateLocalTripNotes(
  tripId: string,
  notes: string,
  storage: StorageLike | null = getDefaultStorage()
): SavedTripRecord[] {
  const existing = loadLocalTrips(storage);
  const nowIso = new Date().toISOString();
  const next = existing.map((trip) => {
    if (trip.id !== tripId || trip.status === 'archived') {
      return trip;
    }
    return {
      ...trip,
      notes: notes.slice(0, 1000),
      updatedAt: nowIso,
    };
  });
  return persistLocalTrips(next, storage);
}

export function deleteLocalTrip(
  tripId: string,
  storage: StorageLike | null = getDefaultStorage()
): SavedTripRecord[] {
  const existing = loadLocalTrips(storage);
  const next = existing.filter((trip) => trip.id !== tripId);
  return persistLocalTrips(next, storage);
}

export function clearLocalTrips(storage: StorageLike | null = getDefaultStorage()): void {
  if (!storage) {
    return;
  }
  try {
    storage.removeItem(LOCAL_TRIPS_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

export function formatAuthErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  const lower = raw.toLowerCase();

  if (lower.includes('popup-closed-by-user') || lower.includes('cancelled-popup-request')) {
    return 'Google sign-in popup was closed before completing. Your trips remain saved in this browser.';
  }
  if (lower.includes('popup-blocked')) {
    return 'Browser blocked the Google sign-in popup. Allow popups for this site or continue saving trips in this browser.';
  }
  if (lower.includes('unauthorized-domain')) {
    return 'Google sign-in is not authorized on this preview domain yet. Trips continue saving safely in this browser.';
  }
  if (lower.includes('operation-not-supported-in-this-environment')) {
    return 'Google sign-in popup is unsupported in this embedded view. Trips continue saving safely in this browser.';
  }
  if (lower.includes('network-request-failed')) {
    return 'Network error during Google sign-in. Check your connection and try again.';
  }
  return 'Could not complete Google sign-in. Your trips can still be saved and managed in this browser.';
}

export function extractFriendlyErrorMessage(
  err: unknown,
  fallback = 'Unable to sync saved trips right now. Please try again.'
): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  if (!raw) {
    return fallback;
  }

  let extracted = raw;
  if (raw.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string; operationType?: string };
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        extracted = parsed.error;
      }
    } catch {
      return fallback;
    }
  }

  const lower = extracted.toLowerCase();
  if (lower.includes('permission-denied') || lower.includes('missing or insufficient permissions')) {
    return 'Could not sync with cloud storage due to account permissions. Please sign out and sign back in, or check your trip status.';
  }
  if (lower.includes('unauthenticated')) {
    return 'Your session expired. Sign in again to sync trips to your Google account.';
  }
  if (lower.includes('unavailable') || lower.includes('network') || lower.includes('offline')) {
    return 'Cloud database is temporarily unreachable. Please check your internet connection and retry.';
  }

  return extracted.length > 220 ? fallback : extracted;
}
