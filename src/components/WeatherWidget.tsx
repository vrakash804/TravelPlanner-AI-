import { CloudRain, Droplets, Sun, Wind } from 'lucide-react';
import type { WeatherReport } from '../types/travel';

interface WeatherWidgetProps {
  destinationName: string;
  weather: WeatherReport | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

export function WeatherWidget({
  destinationName,
  weather,
  loading,
  error,
  onRetry,
}: WeatherWidgetProps) {
  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-4" aria-busy="true">
        <div className="h-4 w-40 bg-slate-100 rounded animate-pulse" />
        <div className="mt-3 grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[0, 1, 2, 3, 4].map((idx) => (
            <div key={idx} className="h-14 bg-slate-100 rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-4">
        <div className="text-sm text-slate-600">
          Live weather for {destinationName} could not be retrieved ({error}).
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          Retry Weather
        </button>
      </div>
    );
  }

  if (!weather) return null;

  return (
    <section
      aria-label={`Weather forecast for ${destinationName}`}
      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-4">
          {weather.iconUri ? (
            <img
              src={weather.iconUri}
              alt={weather.conditionText}
              referrerPolicy="no-referrer"
              className="w-10 h-10 object-contain shrink-0"
            />
          ) : (
            <Sun className="w-8 h-8 text-amber-500 shrink-0" aria-hidden="true" />
          )}
          <div>
            <div className="flex items-baseline gap-2.5">
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                {weather.temperatureC}°C
              </span>
              <span className="text-sm font-medium text-slate-700">{weather.conditionText}</span>
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              {weather.locationName} <span aria-hidden="true">·</span> Feels like{' '}
              <span className="font-mono tabular-nums">{weather.feelsLikeC}°C</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600">
          <div className="flex items-center gap-1.5">
            <Droplets className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            <span>Humidity</span>
            <span className="font-mono tabular-nums font-medium text-slate-900">
              {weather.humidityPct}%
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Wind className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            <span>Wind</span>
            <span className="font-mono tabular-nums font-medium text-slate-900">
              {weather.windKmh} km/h
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <CloudRain className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            <span>Precip</span>
            <span className="font-mono tabular-nums font-medium text-slate-900">
              {weather.precipitationPct}%
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Sun className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            <span>UV Index</span>
            <span className="font-mono tabular-nums font-medium text-slate-900">
              {weather.uvIndex}
            </span>
          </div>
        </div>
      </div>

      {weather.forecast.length > 0 && (
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-3">
          {weather.forecast.map((day) => (
            <div
              key={day.dateLabel}
              className="flex items-center justify-between sm:flex-col sm:items-start gap-1.5 py-2 px-3 bg-slate-50 rounded-lg"
            >
              <span className="text-xs font-medium text-slate-600">{day.dateLabel}</span>
              <div className="flex items-center gap-2">
                {day.iconUri && (
                  <img
                    src={day.iconUri}
                    alt={day.conditionText}
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 object-contain"
                  />
                )}
                <span className="text-sm font-mono tabular-nums font-semibold text-slate-900">
                  {day.maxTempC}°
                </span>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  / {day.minTempC}°
                </span>
              </div>
              <span className="hidden sm:block text-xs text-slate-500 truncate max-w-full">
                {day.conditionText}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
