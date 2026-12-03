import { useCallback, useEffect, useMemo, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { DESTINATIONS } from './data/destinations';
import { calculateBudgetBreakdown } from './lib/budget';
import { formatDualCurrency } from './lib/currency';
import { auth, googleProvider } from './lib/firebase';
import {
  clearLocalTrips,
  createLocalTrip,
  deleteLocalTrip,
  extractFriendlyErrorMessage,
  formatAuthErrorMessage,
  loadLocalTrips,
  updateLocalTripNotes,
  updateLocalTripStatus,
} from './lib/localTrips';
import { rankDestinations } from './lib/recommender';
import { TRIP_TYPE_PROFILES } from './lib/tripTypes';
import {
  createSavedTrip,
  deleteSavedTrip,
  subscribeUserTrips,
  syncUserProfile,
  updateSavedTripNotes,
  updateSavedTripStatus,
} from './lib/tripsService';
import { AttractionsMap } from './components/AttractionsMap';
import { BudgetView } from './components/BudgetView';
import { DestinationCatalog } from './components/DestinationCatalog';
import { DestinationSearchBar } from './components/DestinationSearchBar';
import { ItineraryView } from './components/ItineraryView';
import { PreferencePanel } from './components/PreferencePanel';
import { SavedTripsView } from './components/SavedTripsView';
import { TopNav, type WorkspaceTab } from './components/TopNav';
import { WeatherWidget } from './components/WeatherWidget';
import type {
  AttractionPin,
  CurrencyCode,
  Destination,
  GeneratedItinerary,
  RecommendationResult,
  SavedTripRecord,
  TravelPreferences,
  TripStatus,
  WeatherReport,
} from './types/travel';

const DEFAULT_PREFERENCES: TravelPreferences = {
  cultureWeight: 5,
  gastronomyWeight: 4,
  natureWeight: 3,
  nightlifeWeight: 3,
  relaxationWeight: 4,
  architectureWeight: 4,
  climate: 'any',
  pace: 'moderate',
  budgetTier: 'balanced',
  tripType: 'friends',
  currency: 'INR',
  budgetLimitUsd: 1200,
  durationDays: 5,
  travelers: 4,
};

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('discover');
  const [preferences, setPreferences] = useState<TravelPreferences>(DEFAULT_PREFERENCES);
  const [recommendations, setRecommendations] = useState<RecommendationResult[]>(() =>
    rankDestinations(DESTINATIONS, DEFAULT_PREFERENCES)
  );
  const [isRanking, setIsRanking] = useState(false);
  const [customDestinations, setCustomDestinations] = useState<Destination[]>([]);

  const [selectedDestId, setSelectedDestId] = useState<string>(
    () => rankDestinations(DESTINATIONS, DEFAULT_PREFERENCES)[0].destination.id
  );
  const allDestinations = useMemo(
    () => [...customDestinations, ...DESTINATIONS],
    [customDestinations]
  );
  const selectedDestination = useMemo(
    () => allDestinations.find((d) => d.id === selectedDestId) || DESTINATIONS[0],
    [allDestinations, selectedDestId]
  );

  // Google Maps Quota Banner state (Case A Demo Key specialization)
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  // Attractions & Map focus state
  const [searchedPlaces, setSearchedPlaces] = useState<AttractionPin[]>([]);
  const [placesLoading, setPlacesLoading] = useState(false);
  const [placesError, setPlacesError] = useState<string | null>(null);
  const [focusedPinId, setFocusedPinId] = useState<string | null>(null);

  // Weather state
  const [weather, setWeather] = useState<WeatherReport | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  // Gemini AI Itinerary state
  const [itinerary, setItinerary] = useState<GeneratedItinerary | null>(null);
  const [generatingItinerary, setGeneratingItinerary] = useState(false);
  const [itineraryError, setItineraryError] = useState<string | null>(null);

  // Firebase Auth + Saved Trips state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [savedTrips, setSavedTrips] = useState<SavedTripRecord[]>([]);
  const [localTrips, setLocalTrips] = useState<SavedTripRecord[]>(() => loadLocalTrips());
  const [tripsLoading, setTripsLoading] = useState(false);
  const [tripsError, setTripsError] = useState<string | null>(null);
  const [savingTrip, setSavingTrip] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  // Listen to global Google Maps quota events
  useEffect(() => {
    const handler = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  // Auth state listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setAuthError(null);
        try {
          await syncUserProfile(nextUser);
        } catch (err) {
          console.error('Failed to sync user profile:', err);
        }
      }
    });
    return () => unsub();
  }, []);

  // Migrate browser-saved trips into Firestore when user signs in, and subscribe to cloud trips
  useEffect(() => {
    if (!authReady || !user) {
      setSavedTrips([]);
      setTripsLoading(false);
      setTripsError(null);
      return;
    }

    let cancelled = false;
    const pendingLocal = loadLocalTrips();
    if (pendingLocal.length > 0) {
      void (async () => {
        try {
          for (const localTrip of pendingLocal) {
            await createSavedTrip(user.uid, {
              destinationId: localTrip.destinationId,
              destinationName: localTrip.destinationName,
              country: localTrip.country,
              lat: localTrip.lat,
              lng: localTrip.lng,
              durationDays: localTrip.durationDays,
              travelers: localTrip.travelers,
              budgetTier: localTrip.budgetTier,
              tripType: localTrip.tripType || 'friends',
              currency: localTrip.currency || 'INR',
              estimatedTotalUsd: localTrip.estimatedTotalUsd,
              budgetLimitUsd: localTrip.budgetLimitUsd,
              similarityScore: localTrip.similarityScore,
              notes: localTrip.notes || '',
              itinerarySummary: localTrip.itinerarySummary || [],
            });
          }
          if (!cancelled) {
            clearLocalTrips();
            setLocalTrips([]);
          }
        } catch (err) {
          console.error('Failed to migrate browser trips to cloud:', err);
        }
      })();
    }

    setTripsLoading(true);
    setTripsError(null);
    const unsub = subscribeUserTrips(
      user.uid,
      (items) => {
        setSavedTrips(items);
        setTripsLoading(false);
      },
      (err) => {
        setTripsError(extractFriendlyErrorMessage(err));
        setTripsLoading(false);
      }
    );
    return () => {
      cancelled = true;
      unsub();
    };
  }, [authReady, user]);

  // Fetch live Weather & Places whenever selected destination changes
  const fetchWeatherForDestination = useCallback(async (dest: Destination) => {
    setWeatherLoading(true);
    setWeatherError(null);
    try {
      const url = new URL('/api/weather', window.location.origin);
      url.searchParams.set('lat', String(dest.lat));
      url.searchParams.set('lng', String(dest.lng));
      url.searchParams.set('locationName', `${dest.name}, ${dest.country}`);

      const res = await fetch(url.toString());
      const data = (await res.json()) as { weather?: WeatherReport; error?: string; quotaExceeded?: boolean };
      if (!res.ok) {
        if (res.status === 429 || data.quotaExceeded) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      if (data.weather) {
        setWeather(data.weather);
      }
    } catch (err) {
      setWeatherError(err instanceof Error ? err.message : 'Weather unavailable');
    } finally {
      setWeatherLoading(false);
    }
  }, []);

  const searchPlacesForDestination = useCallback(
    async (queryText: string, dest: Destination) => {
      setPlacesLoading(true);
      setPlacesError(null);
      try {
        const url = new URL('/api/places/search', window.location.origin);
        url.searchParams.set('q', queryText);
        url.searchParams.set('lat', String(dest.lat));
        url.searchParams.set('lng', String(dest.lng));

        const res = await fetch(url.toString());
        const data = (await res.json()) as { places?: AttractionPin[]; error?: string; quotaExceeded?: boolean };
        if (!res.ok) {
          if (res.status === 429 || data.quotaExceeded) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
          throw new Error(data.error || `HTTP ${res.status}`);
        }
        setSearchedPlaces(Array.isArray(data.places) ? data.places : []);
      } catch (err) {
        setPlacesError(err instanceof Error ? err.message : 'Places search failed');
      } finally {
        setPlacesLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    setFocusedPinId(null);
    setSearchedPlaces([]);
    setSaveFeedback(null);
    fetchWeatherForDestination(selectedDestination);
    searchPlacesForDestination(`top attractions and dining in ${selectedDestination.name}`, selectedDestination);
    if (itinerary && itinerary.destinationId !== selectedDestination.id) {
      setItinerary(null);
      setItineraryError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDestination.id]);

  const handleSelectCustomOrCurated = (dest: Destination) => {
    if (dest.isCustomSearch) {
      setCustomDestinations((prev) => {
        const filtered = prev.filter((d) => d.id !== dest.id);
        return [dest, ...filtered].slice(0, 8);
      });
    }
    setSelectedDestId(dest.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpdatePreferences = (next: TravelPreferences) => {
    setPreferences(next);
    setRecommendations(rankDestinations(DESTINATIONS, next));
  };

  const handleRunRecommendation = async () => {
    setIsRanking(true);
    try {
      const res = await fetch('/api/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(preferences),
      });
      if (res.ok) {
        const data = (await res.json()) as { recommendations?: RecommendationResult[] };
        if (Array.isArray(data.recommendations) && data.recommendations.length > 0) {
          setRecommendations(data.recommendations);
          setSelectedDestId(data.recommendations[0].destination.id);
          return;
        }
      }
      const localRanked = rankDestinations(DESTINATIONS, preferences);
      setRecommendations(localRanked);
      setSelectedDestId(localRanked[0].destination.id);
    } finally {
      setIsRanking(false);
    }
  };

  // Merge curated destination pins, Places API results, and AI itinerary pins
  const combinedAttractions = useMemo<AttractionPin[]>(() => {
    const byName: Record<string, AttractionPin> = {};
    for (const seed of selectedDestination.seedAttractions) {
      byName[seed.name.toLowerCase()] = seed;
    }
    for (const place of searchedPlaces) {
      byName[place.name.toLowerCase()] = place;
    }
    if (itinerary && itinerary.destinationId === selectedDestination.id) {
      itinerary.days.forEach((day) => {
        day.activities.forEach((act, idx) => {
          const key = act.title.toLowerCase();
          byName[key] = {
            id: `itin-${day.day}-${idx}`,
            name: act.title,
            category: act.category,
            lat: act.lat,
            lng: act.lng,
            address: act.address,
            estimatedCostUsd: act.estimatedCostUsd,
            dayNumber: day.day,
            source: 'itinerary',
          };
        });
      });
    }
    return Object.values(byName);
  }, [selectedDestination, searchedPlaces, itinerary]);

  const handleGenerateItinerary = async (overridePrefs?: TravelPreferences) => {
    const activePrefs = overridePrefs ?? preferences;
    setGeneratingItinerary(true);
    setItineraryError(null);
    setSaveFeedback(null);

    try {
      const res = await fetch('/api/itinerary/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destinationId: selectedDestination.id,
          destination: selectedDestination.isCustomSearch ? selectedDestination : undefined,
          preferences: activePrefs,
          attractions: combinedAttractions.slice(0, 10),
        }),
      });
      const data = (await res.json()) as { itinerary?: GeneratedItinerary; error?: string };
      if (!res.ok || !data.itinerary) {
        throw new Error(data.error || `Failed to generate itinerary (${res.status})`);
      }
      setItinerary(data.itinerary);
    } catch (err) {
      setItineraryError(
        err instanceof Error ? err.message : 'Unable to generate itinerary at this moment.'
      );
    } finally {
      setGeneratingItinerary(false);
    }
  };

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(formatAuthErrorMessage(err));
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleSaveTrip = async (notes: string) => {
    setSavingTrip(true);
    setSaveFeedback(null);
    setTripsError(null);

    const budget = calculateBudgetBreakdown(selectedDestination, preferences);
    const match = recommendations.find((r) => r.destination.id === selectedDestination.id);
    const summary =
      itinerary && itinerary.destinationId === selectedDestination.id
        ? itinerary.days.map((d) => `Day ${d.day}: ${d.theme}`)
        : selectedDestination.highlights.map((h, i) => `Stop ${i + 1}: ${h}`);

    const tripInput = {
      destinationId: selectedDestination.id,
      destinationName: selectedDestination.name,
      country: selectedDestination.country,
      lat: selectedDestination.lat,
      lng: selectedDestination.lng,
      durationDays: preferences.durationDays,
      travelers: preferences.travelers,
      budgetTier: preferences.budgetTier,
      tripType: preferences.tripType,
      currency: preferences.currency,
      estimatedTotalUsd: budget.totalUsd,
      budgetLimitUsd: preferences.budgetLimitUsd,
      similarityScore: match?.cosineSimilarity ?? 0.85,
      notes,
      itinerarySummary: summary,
    };

    try {
      if (!user) {
        const { trips } = createLocalTrip(tripInput);
        setLocalTrips(trips);
        setSaveFeedback(
          `Saved "${selectedDestination.name}" to Saved Trips (stored in this browser).`
        );
        return;
      }

      await createSavedTrip(user.uid, tripInput);
      setSaveFeedback(`Saved "${selectedDestination.name}" trip to Saved Trips.`);
    } catch (err) {
      setSaveFeedback(extractFriendlyErrorMessage(err, 'Failed to save trip. Please try again.'));
    } finally {
      setSavingTrip(false);
    }
  };

  const handleUpdateTripStatus = async (tripId: string, status: TripStatus) => {
    setTripsError(null);
    try {
      if (!user || tripId.startsWith('local-')) {
        setLocalTrips(updateLocalTripStatus(tripId, status));
        return;
      }
      await updateSavedTripStatus(tripId, status);
    } catch (err) {
      setTripsError(extractFriendlyErrorMessage(err, 'Could not update trip status.'));
    }
  };

  const handleUpdateTripNotes = async (tripId: string, notes: string) => {
    setTripsError(null);
    try {
      if (!user || tripId.startsWith('local-')) {
        setLocalTrips(updateLocalTripNotes(tripId, notes));
        return;
      }
      await updateSavedTripNotes(tripId, notes);
    } catch (err) {
      setTripsError(extractFriendlyErrorMessage(err, 'Could not save trip notes.'));
    }
  };

  const handleDeleteSavedTrip = async (tripId: string) => {
    setTripsError(null);
    try {
      if (!user || tripId.startsWith('local-')) {
        setLocalTrips(deleteLocalTrip(tripId));
        return;
      }
      await deleteSavedTrip(tripId);
    } catch (err) {
      setTripsError(extractFriendlyErrorMessage(err, 'Could not delete saved trip.'));
    }
  };

  const handleFocusActivityOnMap = (lat: number, lng: number, title: string) => {
    const match = combinedAttractions.find(
      (a) =>
        a.name.toLowerCase() === title.toLowerCase() ||
        (Math.abs(a.lat - lat) < 0.0005 && Math.abs(a.lng - lng) < 0.0005)
    );
    if (match) {
      setFocusedPinId(match.id);
    }
    setActiveTab('discover');
  };

  const handleLoadSavedTrip = (trip: SavedTripRecord) => {
    const exists = allDestinations.find((d) => d.id === trip.destinationId);
    if (!exists) {
      const restored: Destination = {
        id: trip.destinationId,
        name: trip.destinationName,
        country: trip.country,
        region: 'Saved Place',
        tagline: `${trip.destinationName}, ${trip.country}`,
        description: `Saved custom destination in ${trip.country}.`,
        lat: trip.lat,
        lng: trip.lng,
        costIndex: 0.85,
        avgDailyFlightBaseUsd: 500,
        avgTempC: 22,
        climateZone: 'temperate',
        bestMonths: 'Year-round',
        currency: trip.currency || 'USD',
        editorialTone: 'from-slate-800 via-teal-900 to-slate-900',
        highlights: [trip.destinationName],
        features: {
          culture: 0.8,
          gastronomy: 0.8,
          nature: 0.78,
          nightlife: 0.7,
          relaxation: 0.75,
          architecture: 0.78,
          walkability: 0.75,
        },
        seedAttractions: [],
        isCustomSearch: true,
      };
      setCustomDestinations((prev) => [restored, ...prev]);
    }

    setSelectedDestId(trip.destinationId);
    setPreferences((prev) => ({
      ...prev,
      durationDays: trip.durationDays,
      travelers: trip.travelers,
      budgetTier: trip.budgetTier,
      tripType: trip.tripType || prev.tripType,
      currency: trip.currency || prev.currency,
      budgetLimitUsd: trip.budgetLimitUsd,
    }));
    setActiveTab('itinerary');
  };

  const selectedMatch = recommendations.find((r) => r.destination.id === selectedDestination.id);
  const selectedBudget = calculateBudgetBreakdown(selectedDestination, preferences);
  const selectedCostDual = formatDualCurrency(selectedBudget.totalUsd, preferences.currency);
  const activeTripProfile = TRIP_TYPE_PROFILES[preferences.tripType];
  const visibleSavedTrips = user ? savedTrips : localTrips;

  return (
    <APIProvider
      apiKey={MAPS_API_KEY}
      language="en"
      region="US"
      libraries={['marker', 'places']}
    >
      <div id="top" className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
        {quotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}

        <TopNav
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          user={user}
          authReady={authReady}
          savedCount={visibleSavedTrips.length}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
        />

        <main className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
          {authError && (
            <div role="alert" className="bg-amber-50 border border-amber-200 text-amber-900 px-4 py-2.5 rounded-xl text-xs">
              {authError}
            </div>
          )}

          {/* Global Place / Destination Search Bar */}
          <DestinationSearchBar
            curatedDestinations={DESTINATIONS}
            activeDestination={selectedDestination}
            onSelectDestination={handleSelectCustomOrCurated}
          />

          {/* Contextual Summary Strip for Active Destination */}
          <section
            aria-label="Active destination summary"
            className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
          >
            <div className="space-y-1">
              <div className="text-xs text-slate-500">
                Active Destination <span aria-hidden="true">·</span> {selectedDestination.region}{' '}
                <span aria-hidden="true">·</span> Best {selectedDestination.bestMonths}{' '}
                <span aria-hidden="true">·</span> {activeTripProfile.label}
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
                {selectedDestination.name}, {selectedDestination.country}
              </h1>
              <p className="text-sm text-slate-600 max-w-2xl">{selectedDestination.description}</p>
            </div>

            <div className="flex flex-wrap items-center gap-6 sm:gap-8 shrink-0 border-t lg:border-t-0 pt-4 lg:pt-0 border-slate-100">
              <div>
                <div className="text-xs text-slate-500">Cosine Match</div>
                <div className="text-xl font-bold font-mono tabular-nums text-teal-800">
                  {selectedMatch ? `${selectedMatch.matchPercentage}%` : 'Custom'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Est. Trip Cost</div>
                <div className="text-xl font-bold font-mono tabular-nums text-slate-900">
                  {selectedCostDual.primary}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-slate-500">
                  {selectedCostDual.secondary}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Group &amp; Days</div>
                <div className="text-xl font-bold font-mono tabular-nums text-slate-900">
                  {preferences.durationDays}d / {preferences.travelers}p
                </div>
                <div className="mt-1 inline-flex rounded-md bg-slate-100 p-0.5">
                  {(['INR', 'USD'] as CurrencyCode[]).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => handleUpdatePreferences({ ...preferences, currency: code })}
                      className={`px-2 py-0.5 text-[11px] font-mono font-medium rounded ${
                        preferences.currency === code
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {code === 'INR' ? '₹ INR' : '$ USD'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {activeTab === 'discover' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-4 xl:col-span-3">
                  <PreferencePanel
                    preferences={preferences}
                    onChange={handleUpdatePreferences}
                    onRunRecommendation={handleRunRecommendation}
                    isRanking={isRanking}
                  />
                </div>

                <div className="lg:col-span-8 xl:col-span-9 space-y-6">
                  <WeatherWidget
                    destinationName={`${selectedDestination.name}, ${selectedDestination.country}`}
                    weather={weather}
                    loading={weatherLoading}
                    error={weatherError}
                    onRetry={() => fetchWeatherForDestination(selectedDestination)}
                  />

                  <AttractionsMap
                    destinationName={selectedDestination.name}
                    center={{ lat: selectedDestination.lat, lng: selectedDestination.lng }}
                    attractions={combinedAttractions}
                    focusedPinId={focusedPinId}
                    onFocusPin={setFocusedPinId}
                    onSearchPlaces={(q) => searchPlacesForDestination(q, selectedDestination)}
                    placesLoading={placesLoading}
                    placesError={placesError}
                    mapsApiKeyAvailable={Boolean(MAPS_API_KEY)}
                  />
                </div>
              </div>

              <DestinationCatalog
                recommendations={recommendations}
                selectedId={selectedDestination.id}
                preferences={preferences}
                onSelectDestination={(id) => {
                  setSelectedDestId(id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onOpenItinerary={(id) => {
                  setSelectedDestId(id);
                  setActiveTab('itinerary');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </div>
          )}

          {activeTab === 'itinerary' && (
            <ItineraryView
              destination={selectedDestination}
              preferences={preferences}
              itinerary={itinerary}
              generating={generatingItinerary}
              error={itineraryError}
              savingTrip={savingTrip}
              saveFeedback={saveFeedback}
              onUpdatePreferences={handleUpdatePreferences}
              onGenerate={handleGenerateItinerary}
              onFocusActivityOnMap={handleFocusActivityOnMap}
              onSaveTrip={handleSaveTrip}
            />
          )}

          {activeTab === 'budget' && (
            <BudgetView
              destination={selectedDestination}
              preferences={preferences}
              savingTrip={savingTrip}
              saveFeedback={saveFeedback}
              onUpdatePreferences={handleUpdatePreferences}
              onMakeBudgetPlan={(nextPrefs) => {
                setActiveTab('itinerary');
                window.scrollTo({ top: 0, behavior: 'smooth' });
                void handleGenerateItinerary(nextPrefs ?? preferences);
              }}
              onSaveTrip={handleSaveTrip}
            />
          )}

          {activeTab === 'saved' && (
            <SavedTripsView
              user={user}
              authError={authError}
              activeDestination={selectedDestination}
              activePreferences={preferences}
              activeEstimatedTotalUsd={selectedBudget.totalUsd}
              trips={visibleSavedTrips}
              activeCurrency={preferences.currency}
              loading={tripsLoading}
              savingTrip={savingTrip}
              saveFeedback={saveFeedback}
              error={tripsError}
              onSignIn={handleSignIn}
              onSaveCurrentTrip={handleSaveTrip}
              onLoadTrip={handleLoadSavedTrip}
              onUpdateStatus={handleUpdateTripStatus}
              onUpdateNotes={handleUpdateTripNotes}
              onDeleteTrip={handleDeleteSavedTrip}
              onExploreDiscover={() => {
                setActiveTab('discover');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}
        </main>

        <footer className="border-t border-slate-200 bg-white mt-12">
          <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
            <span>TravelPlanner AI — Personalized Destination Matching &amp; Itinerary Platform</span>
            <span>Interactive mapping, Places, and Weather powered by Google Maps Platform</span>
          </div>
        </footer>
      </div>
    </APIProvider>
  );
}
