import { useCallback, useEffect, useState } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiIsLoaded,
  useApiLoadingStatus,
  useMap,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin, Search, Star } from 'lucide-react';
import type { AttractionPin } from '../types/travel';

interface AttractionsMapProps {
  destinationName: string;
  center: { lat: number; lng: number };
  attractions: AttractionPin[];
  focusedPinId: string | null;
  onFocusPin: (pinId: string | null) => void;
  onSearchPlaces: (query: string) => Promise<void>;
  placesLoading: boolean;
  placesError: string | null;
  mapsApiKeyAvailable: boolean;
}

const CATEGORY_PIN_STYLE: Record<
  AttractionPin['category'],
  { bg: string; border: string; glyph: string }
> = {
  landmark: { bg: '#0f766e', border: '#115e59', glyph: '#ffffff' },
  dining: { bg: '#b45309', border: '#92400e', glyph: '#ffffff' },
  nature: { bg: '#15803d', border: '#166534', glyph: '#ffffff' },
  museum: { bg: '#1d4ed8', border: '#1e40af', glyph: '#ffffff' },
  neighborhood: { bg: '#475569', border: '#334155', glyph: '#ffffff' },
};

function CameraController({
  center,
  focusedPin,
}: {
  center: { lat: number; lng: number };
  focusedPin: AttractionPin | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    if (focusedPin) {
      map.panTo({ lat: focusedPin.lat, lng: focusedPin.lng });
      map.setZoom(14);
    } else {
      map.panTo(center);
      map.setZoom(12);
    }
  }, [map, center, focusedPin]);

  return null;
}

function MarkerWithWindow({
  pin,
  isSelected,
  onSelect,
  onClose,
}: {
  pin: AttractionPin;
  isSelected: boolean;
  onSelect: () => void;
  onClose: () => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const colors = CATEGORY_PIN_STYLE[pin.category] || CATEGORY_PIN_STYLE.landmark;

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: pin.lat, lng: pin.lng }}
        title={pin.name}
        zIndex={isSelected ? 1000 : 10}
        onClick={onSelect}
      >
        <Pin
          background={isSelected ? '#0f172a' : colors.bg}
          borderColor={isSelected ? '#0f172a' : colors.border}
          glyphColor={colors.glyph}
          scale={isSelected ? 1.18 : 1.0}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} pixelOffset={[0, -4]} onCloseClick={onClose}>
          <div className="max-w-[230px] p-1 text-slate-900">
            <div className="text-sm font-semibold leading-snug">{pin.name}</div>
            <div className="mt-1 text-xs text-slate-600 capitalize">
              {pin.category}
              {pin.rating ? ` · ${pin.rating.toFixed(1)} ★` : ''}
              {pin.dayNumber ? ` · Day ${pin.dayNumber}` : ''}
            </div>
            {pin.address && (
              <div className="mt-1 text-xs text-slate-500 leading-snug">{pin.address}</div>
            )}
            {pin.googleMapsUri && (
              <a
                href={pin.googleMapsUri}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-teal-800 hover:underline"
              >
                View on Google Maps
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export function AttractionsMap({
  destinationName,
  center,
  attractions,
  focusedPinId,
  onFocusPin,
  onSearchPlaces,
  placesLoading,
  placesError,
  mapsApiKeyAvailable,
}: AttractionsMapProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | AttractionPin['category']>('all');
  const [searchInput, setSearchInput] = useState('');
  const apiLoaded = useApiIsLoaded();
  const loadingStatus = useApiLoadingStatus();

  const filteredPins =
    categoryFilter === 'all'
      ? attractions
      : attractions.filter((a) => a.category === categoryFilter);

  const focusedPin = attractions.find((a) => a.id === focusedPinId) || null;

  const handleSubmitSearch = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = searchInput.trim();
      if (!trimmed) return;
      await onSearchPlaces(`${trimmed} in ${destinationName}`);
    },
    [searchInput, destinationName, onSearchPlaces]
  );

  const mapLoadFailed =
    !mapsApiKeyAvailable ||
    loadingStatus === APILoadingStatus.FAILED ||
    loadingStatus === APILoadingStatus.AUTH_FAILURE;

  return (
    <section
      aria-label={`Interactive attractions map for ${destinationName}`}
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      {/* Toolbar */}
      <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Interactive Attraction Map — {destinationName}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {filteredPins.length} mapped locations <span aria-hidden="true">·</span> Click any marker or list item to inspect
          </p>
        </div>

        <form onSubmit={handleSubmitSearch} className="flex items-center gap-2 w-full lg:w-auto">
          <label htmlFor="places-search-input" className="sr-only">
            Search places in {destinationName}
          </label>
          <div className="relative flex-1 lg:w-72">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="places-search-input"
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search cafes, landmarks..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-teal-700"
            />
          </div>
          <button
            type="submit"
            disabled={placesLoading || !searchInput.trim()}
            className="px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {placesLoading ? 'Searching...' : 'Find Places'}
          </button>
        </form>
      </div>

      {/* Category Filter Bar */}
      <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto">
        {(
          [
            { id: 'all', label: 'All Stops' },
            { id: 'landmark', label: 'Landmarks' },
            { id: 'dining', label: 'Dining' },
            { id: 'museum', label: 'Museums' },
            { id: 'nature', label: 'Nature' },
          ] as const
        ).map((tab) => {
          const active = categoryFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategoryFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-white text-slate-900 border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {placesError && (
        <div className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 text-xs text-amber-900">
          Places lookup warning: {placesError}
        </div>
      )}

      {/* Map + Synchronized Place List */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-8 h-[420px] lg:h-[480px] relative bg-slate-100">
          {mapLoadFailed ? (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
              <MapPin className="w-8 h-8 text-slate-400 mb-2" aria-hidden="true" />
              <div className="text-sm font-medium text-slate-800">
                Interactive map canvas unavailable
              </div>
              <p className="mt-1 text-xs text-slate-500 max-w-md">
                Google Maps JavaScript API could not initialize. Use the attraction directory beside this panel to review coordinates and ratings.
              </p>
            </div>
          ) : !apiLoaded ? (
            <div className="w-full h-full flex items-center justify-center text-xs text-slate-500">
              Loading Google Maps...
            </div>
          ) : (
            <GoogleMap
              defaultCenter={center}
              defaultZoom={12}
              mapId="DEMO_MAP_ID"
              gestureHandling="greedy"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              style={{ width: '100%', height: '100%' }}
            >
              <CameraController center={center} focusedPin={focusedPin} />
              {filteredPins.map((pin) => (
                <MarkerWithWindow
                  key={pin.id}
                  pin={pin}
                  isSelected={pin.id === focusedPinId}
                  onSelect={() => onFocusPin(pin.id)}
                  onClose={() => onFocusPin(null)}
                />
              ))}
            </GoogleMap>
          )}
        </div>

        <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-slate-200 max-h-[420px] lg:max-h-[480px] overflow-y-auto divide-y divide-slate-100">
          {filteredPins.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No attractions match this category filter.
            </div>
          ) : (
            filteredPins.map((pin) => {
              const selected = pin.id === focusedPinId;
              return (
                <button
                  key={pin.id}
                  type="button"
                  onClick={() => onFocusPin(pin.id)}
                  className={`w-full text-left p-3.5 transition-colors hover:bg-slate-50 ${
                    selected ? 'bg-teal-50/70' : 'bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-medium text-slate-900 leading-snug">
                      {pin.name}
                    </span>
                    {pin.rating && (
                      <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums text-slate-700 shrink-0">
                        <Star className="w-3 h-3 text-amber-500 fill-amber-500" aria-hidden="true" />
                        {pin.rating.toFixed(1)}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 capitalize">
                    {pin.category}
                    {pin.dayNumber ? ` · Day ${pin.dayNumber}` : ''}
                    {pin.estimatedCostUsd !== undefined && pin.estimatedCostUsd > 0
                      ? ` · ~$${pin.estimatedCostUsd}`
                      : ''}
                  </div>
                  {pin.address && (
                    <div className="mt-1 text-xs text-slate-400 truncate">{pin.address}</div>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
