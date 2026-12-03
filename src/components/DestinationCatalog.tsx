import { useState } from 'react';
import { Compass } from 'lucide-react';
import { calculateBudgetBreakdown } from '../lib/budget';
import { formatCurrency, formatDualCurrency } from '../lib/currency';
import type { RecommendationResult, TravelPreferences } from '../types/travel';

interface DestinationCatalogProps {
  recommendations: RecommendationResult[];
  selectedId: string;
  preferences: TravelPreferences;
  onSelectDestination: (destinationId: string) => void;
  onOpenItinerary: (destinationId: string) => void;
}

function DestinationVisual({
  name,
  country,
  lat,
  lng,
  imagePath,
  editorialTone,
}: {
  name: string;
  country: string;
  lat: number;
  lng: number;
  imagePath?: string;
  editorialTone: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imagePath && !imgFailed) {
    return (
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-t-xl bg-slate-100">
        <img
          src={imagePath}
          alt={`${name}, ${country}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative aspect-[4/3] w-full overflow-hidden rounded-t-xl bg-gradient-to-br ${editorialTone} p-5 flex flex-col justify-between text-white`}
    >
      <div className="flex items-center justify-between text-xs text-white/80 font-mono tabular-nums">
        <span>
          {lat.toFixed(2)}°, {lng.toFixed(2)}°
        </span>
        <Compass className="w-4 h-4 text-white/75" aria-hidden="true" />
      </div>
      <div>
        <div className="text-xl font-bold tracking-tight">{name}</div>
        <div className="text-xs text-white/80">{country}</div>
      </div>
    </div>
  );
}

export function DestinationCatalog({
  recommendations,
  selectedId,
  preferences,
  onSelectDestination,
  onOpenItinerary,
}: DestinationCatalogProps) {
  const [filterRegion, setFilterRegion] = useState<string>('All');
  const regions = [
    'All',
    'South Asia',
    'East Asia',
    'Southern Europe',
    'Northern Europe',
    'North America',
    'Southeast Asia',
    'North Africa',
  ];

  const filtered =
    filterRegion === 'All'
      ? recommendations
      : recommendations.filter((r) => r.destination.region === filterRegion);

  return (
    <section aria-label="Recommended destinations" className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Personalized Destination Matches
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Ranked via cosine similarity on your 7-axis style vector <span aria-hidden="true">·</span>{' '}
            {recommendations.length} curated cities
          </p>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {regions.map((region) => {
            const active = filterRegion === region;
            return (
              <button
                key={region}
                type="button"
                onClick={() => setFilterRegion(region)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                }`}
              >
                {region}
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <p className="text-sm text-slate-600">No destinations in this region match the filter.</p>
          <button
            type="button"
            onClick={() => setFilterRegion('All')}
            className="mt-3 px-4 py-2 text-xs font-medium text-teal-800 bg-teal-50 rounded-lg hover:bg-teal-100"
          >
            Show All Regions
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((item, idx) => {
            const { destination, matchPercentage, cosineSimilarity, topMatchedTraits } = item;
            const budget = calculateBudgetBreakdown(destination, preferences);
            const dual = formatDualCurrency(budget.totalUsd, preferences.currency);
            const isSelected = destination.id === selectedId;

            return (
              <article
                key={destination.id}
                className={`bg-white rounded-xl border transition-colors flex flex-col ${
                  isSelected
                    ? 'border-teal-700 ring-1 ring-teal-700'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <DestinationVisual
                  name={destination.name}
                  country={destination.country}
                  lat={destination.lat}
                  lng={destination.lng}
                  imagePath={destination.imagePath}
                  editorialTone={destination.editorialTone}
                />

                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-base font-semibold text-slate-900 truncate">
                        {idx + 1}. {destination.name}
                      </h3>
                      <span className="text-sm font-mono tabular-nums font-semibold text-teal-800 shrink-0">
                        {matchPercentage}% match
                      </span>
                    </div>

                    <div className="mt-1 text-xs text-slate-500">
                      {destination.country} <span aria-hidden="true">·</span> {destination.bestMonths}{' '}
                      <span aria-hidden="true">·</span> cos {(cosineSimilarity * 100).toFixed(1)}%
                    </div>

                    <p className="mt-2.5 text-sm text-slate-600 leading-relaxed line-clamp-2">
                      {destination.tagline}
                    </p>

                    <div className="mt-3 text-xs text-slate-500 truncate">
                      {topMatchedTraits.join(' · ')}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-mono tabular-nums font-semibold text-slate-900">
                        {dual.primary}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-slate-400">
                        {dual.secondary}
                      </div>
                      <div
                        className={`text-xs mt-0.5 ${
                          budget.withinBudget ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {budget.withinBudget
                          ? 'Within ceiling'
                          : `+${formatCurrency(budget.deltaFromLimitUsd, preferences.currency)} over`}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onSelectDestination(destination.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                          isSelected
                            ? 'bg-teal-50 text-teal-900'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {isSelected ? 'Selected' : 'Inspect'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenItinerary(destination.id)}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
                      >
                        Plan Trip
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
