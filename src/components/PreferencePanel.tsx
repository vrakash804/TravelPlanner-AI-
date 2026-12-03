import { BUDGET_CEILING_PRESETS, BUDGET_OPTION_LIST, BUDGET_OPTION_PROFILES } from '../lib/budget';
import { convertCurrencyToUsd, convertUsdToCurrency } from '../lib/currency';
import { TRIP_TYPE_LIST, TRIP_TYPE_PROFILES } from '../lib/tripTypes';
import type {
  ClimatePreference,
  CurrencyCode,
  TravelPace,
  TravelPreferences,
  TripType,
} from '../types/travel';

interface PreferencePanelProps {
  preferences: TravelPreferences;
  onChange: (next: TravelPreferences) => void;
  onRunRecommendation: () => void;
  isRanking: boolean;
}

const STYLE_SLIDERS: {
  key: keyof Pick<
    TravelPreferences,
    | 'cultureWeight'
    | 'gastronomyWeight'
    | 'natureWeight'
    | 'architectureWeight'
    | 'nightlifeWeight'
    | 'relaxationWeight'
  >;
  label: string;
}[] = [
  { key: 'cultureWeight', label: 'Culture & Heritage' },
  { key: 'gastronomyWeight', label: 'Gastronomy & Markets' },
  { key: 'natureWeight', label: 'Nature & Outdoors' },
  { key: 'architectureWeight', label: 'Architecture & Design' },
  { key: 'nightlifeWeight', label: 'Nightlife & Urban Energy' },
  { key: 'relaxationWeight', label: 'Relaxation & Pace' },
];

export function PreferencePanel({
  preferences,
  onChange,
  onRunRecommendation,
  isRanking,
}: PreferencePanelProps) {
  const updateField = <K extends keyof TravelPreferences>(key: K, value: TravelPreferences[K]) => {
    onChange({
      ...preferences,
      [key]: value,
    });
  };

  const handleSelectTripType = (tripType: TripType) => {
    const profile = TRIP_TYPE_PROFILES[tripType];
    onChange({
      ...preferences,
      tripType,
      travelers: profile.defaultTravelers,
    });
  };

  const budgetCeilingDisplay = convertUsdToCurrency(preferences.budgetLimitUsd, preferences.currency);
  const selectedProfile = TRIP_TYPE_PROFILES[preferences.tripType];
  const selectedBudgetOption = BUDGET_OPTION_PROFILES[preferences.budgetTier];
  const ceilingPresets = BUDGET_CEILING_PRESETS[preferences.currency];

  return (
    <aside className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900">Trip Setup &amp; Budget</h2>
        <p className="mt-0.5 text-xs text-slate-500 leading-relaxed">
          Pick your trip type, budget option, currency, and style weights to tailor matches and plans.
        </p>
      </div>

      {/* Trip Type Selector */}
      <div className="space-y-1.5">
        <span className="block text-xs font-medium text-slate-700">Type of Trip</span>
        <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Type of trip">
          {TRIP_TYPE_LIST.map((option) => {
            const active = preferences.tripType === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelectTripType(option.id)}
                className={`py-1.5 px-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {option.shortLabel}
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-slate-500 leading-snug">{selectedProfile.description}</p>
      </div>

      {/* Budget Option Selector */}
      <div className="space-y-1.5">
        <span className="block text-xs font-medium text-slate-700">Budget Option</span>
        <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Budget option">
          {BUDGET_OPTION_LIST.map((option) => {
            const active = preferences.budgetTier === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                onClick={() => updateField('budgetTier', option.id)}
                className={`py-1.5 px-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {option.shortLabel}
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-slate-500 leading-snug">{selectedBudgetOption.description}</p>
      </div>

      {/* Currency Switcher */}
      <div className="space-y-1.5">
        <span className="block text-xs font-medium text-slate-700">Budget Currency</span>
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg" role="group" aria-label="Budget currency">
          {(
            [
              { code: 'INR', label: 'Rupees (₹ INR)' },
              { code: 'USD', label: 'Dollars ($ USD)' },
            ] as { code: CurrencyCode; label: string }[]
          ).map((c) => {
            const active = preferences.currency === c.code;
            return (
              <button
                key={c.code}
                type="button"
                aria-pressed={active}
                onClick={() => updateField('currency', c.code)}
                className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Budget Ceiling + Presets */}
      <div className="space-y-2 border-t border-slate-100 pt-3">
        <label htmlFor="pref-budget-limit" className="block text-xs font-medium text-slate-700">
          Total Budget Ceiling ({preferences.currency === 'INR' ? '₹ INR' : '$ USD'})
        </label>
        <input
          id="pref-budget-limit"
          type="number"
          min={preferences.currency === 'INR' ? 10000 : 150}
          max={preferences.currency === 'INR' ? 20000000 : 250000}
          step={preferences.currency === 'INR' ? 5000 : 50}
          value={budgetCeilingDisplay}
          onChange={(e) => {
            const rawVal = Math.max(150, Number(e.target.value) || 300);
            const usd = Math.max(150, Math.min(250000, convertCurrencyToUsd(rawVal, preferences.currency)));
            updateField('budgetLimitUsd', usd);
          }}
          className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
        />
        <div className="grid grid-cols-4 gap-1">
          {ceilingPresets.map((preset) => {
            const presetUsd = convertCurrencyToUsd(preset.amount, preferences.currency);
            const isClose = Math.abs(preferences.budgetLimitUsd - presetUsd) <= 25;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => updateField('budgetLimitUsd', presetUsd)}
                className={`py-1 text-[11px] font-mono font-medium rounded-md border transition-colors ${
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

      {/* Style Feature Sliders */}
      <div className="border-t border-slate-100 pt-3.5 space-y-2.5">
        {STYLE_SLIDERS.map((item) => {
          const val = preferences[item.key];
          return (
            <div key={item.key}>
              <div className="flex items-center justify-between text-xs mb-0.5">
                <label htmlFor={`pref-${item.key}`} className="font-medium text-slate-700">
                  {item.label}
                </label>
                <span className="font-mono tabular-nums text-slate-600">{val} / 5</span>
              </div>
              <input
                id={`pref-${item.key}`}
                type="range"
                min={1}
                max={5}
                step={1}
                value={val}
                onChange={(e) => updateField(item.key, Number(e.target.value))}
                className="w-full accent-teal-700 cursor-pointer h-1.5 bg-slate-200 rounded-lg"
              />
            </div>
          );
        })}
      </div>

      <div className="border-t border-slate-100 pt-3.5 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="pref-duration" className="block text-xs font-medium text-slate-700 mb-1">
              Duration (days)
            </label>
            <input
              id="pref-duration"
              type="number"
              min={1}
              max={14}
              value={preferences.durationDays}
              onChange={(e) =>
                updateField('durationDays', Math.max(1, Math.min(14, Number(e.target.value) || 1)))
              }
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>
          <div>
            <label htmlFor="pref-travelers" className="block text-xs font-medium text-slate-700 mb-1">
              Travelers
            </label>
            <input
              id="pref-travelers"
              type="number"
              min={1}
              max={20}
              value={preferences.travelers}
              onChange={(e) =>
                updateField('travelers', Math.max(1, Math.min(20, Number(e.target.value) || 1)))
              }
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>
        </div>

        <div>
          <label htmlFor="pref-climate" className="block text-xs font-medium text-slate-700 mb-1">
            Climate
          </label>
          <select
            id="pref-climate"
            value={preferences.climate}
            onChange={(e) => updateField('climate', e.target.value as ClimatePreference)}
            className="w-full px-2.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
          >
            <option value="any">Any Climate</option>
            <option value="temperate">Temperate</option>
            <option value="warm">Warm</option>
            <option value="cool">Cool / Alpine</option>
          </select>
        </div>

        <div>
          <span className="block text-xs font-medium text-slate-700 mb-1.5">Daily Pace</span>
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
            {(['relaxed', 'moderate', 'packed'] as TravelPace[]).map((pace) => {
              const active = preferences.pace === pace;
              return (
                <button
                  key={pace}
                  type="button"
                  onClick={() => updateField('pace', pace)}
                  className={`py-1.5 text-xs font-medium rounded-md capitalize transition-colors ${
                    active
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {pace}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onRunRecommendation}
        disabled={isRanking}
        className="w-full py-2.5 px-4 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
      >
        {isRanking ? 'Scoring Destinations...' : 'Find Best Matches'}
      </button>
    </aside>
  );
}
