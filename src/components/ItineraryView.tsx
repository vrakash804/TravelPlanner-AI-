import { useState } from 'react';
import { CalendarDays, MapPin, Save, Sparkles } from 'lucide-react';
import {
  BUDGET_CEILING_PRESETS,
  BUDGET_OPTION_LIST,
  BUDGET_OPTION_PROFILES,
  calculateBudgetBreakdown,
} from '../lib/budget';
import { convertCurrencyToUsd, formatCurrency, formatDualCurrency } from '../lib/currency';
import { TRIP_TYPE_LIST, TRIP_TYPE_PROFILES } from '../lib/tripTypes';
import type {
  BudgetTier,
  CurrencyCode,
  Destination,
  GeneratedItinerary,
  TravelPreferences,
  TripType,
} from '../types/travel';

interface ItineraryViewProps {
  destination: Destination;
  preferences: TravelPreferences;
  itinerary: GeneratedItinerary | null;
  generating: boolean;
  error: string | null;
  savingTrip: boolean;
  saveFeedback: string | null;
  onUpdatePreferences: (next: TravelPreferences) => void;
  onGenerate: (overridePrefs?: TravelPreferences) => void;
  onFocusActivityOnMap: (lat: number, lng: number, title: string) => void;
  onSaveTrip: (notes: string) => Promise<void>;
}

export function ItineraryView({
  destination,
  preferences,
  itinerary,
  generating,
  error,
  savingTrip,
  saveFeedback,
  onUpdatePreferences,
  onGenerate,
  onFocusActivityOnMap,
  onSaveTrip,
}: ItineraryViewProps) {
  const [selectedDay, setSelectedDay] = useState<number>(0); // 0 = All Days
  const [tripNotes, setTripNotes] = useState('');

  const days = itinerary?.days || [];
  const visibleDays = selectedDay === 0 ? days : days.filter((d) => d.day === selectedDay);
  const tripProfile = TRIP_TYPE_PROFILES[preferences.tripType];
  const budgetOption = BUDGET_OPTION_PROFILES[preferences.budgetTier] || BUDGET_OPTION_PROFILES.balanced;
  const breakdown = calculateBudgetBreakdown(destination, preferences);
  const fullTripDual = formatDualCurrency(breakdown.totalUsd, preferences.currency);
  const ceilingPresets = BUDGET_CEILING_PRESETS[preferences.currency];

  const itineraryActivitiesUsd = days.reduce((sum, d) => sum + d.estimatedDayCostUsd, 0);
  const itineraryActivitiesDual = formatDualCurrency(itineraryActivitiesUsd, preferences.currency);

  const budgetOptionChangedSinceGenerate =
    Boolean(itinerary?.budgetTier) && itinerary?.budgetTier !== preferences.budgetTier;

  return (
    <section aria-label="AI Itinerary Builder" className="space-y-5">
      {/* Header Control Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {destination.name}, {destination.country} — {preferences.durationDays}-Day {tripProfile.label}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {preferences.travelers} {preferences.travelers === 1 ? 'traveler' : 'travelers'}{' '}
              <span aria-hidden="true">·</span> {budgetOption.label}{' '}
              <span aria-hidden="true">·</span> {preferences.pace} pace{' '}
              <span aria-hidden="true">·</span> Est. Trip {fullTripDual.primary} ({fullTripDual.secondary}){' '}
              <span aria-hidden="true">·</span> Ceiling {formatCurrency(preferences.budgetLimitUsd, preferences.currency)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onGenerate(preferences)}
              disabled={generating}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              {generating
                ? 'Generating Itinerary...'
                : itinerary
                  ? `Regenerate (${budgetOption.shortLabel})`
                  : 'Generate AI Itinerary'}
            </button>

            <button
              type="button"
              onClick={() => onSaveTrip(tripNotes)}
              disabled={savingTrip}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              {savingTrip ? 'Saving...' : 'Save Trip'}
            </button>
          </div>
        </div>

        {/* Inline Trip Type, Budget Option, Ceiling Presets & Currency Controls */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <label htmlFor="itin-trip-type" className="text-xs font-medium text-slate-600">
                Trip Type:
              </label>
              <select
                id="itin-trip-type"
                value={preferences.tripType}
                onChange={(e) => {
                  const nextType = e.target.value as TripType;
                  onUpdatePreferences({
                    ...preferences,
                    tripType: nextType,
                    travelers: TRIP_TYPE_PROFILES[nextType].defaultTravelers,
                  });
                }}
                className="px-2.5 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                {TRIP_TYPE_LIST.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <label htmlFor="itin-budget-option" className="text-xs font-medium text-slate-600">
                Budget Option:
              </label>
              <select
                id="itin-budget-option"
                value={preferences.budgetTier}
                onChange={(e) =>
                  onUpdatePreferences({
                    ...preferences,
                    budgetTier: e.target.value as BudgetTier,
                  })
                }
                className="px-2.5 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                {BUDGET_OPTION_LIST.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1">
              <span className="text-xs text-slate-500">Ceiling:</span>
              {ceilingPresets.map((preset) => {
                const presetUsd = convertCurrencyToUsd(preset.amount, preferences.currency);
                const isClose = Math.abs(preferences.budgetLimitUsd - presetUsd) <= 25;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => onUpdatePreferences({ ...preferences, budgetLimitUsd: presetUsd })}
                    className={`px-2 py-1 text-[11px] font-mono font-medium rounded-md border transition-colors ${
                      isClose
                        ? 'bg-teal-50 text-teal-900 border-teal-700'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="itin-currency" className="text-xs font-medium text-slate-600">
              Currency:
            </label>
            <select
              id="itin-currency"
              value={preferences.currency}
              onChange={(e) =>
                onUpdatePreferences({ ...preferences, currency: e.target.value as CurrencyCode })
              }
              className="px-2.5 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              <option value="INR">Rupees (₹ INR)</option>
              <option value="USD">Dollars ($ USD)</option>
            </select>
          </div>
        </div>
      </div>

      {saveFeedback && (
        <div className="bg-teal-50 border border-teal-200 text-teal-900 px-4 py-3 rounded-xl text-sm">
          {saveFeedback}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 text-red-900 px-4 py-3 rounded-xl text-sm"
        >
          {error}
        </div>
      )}

      {/* Optional Trip Notes Input */}
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <label htmlFor="trip-notes-input" className="block text-xs font-medium text-slate-700 mb-1.5">
          Trip Notes (saved with your trip)
        </label>
        <input
          id="trip-notes-input"
          type="text"
          maxLength={1000}
          value={tripNotes}
          onChange={(e) => setTripNotes(e.target.value)}
          placeholder="Add flight preferences, dietary notes, permission slips, or booking reminders..."
          className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-teal-700"
        />
      </div>

      {generating ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4" aria-busy="true">
          <div className="h-5 w-64 bg-slate-100 rounded animate-pulse" />
          <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-32 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        </div>
      ) : !itinerary ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <CalendarDays className="w-8 h-8 text-slate-400 mx-auto mb-3" aria-hidden="true" />
          <h3 className="text-base font-semibold text-slate-900">
            Ready to build your {preferences.durationDays}-day {budgetOption.label.toLowerCase()} {tripProfile.label.toLowerCase()}
          </h3>
          <p className="mt-1.5 text-sm text-slate-600 max-w-lg mx-auto">
            Click Generate AI Itinerary to build a day-by-day plan for {destination.name} tailored to{' '}
            <span className="font-medium text-slate-800">{budgetOption.label}</span> ({budgetOption.description.toLowerCase()}) within your{' '}
            {formatCurrency(preferences.budgetLimitUsd, preferences.currency)} ceiling.
          </p>
          <button
            type="button"
            onClick={() => onGenerate(preferences)}
            className="mt-5 px-5 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
          >
            Generate AI Itinerary
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Budget Alignment Banner */}
          <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
              <div>
                <span className="text-slate-500">Plan Budget Option: </span>
                <span className="font-semibold text-slate-900">
                  {BUDGET_OPTION_PROFILES[itinerary.budgetTier || preferences.budgetTier].label}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Planned Stops &amp; Dining: </span>
                <span className="font-mono font-semibold text-slate-900">
                  {itineraryActivitiesDual.primary}
                </span>{' '}
                <span className="font-mono text-slate-500">({itineraryActivitiesDual.secondary})</span>
              </div>
              <div>
                <span className="text-slate-500">Est. Full Trip (Stay + Travel + Stops): </span>
                <span className="font-mono font-semibold text-teal-800">{fullTripDual.primary}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {budgetOptionChangedSinceGenerate && (
                <button
                  type="button"
                  onClick={() => onGenerate(preferences)}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
                >
                  Re-plan for {budgetOption.shortLabel}
                </button>
              )}
              {!breakdown.withinBudget && preferences.budgetTier !== 'backpacker' && (
                <button
                  type="button"
                  onClick={() => {
                    const saverPrefs: TravelPreferences = {
                      ...preferences,
                      budgetTier: 'backpacker',
                    };
                    onUpdatePreferences(saverPrefs);
                    onGenerate(saverPrefs);
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  Switch to Budget Saver &amp; Re-plan
                </button>
              )}
            </div>
          </div>

          {/* Overview & Practical Guidance */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <h3 className="text-sm font-semibold text-slate-900">Route Overview</h3>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{itinerary.overview}</p>
              <div className="mt-3 text-xs text-slate-500">
                Transit guidance: <span className="text-slate-700">{itinerary.localTransitTip}</span>
              </div>
            </div>
            <div className="border-t lg:border-t-0 lg:border-l border-slate-100 pt-4 lg:pt-0 lg:pl-5">
              <h3 className="text-sm font-semibold text-slate-900">Packing Checklist</h3>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
                {itinerary.packingTips.map((tip, idx) => (
                  <li key={idx}>
                    {idx + 1}. {tip}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Day Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedDay(0)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                selectedDay === 0
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
              }`}
            >
              All {days.length} Days
            </button>
            {days.map((d) => (
              <button
                key={d.day}
                type="button"
                onClick={() => setSelectedDay(d.day)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                  selectedDay === d.day
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                }`}
              >
                Day {d.day}
              </button>
            ))}
          </div>

          {/* Day Cards */}
          <div className="space-y-4">
            {visibleDays.map((day) => {
              const dayDual = formatDualCurrency(day.estimatedDayCostUsd, preferences.currency);
              return (
                <div
                  key={day.day}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden"
                >
                  <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-4">
                    <h4 className="text-sm font-semibold text-slate-900">
                      Day {day.day} <span aria-hidden="true">·</span> {day.theme}
                    </h4>
                    <span className="text-xs font-mono tabular-nums font-medium text-slate-700">
                      Est. {dayDual.primary} <span className="text-slate-400">({dayDual.secondary})</span>
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {day.activities.map((act, idx) => {
                      const actDual = formatDualCurrency(act.estimatedCostUsd, preferences.currency);
                      return (
                        <div
                          key={`${day.day}-${idx}`}
                          className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                        >
                          <div className="space-y-1 flex-1">
                            <div className="text-xs text-slate-500">
                              <span className="font-medium text-teal-800">{act.timeSlot}</span>{' '}
                              <span aria-hidden="true">·</span>{' '}
                              <span className="capitalize">{act.category}</span>{' '}
                              <span aria-hidden="true">·</span>{' '}
                              <span className="font-mono tabular-nums">{act.durationHours}h</span>{' '}
                              <span aria-hidden="true">·</span>{' '}
                              <span className="font-mono tabular-nums">
                                {act.estimatedCostUsd === 0
                                  ? 'Free ($0 / ₹0)'
                                  : `${actDual.primary} (${actDual.secondary})`}
                              </span>
                            </div>
                            <div className="text-sm font-semibold text-slate-900">{act.title}</div>
                            <p className="text-sm text-slate-600 leading-relaxed">{act.description}</p>
                            <div className="text-xs text-slate-400">{act.address}</div>
                          </div>

                          <button
                            type="button"
                            onClick={() => onFocusActivityOnMap(act.lat, act.lng, act.title)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start"
                          >
                            <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                            Focus on Map
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
