import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { BudgetTier, CurrencyCode, SavedTripRecord, TripStatus, TripType } from '../types/travel';
import { sanitizeDestinationId, sortTripsByUpdatedAt } from './localTrips';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreErrors';

export async function syncUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    const payload: Record<string, unknown> = {
      uid: user.uid,
      displayName: (user.displayName || user.email?.split('@')[0] || 'Traveler').slice(0, 120),
      email: (user.email || '').slice(0, 200),
      updatedAt: serverTimestamp(),
    };
    if (user.photoURL) {
      payload.photoURL = user.photoURL.slice(0, 500);
    }
    await setDoc(doc(db, 'users', user.uid), payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserTrips(
  uid: string,
  onData: (trips: SavedTripRecord[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = 'trips';
  const q = query(collection(db, 'trips'), where('userId', '==', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: SavedTripRecord[] = snapshot.docs.map((d) => {
        const data = d.data() as SavedTripRecord;
        return {
          ...data,
          id: d.id,
        };
      });
      onData(sortTripsByUpdatedAt(items));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export interface CreateTripInput {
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

export async function createSavedTrip(uid: string, input: CreateTripInput): Promise<string> {
  const tripId = `trip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `trips/${tripId}`;

  try {
    const safeSummary = input.itinerarySummary
      .slice(0, 14)
      .map((line) => String(line).slice(0, 400));

    await setDoc(doc(db, 'trips', tripId), {
      id: tripId,
      userId: uid,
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
      itinerarySummary: safeSummary,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return tripId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSavedTripStatus(tripId: string, status: TripStatus): Promise<void> {
  const path = `trips/${tripId}`;
  try {
    await updateDoc(doc(db, 'trips', tripId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateSavedTripNotes(tripId: string, notes: string): Promise<void> {
  const path = `trips/${tripId}`;
  try {
    await updateDoc(doc(db, 'trips', tripId), {
      notes: notes.slice(0, 1000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSavedTrip(tripId: string): Promise<void> {
  const path = `trips/${tripId}`;
  try {
    await deleteDoc(doc(db, 'trips', tripId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
