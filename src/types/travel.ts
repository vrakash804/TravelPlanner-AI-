export type BudgetTier = 'backpacker' | 'balanced' | 'boutique' | 'luxury';
export type TravelPace = 'relaxed' | 'moderate' | 'packed';
export type ClimatePreference = 'any' | 'temperate' | 'warm' | 'cool';
export type TripStatus = 'planning' | 'confirmed' | 'archived';
export type TripType = 'friends' | 'family' | 'school' | 'solo' | 'couple' | 'corporate';
export type CurrencyCode = 'USD' | 'INR';

export interface FeatureVector {
  culture: number;      // 0..1
  gastronomy: number;   // 0..1
  nature: number;       // 0..1
  nightlife: number;    // 0..1
  relaxation: number;   // 0..1
  architecture: number; // 0..1
  walkability: number;  // 0..1
}

export interface Destination {
  id: string;
  name: string;
  country: string;
  region: string;
  tagline: string;
  description: string;
  lat: number;
  lng: number;
  costIndex: number; // 1.0 = global baseline ($165/person/day balanced)
  avgDailyFlightBaseUsd: number; // Baseline roundtrip airfare per traveler
  avgTempC: number;
  climateZone: 'temperate' | 'warm' | 'cool';
  bestMonths: string;
  currency: string;
  imagePath?: string;
  editorialTone: string;
  highlights: string[];
  features: FeatureVector;
  seedAttractions: AttractionPin[];
  isCustomSearch?: boolean;
}

export interface TravelPreferences {
  cultureWeight: number;      // 1..5
  gastronomyWeight: number;   // 1..5
  natureWeight: number;       // 1..5
  nightlifeWeight: number;    // 1..5
  relaxationWeight: number;   // 1..5
  architectureWeight: number; // 1..5
  climate: ClimatePreference;
  pace: TravelPace;
  budgetTier: BudgetTier;
  tripType: TripType;
  currency: CurrencyCode;
  budgetLimitUsd: number;
  durationDays: number;
  travelers: number;
}

export interface RecommendationResult {
  destination: Destination;
  cosineSimilarity: number; // 0..1
  climateBonus: number;
  budgetFitScore: number;
  finalScore: number; // 0..1
  matchPercentage: number; // 0..100
  topMatchedTraits: string[];
}

export interface BudgetBreakdown {
  flightsUsd: number;
  accommodationUsd: number;
  diningUsd: number;
  activitiesUsd: number;
  localTransportUsd: number;
  contingencyUsd: number;
  totalUsd: number;
  perPersonUsd: number;
  perDayUsd: number;
  withinBudget: boolean;
  deltaFromLimitUsd: number;
  utilizationPct: number;
}

export interface AttractionPin {
  id: string;
  name: string;
  category: 'landmark' | 'dining' | 'nature' | 'museum' | 'neighborhood';
  lat: number;
  lng: number;
  address: string;
  rating?: number;
  userRatingCount?: number;
  priceLevel?: string;
  googleMapsUri?: string;
  estimatedCostUsd?: number;
  dayNumber?: number;
  source: 'curated' | 'places_api' | 'itinerary';
}

export interface ItineraryActivity {
  timeSlot: 'Morning' | 'Afternoon' | 'Evening';
  title: string;
  description: string;
  category: 'landmark' | 'dining' | 'nature' | 'museum' | 'neighborhood';
  estimatedCostUsd: number;
  durationHours: number;
  lat: number;
  lng: number;
  address: string;
}

export interface ItineraryDay {
  day: number;
  theme: string;
  estimatedDayCostUsd: number;
  activities: ItineraryActivity[];
}

export interface GeneratedItinerary {
  destinationId: string;
  destinationName: string;
  tripType?: TripType;
  budgetTier?: BudgetTier;
  budgetLimitUsd?: number;
  overview: string;
  packingTips: string[];
  localTransitTip: string;
  days: ItineraryDay[];
}

export interface WeatherForecastDay {
  dateLabel: string;
  conditionText: string;
  conditionType: string;
  iconUri?: string;
  maxTempC: number;
  minTempC: number;
  precipitationChancePct: number;
}

export interface WeatherReport {
  locationName: string;
  temperatureC: number;
  feelsLikeC: number;
  conditionText: string;
  conditionType: string;
  iconUri?: string;
  humidityPct: number;
  windKmh: number;
  uvIndex: number;
  precipitationPct: number;
  forecast: WeatherForecastDay[];
}

export interface SavedTripRecord {
  id: string;
  userId: string;
  destinationId: string;
  destinationName: string;
  country: string;
  lat: number;
  lng: number;
  durationDays: number;
  travelers: number;
  budgetTier: BudgetTier;
  tripType: TripType;
  currency: CurrencyCode;
  estimatedTotalUsd: number;
  budgetLimitUsd: number;
  similarityScore: number;
  status: TripStatus;
  notes: string;
  itinerarySummary: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}
