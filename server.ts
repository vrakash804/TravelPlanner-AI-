import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { DESTINATIONS } from './src/data/destinations.ts';
import { rankDestinations } from './src/lib/recommender.ts';
import { BUDGET_OPTION_PROFILES, calculateBudgetBreakdown } from './src/lib/budget.ts';
import { TRIP_TYPE_PROFILES } from './src/lib/tripTypes.ts';
import type {
  AttractionPin,
  BudgetTier,
  CurrencyCode,
  Destination,
  GeneratedItinerary,
  TravelPreferences,
  TripType,
  WeatherForecastDay,
  WeatherReport,
} from './src/types/travel.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GMP_ATTRIBUTION_HEADER = 'gmp_mcp_codeassist_v1_aistudio';

function getGenAIClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getMapsApiKey(): string {
  return process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '';
}

function validatePreferences(raw: unknown): TravelPreferences | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Record<string, unknown>;
  const clampWeight = (val: unknown, fallback = 3) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(1, Math.min(5, Math.round(n)));
  };
  const climate =
    p.climate === 'temperate' || p.climate === 'warm' || p.climate === 'cool' || p.climate === 'any'
      ? p.climate
      : 'any';
  const pace =
    p.pace === 'relaxed' || p.pace === 'moderate' || p.pace === 'packed' ? p.pace : 'moderate';
  const budgetTier: BudgetTier =
    p.budgetTier === 'backpacker' ||
    p.budgetTier === 'balanced' ||
    p.budgetTier === 'boutique' ||
    p.budgetTier === 'luxury'
      ? p.budgetTier
      : 'balanced';

  const tripType: TripType =
    p.tripType === 'friends' ||
    p.tripType === 'family' ||
    p.tripType === 'school' ||
    p.tripType === 'solo' ||
    p.tripType === 'couple' ||
    p.tripType === 'corporate'
      ? p.tripType
      : 'friends';
  const currency: CurrencyCode = p.currency === 'INR' ? 'INR' : 'USD';

  const durationDays = Math.max(1, Math.min(14, Math.round(Number(p.durationDays) || 5)));
  const travelers = Math.max(1, Math.min(20, Math.round(Number(p.travelers) || 2)));
  const budgetLimitUsd = Math.max(300, Math.min(250000, Math.round(Number(p.budgetLimitUsd) || 3800)));

  return {
    cultureWeight: clampWeight(p.cultureWeight, 4),
    gastronomyWeight: clampWeight(p.gastronomyWeight, 4),
    natureWeight: clampWeight(p.natureWeight, 3),
    nightlifeWeight: clampWeight(p.nightlifeWeight, 3),
    relaxationWeight: clampWeight(p.relaxationWeight, 3),
    architectureWeight: clampWeight(p.architectureWeight, 4),
    climate,
    pace,
    budgetTier,
    tripType,
    currency,
    budgetLimitUsd,
    durationDays,
    travelers,
  };
}

function resolveDestination(body: Record<string, unknown>): Destination | null {
  const destId = typeof body?.destinationId === 'string' ? body.destinationId : '';
  const curated = DESTINATIONS.find((d) => d.id === destId);
  if (curated) return curated;

  const custom = body?.destination as Record<string, unknown> | undefined;
  if (!custom || typeof custom !== 'object') return null;
  const lat = Number(custom.lat);
  const lng = Number(custom.lng);
  const name = typeof custom.name === 'string' ? custom.name.trim().slice(0, 100) : '';
  if (!name || !Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return null;
  }
  const country = typeof custom.country === 'string' && custom.country.trim() ? custom.country.trim().slice(0, 80) : 'Global';
  return {
    id: destId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 80) || `place-${Date.now()}`,
    name,
    country,
    region: typeof custom.region === 'string' ? custom.region.slice(0, 60) : 'Searched Destination',
    tagline: typeof custom.tagline === 'string' ? custom.tagline.slice(0, 160) : `${name}, ${country}`,
    description:
      typeof custom.description === 'string' && custom.description.trim()
        ? custom.description.slice(0, 300)
        : `Custom searched destination in ${country} with live Google Maps attractions and weather.`,
    lat,
    lng,
    costIndex: Math.max(0.35, Math.min(2.0, Number(custom.costIndex) || 0.72)),
    avgDailyFlightBaseUsd: Math.max(60, Math.min(2500, Number(custom.avgDailyFlightBaseUsd) || 340)),
    avgTempC: Number(custom.avgTempC) || 22,
    climateZone:
      custom.climateZone === 'cool' || custom.climateZone === 'warm' || custom.climateZone === 'temperate'
        ? custom.climateZone
        : 'temperate',
    bestMonths: typeof custom.bestMonths === 'string' ? custom.bestMonths.slice(0, 50) : 'Year-round',
    currency: typeof custom.currency === 'string' ? custom.currency.slice(0, 10) : 'USD',
    editorialTone: 'from-slate-800 via-teal-900 to-slate-900',
    highlights: Array.isArray(custom.highlights) ? custom.highlights.slice(0, 4).map(String) : [name],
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
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Personalized Cosine Similarity Recommendation Endpoint
  app.post('/api/recommendations', (req: Request, res: Response) => {
    const prefs = validatePreferences(req.body);
    if (!prefs) {
      return res.status(400).json({ error: 'Invalid travel preferences payload.' });
    }
    const recommendations = rankDestinations(DESTINATIONS, prefs);
    return res.json({ recommendations });
  });

  // Automated Travel Budget Estimation Endpoint
  app.post('/api/budget/estimate', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const destination = resolveDestination(body);
    if (!destination) {
      return res.status(404).json({ error: 'Destination not found.' });
    }
    const prefs = validatePreferences(body);
    if (!prefs) {
      return res.status(400).json({ error: 'Invalid budget parameters.' });
    }
    const breakdown = calculateBudgetBreakdown(destination, prefs);
    return res.json({ breakdown });
  });

  // Global Destination / Place Search via Google Places API (New)
  app.get('/api/destinations/search', async (req: Request, res: Response) => {
    const mapsKey = getMapsApiKey();
    if (!mapsKey) {
      return res.status(503).json({ error: 'Google Maps API key is not configured.' });
    }

    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
    if (!q) {
      return res.status(400).json({ error: 'Query parameter q is required.' });
    }

    try {
      const response = await fetch('https://places.googleapis.com/v1/places:searchText', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': mapsKey,
          'X-Goog-FieldMask':
            'places.id,places.displayName,places.formattedAddress,places.location,places.addressComponents,places.editorialSummary,places.primaryType',
          'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_HEADER,
        },
        body: JSON.stringify({
          textQuery: q,
          pageSize: 6,
          languageCode: 'en',
        }),
      });

      const payload = (await response.json()) as Record<string, unknown>;
      if (!response.ok) {
        const errObj = payload?.error as Record<string, unknown> | undefined;
        const isQuota = response.status === 429 || errObj?.status === 'RESOURCE_EXHAUSTED';
        return res.status(response.status).json({
          error:
            (typeof errObj?.message === 'string' && errObj.message) ||
            `Destination search error (${response.status})`,
          quotaExceeded: isQuota,
        });
      }

      const rawPlaces = Array.isArray(payload.places) ? payload.places : [];
      const destinations: Destination[] = rawPlaces
        .filter((p: Record<string, unknown>) => p.location && typeof p.location === 'object')
        .map((p: Record<string, unknown>, idx: number) => {
          const loc = p.location as { latitude?: number; longitude?: number };
          const lat = Number(loc.latitude ?? 0);
          const lng = Number(loc.longitude ?? 0);
          const display = p.displayName as { text?: string } | undefined;
          const summary = p.editorialSummary as { text?: string } | undefined;
          const addr = typeof p.formattedAddress === 'string' ? p.formattedAddress : '';
          const components = Array.isArray(p.addressComponents) ? p.addressComponents : [];
          const countryComp = components.find(
            (c: Record<string, unknown>) => Array.isArray(c.types) && c.types.includes('country')
          ) as { longText?: string; shortText?: string } | undefined;

          const country =
            countryComp?.longText ||
            addr.split(',').pop()?.trim() ||
            'Global';
          const countryCode = (countryComp?.shortText || '').toUpperCase();
          const isIndia =
            countryCode === 'IN' ||
            country.toLowerCase() === 'india';
          const isBudgetAsia =
            !isIndia &&
            ['NP', 'LK', 'BT', 'TH', 'VN', 'ID', 'MY', 'PH', 'KH', 'LA'].includes(countryCode);

          const absLat = Math.abs(lat);
          const climateZone: Destination['climateZone'] =
            absLat > 50 ? 'cool' : absLat < 28 ? 'warm' : 'temperate';

          const placeId = typeof p.id === 'string' ? p.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60) : `custom-${idx}`;
          const name = display?.text || q;

          return {
            id: `place-${placeId}`,
            name,
            country,
            region: isIndia ? 'South Asia' : isBudgetAsia ? 'Asia' : 'Searched Place',
            tagline: addr || `${name}, ${country}`,
            description:
              summary?.text ||
              `Explore ${name} in ${country} with live local weather, mapped attractions, and custom AI trip planning.`,
            lat,
            lng,
            costIndex: isIndia ? 0.42 : isBudgetAsia ? 0.46 : 0.78,
            avgDailyFlightBaseUsd: isIndia ? 95 : isBudgetAsia ? 180 : 400,
            avgTempC: climateZone === 'warm' ? 27 : climateZone === 'cool' ? 9 : 17,
            climateZone,
            bestMonths: 'Year-round',
            currency: isIndia ? 'INR' : 'USD',
            editorialTone: 'from-slate-800 via-teal-900 to-slate-900',
            highlights: [name],
            features: {
              culture: 0.82,
              gastronomy: 0.82,
              nature: 0.78,
              nightlife: 0.72,
              relaxation: 0.76,
              architecture: 0.8,
              walkability: 0.76,
            },
            seedAttractions: [],
            isCustomSearch: true,
          };
        });

      return res.json({ destinations });
    } catch (error) {
      console.error('Destination search proxy error:', error);
      return res.status(502).json({ error: 'Unable to search destinations via Google Places API.' });
    }
  });

  // Google Places API (New) Text Search Server Proxy
  app.get('/api/places/search', async (req: Request, res: Response) => {
    const mapsKey = getMapsApiKey();
    if (!mapsKey) {
      return res.status(503).json({ error: 'Google Maps API key is not configured.' });
    }

    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120) : '';
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const type = typeof req.query.type === 'string' ? req.query.type.trim().slice(0, 40) : '';

    if (!q) {
      return res.status(400).json({ error: 'Query parameter q is required.' });
    }

    const requestBody: Record<string, unknown> = {
      textQuery: q,
      pageSize: 8,
      languageCode: 'en',
    };

    if (type && /^[a-z_]+$/.test(type)) {
      requestBody.includedType = type;
    }

    if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      requestBody.locationBias = {
        circle: {
          center: { latitude: lat, longitude: lng },
          radius: 18000,
        },
      };
    }

    try {
      const response = await fetch('https://places.googleapis.com/v1/places:searchText', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': mapsKey,
          'X-Goog-FieldMask':
            'places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.userRatingCount,places.priceLevel,places.primaryType,places.googleMapsUri',
          'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_HEADER,
        },
        body: JSON.stringify(requestBody),
      });

      const payload = (await response.json()) as Record<string, unknown>;
      if (!response.ok) {
        const errObj = payload?.error as Record<string, unknown> | undefined;
        const isQuota =
          response.status === 429 || errObj?.status === 'RESOURCE_EXHAUSTED';
        return res.status(response.status).json({
          error:
            (typeof errObj?.message === 'string' && errObj.message) ||
            `Places API error (${response.status})`,
          quotaExceeded: isQuota,
        });
      }

      const rawPlaces = Array.isArray(payload.places) ? payload.places : [];
      const places: AttractionPin[] = rawPlaces
        .filter((p: Record<string, unknown>) => p.location && typeof p.location === 'object')
        .map((p: Record<string, unknown>, idx: number) => {
          const loc = p.location as { latitude?: number; longitude?: number };
          const display = p.displayName as { text?: string } | undefined;
          const primaryType = typeof p.primaryType === 'string' ? p.primaryType : '';
          let category: AttractionPin['category'] = 'landmark';
          if (primaryType.includes('restaurant') || primaryType.includes('cafe') || primaryType.includes('market') || primaryType.includes('bakery')) {
            category = 'dining';
          } else if (primaryType.includes('museum') || primaryType.includes('gallery')) {
            category = 'museum';
          } else if (primaryType.includes('park') || primaryType.includes('garden') || primaryType.includes('natural')) {
            category = 'nature';
          }

          return {
            id: typeof p.id === 'string' ? p.id : `place-${idx}`,
            name: display?.text || 'Attraction',
            category,
            lat: Number(loc.latitude ?? 0),
            lng: Number(loc.longitude ?? 0),
            address: typeof p.formattedAddress === 'string' ? p.formattedAddress : '',
            rating: typeof p.rating === 'number' ? p.rating : undefined,
            userRatingCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : undefined,
            priceLevel: typeof p.priceLevel === 'string' ? p.priceLevel : undefined,
            googleMapsUri: typeof p.googleMapsUri === 'string' ? p.googleMapsUri : undefined,
            source: 'places_api',
          };
        });

      return res.json({ places });
    } catch (error) {
      console.error('Places search proxy error:', error);
      return res.status(502).json({ error: 'Unable to reach Google Places API.' });
    }
  });

  // Google Maps Platform Weather API Server Proxy
  app.get('/api/weather', async (req: Request, res: Response) => {
    const mapsKey = getMapsApiKey();
    if (!mapsKey) {
      return res.status(503).json({ error: 'Google Maps API key is not configured.' });
    }

    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const locationName =
      typeof req.query.locationName === 'string' ? req.query.locationName.slice(0, 100) : 'Destination';

    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({ error: 'Valid lat and lng query parameters are required.' });
    }

    try {
      const currentUrl = new URL('https://weather.googleapis.com/v1/currentConditions:lookup');
      currentUrl.searchParams.set('key', mapsKey);
      currentUrl.searchParams.set('location.latitude', String(lat));
      currentUrl.searchParams.set('location.longitude', String(lng));

      const forecastUrl = new URL('https://weather.googleapis.com/v1/forecast/days:lookup');
      forecastUrl.searchParams.set('key', mapsKey);
      forecastUrl.searchParams.set('location.latitude', String(lat));
      forecastUrl.searchParams.set('location.longitude', String(lng));
      forecastUrl.searchParams.set('days', '5');
      forecastUrl.searchParams.set('pageSize', '5');

      const [currentResp, forecastResp] = await Promise.all([
        fetch(currentUrl.toString(), {
          headers: { 'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_HEADER },
        }),
        fetch(forecastUrl.toString(), {
          headers: { 'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_HEADER },
        }),
      ]);

      const currentData = (await currentResp.json()) as Record<string, any>;
      if (!currentResp.ok) {
        const errObj = currentData?.error as Record<string, unknown> | undefined;
        const isQuota =
          currentResp.status === 429 || errObj?.status === 'RESOURCE_EXHAUSTED';
        return res.status(currentResp.status).json({
          error:
            (typeof errObj?.message === 'string' && errObj.message) ||
            `Weather API error (${currentResp.status})`,
          quotaExceeded: isQuota,
        });
      }

      const forecastData = forecastResp.ok
        ? ((await forecastResp.json()) as Record<string, any>)
        : { forecastDays: [] };

      const forecastDaysRaw = Array.isArray(forecastData.forecastDays) ? forecastData.forecastDays : [];
      const forecast: WeatherForecastDay[] = forecastDaysRaw.slice(0, 5).map((d: any) => {
        const month = d.displayDate?.month ?? 1;
        const day = d.displayDate?.day ?? 1;
        const dateObj = new Date(d.displayDate?.year ?? 2026, month - 1, day);
        const dateLabel = dateObj.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
        const cond = d.daytimeForecast?.weatherCondition;
        return {
          dateLabel,
          conditionText: cond?.description?.text || 'Clear',
          conditionType: cond?.type || 'CLEAR',
          iconUri: cond?.iconBaseUri ? `${cond.iconBaseUri}.svg` : undefined,
          maxTempC: Math.round(Number(d.maxTemperature?.degrees ?? 0)),
          minTempC: Math.round(Number(d.minTemperature?.degrees ?? 0)),
          precipitationChancePct: Number(d.daytimeForecast?.precipitation?.probability?.percent ?? 0),
        };
      });

      const report: WeatherReport = {
        locationName,
        temperatureC: Math.round(Number(currentData.temperature?.degrees ?? 0)),
        feelsLikeC: Math.round(Number(currentData.feelsLikeTemperature?.degrees ?? currentData.temperature?.degrees ?? 0)),
        conditionText: currentData.weatherCondition?.description?.text || 'Clear',
        conditionType: currentData.weatherCondition?.type || 'CLEAR',
        iconUri: currentData.weatherCondition?.iconBaseUri
          ? `${currentData.weatherCondition.iconBaseUri}.svg`
          : undefined,
        humidityPct: Number(currentData.relativeHumidity ?? 0),
        windKmh: Math.round(Number(currentData.wind?.speed?.value ?? 0)),
        uvIndex: Number(currentData.uvIndex ?? 0),
        precipitationPct: Number(currentData.precipitation?.probability?.percent ?? 0),
        forecast,
      };

      return res.json({ weather: report });
    } catch (error) {
      console.error('Weather API proxy error:', error);
      return res.status(502).json({ error: 'Unable to retrieve live weather conditions.' });
    }
  });

  // Gemini AI Itinerary Generation Endpoint
  app.post('/api/itinerary/generate', async (req: Request, res: Response) => {
    const ai = getGenAIClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key is missing. Add GEMINI_API_KEY in Settings > Secrets to generate AI itineraries.',
      });
    }

    const body = req.body as Record<string, unknown>;
    const destination = resolveDestination(body);
    if (!destination) {
      return res.status(404).json({ error: 'Selected destination was not found.' });
    }

    const prefs = validatePreferences(body?.preferences);
    if (!prefs) {
      return res.status(400).json({ error: 'Invalid preferences payload.' });
    }

    const tripProfile = TRIP_TYPE_PROFILES[prefs.tripType];
    const budgetOption = BUDGET_OPTION_PROFILES[prefs.budgetTier] || BUDGET_OPTION_PROFILES.balanced;
    const budget = calculateBudgetBreakdown(destination, prefs);
    const rawDailyAllowanceUsd = Math.max(
      10,
      Math.round((budget.diningUsd + budget.activitiesUsd) / prefs.durationDays)
    );
    const ceilingDailyShareUsd = Math.max(
      10,
      Math.round((prefs.budgetLimitUsd * 0.42) / prefs.durationDays)
    );
    const effectiveDailyAllowanceUsd =
      prefs.budgetTier === 'backpacker' || !budget.withinBudget
        ? Math.min(rawDailyAllowanceUsd, ceilingDailyShareUsd)
        : rawDailyAllowanceUsd;

    const inputAttractions = Array.isArray(body?.attractions)
      ? (body.attractions as AttractionPin[]).slice(0, 12)
      : destination.seedAttractions;

    const attractionContext =
      inputAttractions.length > 0
        ? inputAttractions
            .map((a) => `- ${a.name} (${a.category}, lat: ${a.lat.toFixed(4)}, lng: ${a.lng.toFixed(4)}, addr: ${a.address})`)
            .join('\n')
        : `- Central landmarks, cultural museums, local markets, and scenic viewpoints around ${destination.name}, ${destination.country}`;

    const focusAreas = [
      prefs.cultureWeight >= 4 ? 'culture & heritage' : '',
      prefs.gastronomyWeight >= 4 ? 'local gastronomy' : '',
      prefs.natureWeight >= 4 ? 'nature & scenic walks' : '',
      prefs.nightlifeWeight >= 4 ? 'evening neighborhoods & nightlife' : '',
      prefs.relaxationWeight >= 4 ? 'relaxed pacing & restorative spaces' : '',
      prefs.architectureWeight >= 4 ? 'architecture & design' : '',
    ]
      .filter(Boolean)
      .join(', ') || 'balanced sightseeing';

    const prompt = `Create a realistic, geographically coherent ${prefs.durationDays}-day travel itinerary for ${destination.name}, ${destination.country} (center lat: ${destination.lat}, lng: ${destination.lng}).
Trip Type: ${tripProfile.label} (${tripProfile.planningGuidance})
Budget Option: ${budgetOption.label} (${budgetOption.planningGuidance})
Travelers: ${prefs.travelers}.
Pace: ${prefs.pace}.
Preferred Currency for Budget Awareness: ${prefs.currency} (1 USD = 85 INR).
Target total trip budget ceiling: $${prefs.budgetLimitUsd} USD (₹${Math.round(prefs.budgetLimitUsd * 85)} INR).
Daily activities + dining allowance across the ENTIRE group of ${prefs.travelers}: keep each day's combined 3 stops strictly around or below $${effectiveDailyAllowanceUsd} USD (₹${Math.round(effectiveDailyAllowanceUsd * 85)} INR).
Top traveler interests: ${focusAreas}.

Use these verified local attractions when appropriate, and keep all activity coordinates strictly inside ${destination.name}'s metro area (within ~0.25 degrees of ${destination.lat}, ${destination.lng}):
${attractionContext}

Each day must have 3 activities (Morning, Afternoon, Evening) tailored to both the ${tripProfile.label} group AND the ${budgetOption.label} budget option, with realistic estimatedCostUsd (total group cost in USD for that stop; use 0 for free parks/temples/walks), durationHours, accurate street/neighborhood address, and exact lat/lng coordinates.`;

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        overview: { type: Type.STRING, description: 'Two-sentence editorial summary of the trip arc.' },
        localTransitTip: { type: Type.STRING, description: 'Practical advice on getting around locally.' },
        packingTips: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '3 concise packing tips tailored to destination climate and pace.',
        },
        days: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              day: { type: Type.INTEGER },
              theme: { type: Type.STRING },
              activities: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    timeSlot: { type: Type.STRING, description: 'Morning, Afternoon, or Evening' },
                    title: { type: Type.STRING },
                    description: { type: Type.STRING },
                    category: {
                      type: Type.STRING,
                      description: 'landmark, dining, nature, museum, or neighborhood',
                    },
                    estimatedCostUsd: { type: Type.NUMBER },
                    durationHours: { type: Type.NUMBER },
                    lat: { type: Type.NUMBER },
                    lng: { type: Type.NUMBER },
                    address: { type: Type.STRING },
                  },
                  required: [
                    'timeSlot',
                    'title',
                    'description',
                    'category',
                    'estimatedCostUsd',
                    'durationHours',
                    'lat',
                    'lng',
                    'address',
                  ],
                },
              },
            },
            required: ['day', 'theme', 'activities'],
          },
        },
      },
      required: ['overview', 'localTransitTip', 'packingTips', 'days'],
    };

    const extractReadableError = (err: unknown): { status: number; message: string } => {
      const anyErr = err as { status?: number; message?: string };
      let status = typeof anyErr?.status === 'number' ? anyErr.status : 500;
      let rawMsg = typeof anyErr?.message === 'string' ? anyErr.message : '';
      if (rawMsg.trim().startsWith('{')) {
        try {
          const parsedErr = JSON.parse(rawMsg) as { error?: { code?: number; message?: string } };
          if (typeof parsedErr?.error?.code === 'number') {
            status = parsedErr.error.code;
          }
          if (typeof parsedErr?.error?.message === 'string') {
            rawMsg = parsedErr.error.message;
          }
        } catch {
          // Keep rawMsg as-is if not JSON
        }
      }
      const message =
        rawMsg ||
        (status === 503
          ? 'The AI itinerary service is experiencing temporary high demand. Please retry in a moment.'
          : 'Failed to generate itinerary from Gemini API.');
      return { status: status >= 400 && status < 600 ? status : 500, message };
    };

    const callModelWithRetry = async () => {
      const attempts: Array<{ model: string; useLowThinking: boolean; delayMs: number }> = [
        { model: 'gemini-4-hydrogen', useLowThinking: true, delayMs: 0 },
        { model: 'gemini-4-hydrogen', useLowThinking: true, delayMs: 700 },
        { model: 'gemini-3.1-flash-lite', useLowThinking: false, delayMs: 1200 },
        { model: 'gemini-3.1-flash-lite', useLowThinking: false, delayMs: 1800 },
      ];

      let lastErr: unknown = null;
      for (const attempt of attempts) {
        if (attempt.delayMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, attempt.delayMs));
        }
        try {
          return await ai.models.generateContent({
            model: attempt.model,
            contents: prompt,
            config: {
              systemInstruction:
                'You are a senior travel route architect. Return only concise, factual, geographically accurate JSON matching the schema.',
              responseMimeType: 'application/json',
              responseSchema,
              ...(attempt.useLowThinking
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
            },
          });
        } catch (err) {
          lastErr = err;
          const { status, message } = extractReadableError(err);
          const isTransient =
            status === 503 ||
            status === 429 ||
            status === 500 ||
            /UNAVAILABLE|high demand|overloaded|try again/i.test(message);
          if (!isTransient) {
            throw err;
          }
        }
      }
      throw lastErr;
    };

    try {
      const response = await callModelWithRetry();

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        return res.status(502).json({ error: 'Gemini returned an empty itinerary response.' });
      }

      const parsed = JSON.parse(rawText) as {
        overview?: string;
        localTransitTip?: string;
        packingTips?: string[];
        days?: Array<{
          day?: number;
          theme?: string;
          activities?: Array<{
            timeSlot?: string;
            title?: string;
            description?: string;
            category?: string;
            estimatedCostUsd?: number;
            durationHours?: number;
            lat?: number;
            lng?: number;
            address?: string;
          }>;
        }>;
      };

      const validDays = (Array.isArray(parsed.days) ? parsed.days : [])
        .slice(0, prefs.durationDays)
        .map((d, idx) => {
          const activities = (Array.isArray(d.activities) ? d.activities : []).slice(0, 4).map((act, aIdx) => {
            const slot =
              act.timeSlot === 'Morning' || act.timeSlot === 'Afternoon' || act.timeSlot === 'Evening'
                ? act.timeSlot
                : aIdx === 0
                  ? 'Morning'
                  : aIdx === 1
                    ? 'Afternoon'
                    : 'Evening';
            const cat =
              act.category === 'landmark' ||
              act.category === 'dining' ||
              act.category === 'nature' ||
              act.category === 'museum' ||
              act.category === 'neighborhood'
                ? act.category
                : 'landmark';
            const rawLat = Number(act.lat);
            const rawLng = Number(act.lng);
            const safeLat =
              Number.isFinite(rawLat) && Math.abs(rawLat - destination.lat) < 1.5
                ? rawLat
                : destination.lat + (aIdx - 1) * 0.008;
            const safeLng =
              Number.isFinite(rawLng) && Math.abs(rawLng - destination.lng) < 1.5
                ? rawLng
                : destination.lng + (idx % 2 === 0 ? 0.007 : -0.007);

            return {
              timeSlot: slot as 'Morning' | 'Afternoon' | 'Evening',
              title: String(act.title || 'Local Exploration').slice(0, 100),
              description: String(act.description || '').slice(0, 280),
              category: cat as 'landmark' | 'dining' | 'nature' | 'museum' | 'neighborhood',
              estimatedCostUsd: Math.max(0, Math.round(Number(act.estimatedCostUsd) || 0)),
              durationHours: Math.max(0.5, Math.min(8, Number(act.durationHours) || 2)),
              lat: safeLat,
              lng: safeLng,
              address: String(act.address || destination.name).slice(0, 140),
            };
          });

          const rawDaySum = activities.reduce((sum, a) => sum + a.estimatedCostUsd, 0);
          if (
            rawDaySum > effectiveDailyAllowanceUsd * 1.25 &&
            (prefs.budgetTier === 'backpacker' || prefs.budgetTier === 'balanced' || !budget.withinBudget)
          ) {
            const scale = effectiveDailyAllowanceUsd / Math.max(1, rawDaySum);
            for (const act of activities) {
              if (act.estimatedCostUsd > 0) {
                act.estimatedCostUsd = Math.max(1, Math.round(act.estimatedCostUsd * scale));
              }
            }
          }

          return {
            day: Number(d.day) || idx + 1,
            theme: String(d.theme || `Day ${idx + 1} in ${destination.name}`).slice(0, 100),
            estimatedDayCostUsd: activities.reduce((sum, a) => sum + a.estimatedCostUsd, 0),
            activities,
          };
        });

      const itinerary: GeneratedItinerary = {
        destinationId: destination.id,
        destinationName: destination.name,
        tripType: prefs.tripType,
        budgetTier: prefs.budgetTier,
        budgetLimitUsd: prefs.budgetLimitUsd,
        overview: String(parsed.overview || destination.description).slice(0, 400),
        localTransitTip: String(parsed.localTransitTip || 'Use local transit passes and walkable neighborhood clusters.').slice(0, 260),
        packingTips: (Array.isArray(parsed.packingTips) ? parsed.packingTips : [])
          .slice(0, 4)
          .map((t) => String(t).slice(0, 120)),
        days: validDays,
      };

      return res.json({ itinerary });
    } catch (error: unknown) {
      console.error('Gemini itinerary generation error:', error);
      const { status, message } = extractReadableError(error);
      return res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TravelPlanner AI server listening on http://localhost:${PORT}`);
  });
}

startServer();
