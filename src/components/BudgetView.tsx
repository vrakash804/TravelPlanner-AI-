import { Save, Sparkles } from 'lucide-react';
import {
  BUDGET_CEILING_PRESETS,
  BUDGET_OPTION_LIST,
  BUDGET_OPTION_PROFILES,
  calculateBudgetBreakdown,
} from '../lib/budget';
import {
  convertCurrencyToUsd,
  convertUsdToCurrency,
  formatCurrency,
  formatDualCurrency,
  USD_TO_INR_RATE,
} from '../lib/currency';
import { TRIP_TYPE_LIST, TRIP_TYPE_PROFILES } from '../lib/tripTypes';
import type { CurrencyCode, Destination, TravelPreferences, TripType } from '../types/travel';

interface BudgetViewProps {
  destination: Destination;
  preferences: TravelPreferences;
  savingTrip?: boolean;
  saveFeedback?: string | null;
  onUpdatePreferences: (next: TravelPreferences) => void;
  onMakeBudgetPlan: (nextPrefs?: TravelPreferences) => void;
  onSaveTrip?: (notes: string) => Promise<void>;
}

export function BudgetView({
  destination,
  preferences,
  savingTrip = false,
  saveFeedback = null,
  onUpdatePreferences,
  onMakeBudgetPlan,
  onSaveTrip,
}: BudgetViewProps) {
  const breakdown = calculateBudgetBreakdown(destination, preferences);
  const tripProfile = TRIP_TYPE_PROFILES[preferences.tripType];
  const budgetOption = BUDGET_OPTION_PROFILES[preferences.budgetTier] || BUDGET_OPTION_PROFILES.balanced;
  const roomsNeeded = Math.ceil(preferences.travelers / tripProfile.roomOccupancy);

  const totalDual = formatDualCurrency(breakdown.totalUsd, preferences.currency);
  const perPersonDual = formatDualCurrency(breakdown.perPersonUsd, preferences.currency);
  const ceilingDisplay = convertUsdToCurrency(preferences.budgetLimitUsd, preferences.currency);
  const ceilingPresets = BUDGET_CEILING_PRESETS[preferences.currency];

  const lineItems = [
    {
      label: 'Intercity Transit / Flights',
      amountUsd: breakdown.flightsUsd,
      note: `${preferences.travelers} traveler(s) · ${budgetOption.shortLabel} fare`,
    },
    {
      label: 'Accommodation',
      amountUsd: breakdown.accommodationUsd,
      note: `${Math.max(1, preferences.durationDays - 1)} night(s) · ${roomsNeeded} room(s) (${tripProfile.shortLabel})`,
    },
    { label: 'Dining & Markets', amountUsd: breakdown.diningUsd, note: `${preferences.durationDays} days` },
    {
      label: 'Attractions & Passes',
      amountUsd: breakdown.activitiesUsd,
      note: `${budgetOption.shortLabel} · ${tripProfile.shortLabel} rate`,
    },
    { label: 'Local Transit', amountUsd: breakdown.localTransportUsd, note: 'Metro, local bus & shared rides' },
    { label: 'Contingency Reserve (5%)', amountUsd: breakdown.contingencyUsd, note: 'Buffer for incidentals' },
  ];

  return (
    <section aria-label="Automated Travel Budget Estimator" className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Budget Estimate — {destination.name}, {destination.country}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {tripProfile.label} <span aria-hidden="true">·</span> {budgetOption.label}{' '}
            <span aria-hidden="true">·</span> Cost index{' '}
            <span className="font-mono tabular-nums">{destination.costIndex.toFixed(2)}x</span>{' '}
            <span aria-hidden="true">·</span> 1 USD = ₹{USD_TO_INR_RATE} INR
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <div>
            <div className="text-xs text-slate-500">Estimated Total</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {totalDual.primary}
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-500">{totalDual.secondary}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Per Person</div>
            <div className="text-lg font-semibold font-mono tabular-nums text-slate-800">
              {perPersonDual.primary}
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-500">{perPersonDual.secondary}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Budget Status</div>
            <div
              className={`text-sm font-semibold ${
                breakdown.withinBudget ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {breakdown.withinBudget
                ? `Under by ${formatCurrency(Math.abs(breakdown.deltaFromLimitUsd), preferences.currency)}`
                : `Over by ${formatCurrency(breakdown.deltaFromLimitUsd, preferences.currency)}`}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onMakeBudgetPlan(preferences)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              Make Plan for This Budget
            </button>
            {onSaveTrip && (
              <button
                type="button"
                disabled={savingTrip}
                onClick={() => void onSaveTrip('')}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                {savingTrip ? 'Saving...' : 'Save Trip'}
              </button>
            )}
          </div>
        </div>
      </div>

      {saveFeedback && (
        <div className="bg-teal-50 border border-teal-200 text-teal-900 px-4 py-3 rounded-xl text-sm">
          {saveFeedback}
        </div>
      )}

      {/* Budget Options Comparison Cards */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Select a Budget Option (updates costing &amp; AI plan)
          </h3>
          <span className="text-xs text-slate-500">
            Click any option to recalculate instantly
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5" role="group" aria-label="Budget option cards">
          {BUDGET_OPTION_LIST.map((opt) => {
            const optBreakdown = calculateBudgetBreakdown(destination, {
              ...preferences,
              budgetTier: opt.id,
            });
            const optDual = formatDualCurrency(optBreakdown.totalUsd, preferences.currency);
            const perPerson = formatCurrency(optBreakdown.perPersonUsd, preferences.currency);
            const isSelected = preferences.budgetTier === opt.id;

            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() =>
                  onUpdatePreferences({
                    ...preferences,
                    budgetTier: opt.id,
                  })
                }
                className={`text-left rounded-xl border p-4 transition-colors flex flex-col justify-between gap-3 ${
                  isSelected
                    ? 'bg-teal-50/70 border-teal-700 ring-1 ring-teal-700'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">{opt.label}</span>
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${
                        optBreakdown.withinBudget
                          ? 'bg-emerald-50 text-emerald-800'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {optBreakdown.withinBudget ? 'Fits ceiling' : 'Over ceiling'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 leading-snug">{opt.description}</p>
                </div>

                <div className="pt-2 border-t border-slate-100">
                  <div className="text-base font-bold font-mono tabular-nums text-slate-900">
                    {optDual.primary}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-500">
                    {optDual.secondary} · {perPerson}/person
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Budget Tuning Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label htmlFor="budget-trip-type-select" className="block text-xs font-medium text-slate-700 mb-1">
              Trip Type
            </label>
            <select
              id="budget-trip-type-select"
              value={preferences.tripType}
              onChange={(e) => {
                const nextType = e.target.value as TripType;
                onUpdatePreferences({
                  ...preferences,
                  tripType: nextType,
                  travelers: TRIP_TYPE_PROFILES[nextType].defaultTravelers,
                });
              }}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              {TRIP_TYPE_LIST.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="budget-currency-select" className="block text-xs font-medium text-slate-700 mb-1">
              Display Currency
            </label>
            <select
              id="budget-currency-select"
              value={preferences.currency}
              onChange={(e) =>
                onUpdatePreferences({ ...preferences, currency: e.target.value as CurrencyCode })
              }
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              <option value="INR">Rupees (₹ INR)</option>
              <option value="USD">Dollars ($ USD)</option>
            </select>
          </div>

          <div>
            <label htmlFor="budget-days-input" className="block text-xs font-medium text-slate-700 mb-1">
              Trip Days
            </label>
            <input
              id="budget-days-input"
              type="number"
              min={1}
              max={14}
              value={preferences.durationDays}
              onChange={(e) =>
                onUpdatePreferences({
                  ...preferences,
                  durationDays: Math.max(1, Math.min(14, Number(e.target.value) || 1)),
                })
              }
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>

          <div>
            <label htmlFor="budget-travelers-input" className="block text-xs font-medium text-slate-700 mb-1">
              Travelers
            </label>
            <input
              id="budget-travelers-input"
              type="number"
              min={1}
              max={20}
              value={preferences.travelers}
              onChange={(e) =>
                onUpdatePreferences({
                  ...preferences,
                  travelers: Math.max(1, Math.min(20, Number(e.target.value) || 1)),
                })
              }
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>

          <div>
            <label htmlFor="budget-ceiling-input" className="block text-xs font-medium text-slate-700 mb-1">
              Target Ceiling ({preferences.currency === 'INR' ? '₹' : '$'})
            </label>
            <input
              id="budget-ceiling-input"
              type="number"
              min={preferences.currency === 'INR' ? 10000 : 150}
              max={preferences.currency === 'INR' ? 20000000 : 250000}
              step={preferences.currency === 'INR' ? 5000 : 50}
              value={ceilingDisplay}
              onChange={(e) => {
                const rawVal = Math.max(150, Number(e.target.value) || 300);
                const usd = Math.max(
                  150,
                  Math.min(250000, convertCurrencyToUsd(rawVal, preferences.currency))
                );
                onUpdatePreferences({
                  ...preferences,
                  budgetLimitUsd: usd,
                });
              }}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-500 mr-1">Quick Budget Ceiling:</span>
            {ceilingPresets.map((preset) => {
              const presetUsd = convertCurrencyToUsd(preset.amount, preferences.currency);
              const isClose = Math.abs(preferences.budgetLimitUsd - presetUsd) <= 25;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onUpdatePreferences({ ...preferences, budgetLimitUsd: presetUsd })}
                  className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md border transition-colors ${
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

          <button
            type="button"
            onClick={() => onMakeBudgetPlan(preferences)}
            className="text-xs font-medium text-teal-800 hover:text-teal-950 hover:underline whitespace-nowrap"
          >
            Generate AI itinerary for {budgetOption.shortLabel} ({formatCurrency(preferences.budgetLimitUsd, preferences.currency)}) →
          </button>
        </div>
      </div>

      {/* Itemized Table showing both Rupees and Dollars */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
          <h3 className="text-sm font-semibold text-slate-900">Itemized Cost Breakdown (INR &amp; USD)</h3>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {breakdown.utilizationPct}% of {formatCurrency(preferences.budgetLimitUsd, preferences.currency)} ceiling
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 bg-slate-50">
                <th className="py-2.5 px-5 font-medium">Category</th>
                <th className="py-2.5 px-5 font-medium">Assumptions</th>
                <th className="py-2.5 px-5 font-medium text-right">Share</th>
                <th className="py-2.5 px-5 font-medium text-right">Rupees (₹ INR)</th>
                <th className="py-2.5 px-5 font-medium text-right">Dollars ($ USD)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {lineItems.map((item) => {
                const pct = Math.round((item.amountUsd / Math.max(1, breakdown.totalUsd)) * 100);
                return (
                  <tr key={item.label} className="hover:bg-slate-50/70">
                    <td className="py-3 px-5 font-medium text-slate-900">{item.label}</td>
                    <td className="py-3 px-5 text-xs text-slate-500">{item.note}</td>
                    <td className="py-3 px-5 text-right font-mono tabular-nums text-xs text-slate-600">
                      {pct}%
                    </td>
                    <td className="py-3 px-5 text-right font-mono tabular-nums font-medium text-slate-900">
                      {formatCurrency(item.amountUsd, 'INR')}
                    </td>
                    <td className="py-3 px-5 text-right font-mono tabular-nums font-medium text-slate-700">
                      {formatCurrency(item.amountUsd, 'USD')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-200 bg-slate-50 font-semibold">
                <td className="py-3 px-5 text-slate-900">Total Estimated Trip Budget</td>
                <td className="py-3 px-5 text-xs font-normal text-slate-500">
                  Daily avg {formatCurrency(breakdown.perDayUsd, preferences.currency)} / day
                </td>
                <td className="py-3 px-5 text-right font-mono tabular-nums text-xs text-slate-600">
                  100%
                </td>
                <td className="py-3 px-5 text-right font-mono tabular-nums text-slate-900">
                  {formatCurrency(breakdown.totalUsd, 'INR')}
                </td>
                <td className="py-3 px-5 text-right font-mono tabular-nums text-slate-700">
                  {formatCurrency(breakdown.totalUsd, 'USD')}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </section>
  );
}
