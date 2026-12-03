import { useState } from 'react';
import { MapPin, Search, X } from 'lucide-react';
import type { Destination } from '../types/travel';

interface DestinationSearchBarProps {
  curatedDestinations: Destination[];
  activeDestination: Destination;
  onSelectDestination: (destination: Destination) => void;
}

export function DestinationSearchBar({
  curatedDestinations,
  activeDestination,
  onSelectDestination,
}: DestinationSearchBarProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Destination[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    setSearching(true);
    setError(null);
    setHasSearched(true);

    // Match curated catalog first so known cities stay rich with curated traits
    const lower = trimmed.toLowerCase();
    const localMatches = curatedDestinations.filter(
      (d) =>
        d.name.toLowerCase().includes(lower) ||
        d.country.toLowerCase().includes(lower) ||
        d.region.toLowerCase().includes(lower)
    );

    try {
      const url = new URL('/api/destinations/search', window.location.origin);
      url.searchParams.set('q', trimmed);
      const res = await fetch(url.toString());
      const data = (await res.json()) as {
        destinations?: Destination[];
        error?: string;
        quotaExceeded?: boolean;
      };

      if (!res.ok) {
        if (res.status === 429 || data.quotaExceeded) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        if (localMatches.length > 0) {
          setResults(localMatches);
          return;
        }
        throw new Error(data.error || `Search failed (${res.status})`);
      }

      const apiMatches = Array.isArray(data.destinations) ? data.destinations : [];
      const seenNames = new Set(localMatches.map((m) => m.name.toLowerCase()));
      const merged = [
        ...localMatches,
        ...apiMatches.filter((m) => !seenNames.has(m.name.toLowerCase())),
      ];
      setResults(merged.slice(0, 6));
    } catch (err) {
      if (localMatches.length > 0) {
        setResults(localMatches);
      } else {
        setError(err instanceof Error ? err.message : 'Unable to search places right now.');
        setResults([]);
      }
    } finally {
      setSearching(false);
    }
  };

  const clearSearch = () => {
    setQuery('');
    setResults([]);
    setError(null);
    setHasSearched(false);
  };

  return (
    <section
      aria-label="Search any destination or place"
      className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
    >
      <form onSubmit={handleSearch} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <label htmlFor="global-destination-search" className="sr-only">
          Search any city, region, or place to plan a trip
        </label>
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="global-destination-search"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search any city or place to plan (e.g., Manali, Jaipur, Paris, Bali)..."
            className="w-full pl-10 pr-9 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-teal-700"
          />
          {query && (
            <button
              type="button"
              onClick={clearSearch}
              aria-label="Clear destination search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <button
          type="submit"
          disabled={searching || !query.trim()}
          className="px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          {searching ? 'Searching Places...' : 'Search Place'}
        </button>
      </form>

      {error && (
        <div role="alert" className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {error}
        </div>
      )}

      {hasSearched && !searching && results.length === 0 && !error && (
        <div className="text-xs text-slate-500 px-1">
          No matching places found for &ldquo;{query}&rdquo;. Try a broader city or region name.
        </div>
      )}

      {results.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
          {results.map((place) => {
            const isActive = place.id === activeDestination.id;
            return (
              <button
                key={place.id}
                type="button"
                onClick={() => {
                  onSelectDestination(place);
                  setResults([]);
                  setHasSearched(false);
                }}
                className={`text-left p-3 rounded-lg border transition-colors flex items-start gap-2.5 ${
                  isActive
                    ? 'border-teal-700 bg-teal-50/70'
                    : 'border-slate-200 bg-slate-50/60 hover:bg-white hover:border-slate-300'
                }`}
              >
                <MapPin className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-slate-900 truncate">
                    {place.name}
                    {place.country && place.country !== place.name ? `, ${place.country}` : ''}
                  </div>
                  <div className="text-xs text-slate-500 truncate mt-0.5">{place.tagline}</div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
