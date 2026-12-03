import { useState } from 'react';
import type { User } from 'firebase/auth';
import { Cloud, FolderOpen, HardDrive, Save, Trash2 } from 'lucide-react';
import { BUDGET_OPTION_PROFILES } from '../lib/budget';
import { formatDualCurrency } from '../lib/currency';
import { TRIP_TYPE_PROFILES } from '../lib/tripTypes';
import type {
  CurrencyCode,
  Destination,
  SavedTripRecord,
  TravelPreferences,
  TripStatus,
} from '../types/travel';

interface SavedTripsViewProps {
  user: User | null;
  authError: string | null;
  activeDestination: Destination;
  activePreferences: TravelPreferences;
  activeEstimatedTotalUsd: number;
  trips: SavedTripRecord[];
  activeCurrency: CurrencyCode;
  loading: boolean;
  savingTrip: boolean;
  saveFeedback: string | null;
  error: string | null;
  onSignIn: () => void;
  onSaveCurrentTrip: (notes: string) => Promise<void>;
  onLoadTrip: (trip: SavedTripRecord) => void;
  onUpdateStatus: (tripId: string, status: TripStatus) => Promise<void>;
  onUpdateNotes: (tripId: string, notes: string) => Promise<void>;
  onDeleteTrip: (tripId: string) => Promise<void>;
  onExploreDiscover: () => void;
}

export function SavedTripsView({
  user,
  authError,
  activeDestination,
  activePreferences,
  activeEstimatedTotalUsd,
  trips,
  activeCurrency,
  loading,
  savingTrip,
  saveFeedback,
  error,
  onSignIn,
  onSaveCurrentTrip,
  onLoadTrip,
  onUpdateStatus,
  onUpdateNotes,
  onDeleteTrip,
  onExploreDiscover,
}: SavedTripsViewProps) {
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [draftNotes, setDraftNotes] = useState<string>('');
  const [quickSaveNotes, setQuickSaveNotes] = useState<string>('');
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  const activeTripProfile = TRIP_TYPE_PROFILES[activePreferences.tripType] || TRIP_TYPE_PROFILES.friends;
  const activeBudgetOption =
    BUDGET_OPTION_PROFILES[activePreferences.budgetTier] || BUDGET_OPTION_PROFILES.balanced;
  const activeTotalDual = formatDualCurrency(activeEstimatedTotalUsd, activePreferences.currency);

  const handleQuickSave = async () => {
    await onSaveCurrentTrip(quickSaveNotes.trim());
    setQuickSaveNotes('');
  };

  return (
    <section aria-label="Saved trips" className="space-y-5">
      {/* Header + Sync Status */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Saved Trips</h2>
          <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
            {user ? (
              <>
                <Cloud className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                <span>
                  {trips.length} {trips.length === 1 ? 'trip' : 'trips'} synced to{' '}
                  {user.email || 'your Google account'}
                </span>
              </>
            ) : (
              <>
                <HardDrive className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                <span>
                  {trips.length} {trips.length === 1 ? 'trip' : 'trips'} saved in this browser · Sign in
                  with Google anytime to sync across devices
                </span>
              </>
            )}
          </p>
        </div>

        {!user && (
          <button
            type="button"
            onClick={onSignIn}
            className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto"
          >
            Sign in with Google to Sync
          </button>
        )}
      </div>

      {authError && (
        <div role="alert" className="bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 rounded-xl text-sm">
          {authError}
        </div>
      )}

      {error && (
        <div role="alert" className="bg-red-50 border border-red-200 text-red-900 px-4 py-3 rounded-xl text-sm">
          {error}
        </div>
      )}

      {saveFeedback && (
        <div className="bg-teal-50 border border-teal-200 text-teal-900 px-4 py-3 rounded-xl text-sm">
          {saveFeedback}
        </div>
      )}

      {/* Save Active Trip Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Save Current Trip — {activeDestination.name}, {activeDestination.country}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {activeTripProfile.label} <span aria-hidden="true">·</span> {activePreferences.durationDays}{' '}
              days <span aria-hidden="true">·</span> {activePreferences.travelers}{' '}
              {activePreferences.travelers === 1 ? 'traveler' : 'travelers'}{' '}
              <span aria-hidden="true">·</span> {activeBudgetOption.shortLabel}{' '}
              <span aria-hidden="true">·</span>{' '}
              <span className="font-mono tabular-nums">
                Est. {activeTotalDual.primary} ({activeTotalDual.secondary})
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <label htmlFor="quick-save-trip-notes" className="sr-only">
            Optional trip notes
          </label>
          <input
            id="quick-save-trip-notes"
            type="text"
            maxLength={1000}
            value={quickSaveNotes}
            onChange={(e) => setQuickSaveNotes(e.target.value)}
            placeholder="Optional notes (e.g., preferred dates, hotel area, train or flight timing)..."
            className="flex-1 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-teal-700"
          />
          <button
            type="button"
            disabled={savingTrip}
            onClick={() => void handleQuickSave()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            {savingTrip ? 'Saving...' : 'Save Current Trip'}
          </button>
        </div>
      </div>

      {/* Saved Trips List */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3" aria-busy="true">
          {[0, 1].map((i) => (
            <div key={i} className="h-20 bg-slate-100 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : trips.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <h3 className="text-base font-semibold text-slate-900">No saved trips yet</h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Click <span className="font-medium text-slate-900">Save Current Trip</span> above to bookmark{' '}
            {activeDestination.name}, or discover and compare other destinations first.
          </p>
          <div>
            <button
              type="button"
              onClick={onExploreDiscover}
              className="px-4 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors"
            >
              Browse Destinations in Discover
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {trips.map((trip) => {
            const isArchived = trip.status === 'archived';
            const isEditingNotes = editingNotesId === trip.id;
            const busy = actionBusyId === trip.id;
            const displayCurrency = trip.currency || activeCurrency || 'USD';
            const totalDual = formatDualCurrency(trip.estimatedTotalUsd, displayCurrency);
            const tripTypeLabel = TRIP_TYPE_PROFILES[trip.tripType || 'friends']?.label || 'Friends Trip';
            const isLocalOnly = trip.userId === 'local-browser';

            return (
              <article
                key={trip.id}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold text-slate-900">
                        {trip.destinationName}, {trip.country}
                      </h3>
                      <span className="text-[11px] font-medium text-slate-500">
                        {isLocalOnly ? '· Browser saved' : '· Cloud synced'}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      {tripTypeLabel} <span aria-hidden="true">·</span> {trip.durationDays} days{' '}
                      <span aria-hidden="true">·</span> {trip.travelers}{' '}
                      {trip.travelers === 1 ? 'traveler' : 'travelers'}{' '}
                      <span aria-hidden="true">·</span>{' '}
                      <span>{BUDGET_OPTION_PROFILES[trip.budgetTier]?.shortLabel || trip.budgetTier}</span>{' '}
                      <span aria-hidden="true">·</span>{' '}
                      <span className="font-mono tabular-nums">
                        Est. {totalDual.primary} ({totalDual.secondary})
                      </span>{' '}
                      <span aria-hidden="true">·</span>{' '}
                      <span className="font-mono tabular-nums">
                        {Math.round(trip.similarityScore * 100)}% match
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <label htmlFor={`status-${trip.id}`} className="sr-only">
                      Status for {trip.destinationName}
                    </label>
                    <select
                      id={`status-${trip.id}`}
                      value={trip.status}
                      disabled={busy || isArchived}
                      onChange={async (e) => {
                        setActionBusyId(trip.id);
                        try {
                          await onUpdateStatus(trip.id, e.target.value as TripStatus);
                        } finally {
                          setActionBusyId(null);
                        }
                      }}
                      className="px-2.5 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg disabled:opacity-60"
                    >
                      <option value="planning">Planning</option>
                      <option value="confirmed">Confirmed</option>
                      <option value="archived">Archived</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => onLoadTrip(trip)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                      Open in Planner
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      aria-label={`Delete trip to ${trip.destinationName}`}
                      onClick={async () => {
                        setActionBusyId(trip.id);
                        try {
                          await onDeleteTrip(trip.id);
                        } finally {
                          setActionBusyId(null);
                        }
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </div>

                {/* Notes section */}
                <div className="pt-3 border-t border-slate-100">
                  {isEditingNotes ? (
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        maxLength={1000}
                        value={draftNotes}
                        onChange={(e) => setDraftNotes(e.target.value)}
                        aria-label={`Edit notes for ${trip.destinationName}`}
                        className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setActionBusyId(trip.id);
                            try {
                              await onUpdateNotes(trip.id, draftNotes);
                              setEditingNotesId(null);
                            } finally {
                              setActionBusyId(null);
                            }
                          }}
                          className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                        >
                          Save Notes
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingNotesId(null)}
                          className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-4 text-xs text-slate-600">
                      <span>{trip.notes ? `Notes: ${trip.notes}` : 'No notes recorded.'}</span>
                      {!isArchived && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNotesId(trip.id);
                            setDraftNotes(trip.notes || '');
                          }}
                          className="text-teal-800 font-medium hover:underline whitespace-nowrap shrink-0"
                        >
                          Edit Notes
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {trip.itinerarySummary && trip.itinerarySummary.length > 0 && (
                  <div className="pt-2 text-xs text-slate-500 space-y-1">
                    {trip.itinerarySummary.map((line, i) => (
                      <div key={i} className="truncate">
                        {line}
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
