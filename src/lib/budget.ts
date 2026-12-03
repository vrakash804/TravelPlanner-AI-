import type {
  BudgetBreakdown,
  BudgetTier,
  CurrencyCode,
  Destination,
  TravelPreferences,
  TripType,
} from '../types/travel';
import { TRIP_TYPE_PROFILES } from './tripTypes';

export interface BudgetOptionProfile {
  id: BudgetTier;
  label: string;
  shortLabel: string;
  description: string;
  lodgingPerNight: number;
  diningPerDay: number;
  activitiesPerDay: number;
  transitPerDay: number;
  flightFactor: number;
  planningGuidance: string;
}

export const BUDGET_OPTION_PROFILES: Record<BudgetTier, BudgetOptionProfile> = {
  backpacker: {
    id: 'backpacker',
    label: 'Budget Saver',
    shortLabel: 'Budget Saver',
    description: 'Hostels, shared stays, train or bus travel, street food, and free local sights.',
    lodgingPerNight: 22,
    diningPerDay: 11,
    activitiesPerDay: 6,
    transitPerDay: 4,
    flightFactor: 0.42,
    planningGuidance:
      'STRICT BUDGET SAVER MODE: Prioritize free public parks, temples, heritage walks, viewpoints, local markets, and budget street food or dhabas. Include multiple $0 or ultra-low-cost stops.',
  },
  balanced: {
    id: 'balanced',
    label: 'Budget Friendly',
    shortLabel: 'Budget Friendly',
    description: 'Value 3-star stays, economy rail or flights, local cafés, and key attractions.',
    lodgingPerNight: 52,
    diningPerDay: 20,
    activitiesPerDay: 13,
    transitPerDay: 7,
    flightFactor: 0.7,
    planningGuidance:
      'BUDGET-FRIENDLY VALUE MODE: Mix free neighborhood walks with high-value museums/landmarks and affordable local restaurants.',
  },
  boutique: {
    id: 'boutique',
    label: 'Comfort',
    shortLabel: 'Comfort',
    description: 'Boutique hotels, direct flights, curated dining, and guided cultural passes.',
    lodgingPerNight: 110,
    diningPerDay: 40,
    activitiesPerDay: 25,
    transitPerDay: 14,
    flightFactor: 1.0,
    planningGuidance:
      'COMFORT MODE: Feature boutique dining, skip-the-line cultural passes, and relaxed neighborhood stops.',
  },
  luxury: {
    id: 'luxury',
    label: 'Premium',
    shortLabel: 'Premium',
    description: 'Upscale hotels, flexible flights, signature dining, and private guided tours.',
    lodgingPerNight: 230,
    diningPerDay: 82,
    activitiesPerDay: 52,
    transitPerDay: 28,
    flightFactor: 1.5,
    planningGuidance:
      'PREMIUM MODE: Feature signature restaurants, heritage suites or scenic lounges, and private curated experiences.',
  },
};

export const BUDGET_OPTION_LIST: BudgetOptionProfile[] = [
  BUDGET_OPTION_PROFILES.backpacker,
  BUDGET_OPTION_PROFILES.balanced,
  BUDGET_OPTION_PROFILES.boutique,
  BUDGET_OPTION_PROFILES.luxury,
];

export const BUDGET_CEILING_PRESETS: Record<CurrencyCode, { label: string; amount: number }[]> = {
  INR: [
    { label: '₹35k', amount: 35000 },
    { label: '₹75k', amount: 75000 },
    { label: '₹1.25L', amount: 125000 },
    { label: '₹2.5L', amount: 250000 },
  ],
  USD: [
    { label: '$400', amount: 400 },
    { label: '$900', amount: 900 },
    { label: '$1.5k', amount: 1500 },
    { label: '$3k', amount: 3000 },
  ],
};

/**
 * Estimates itemized trip costs based on destination cost index, budget option,
 * trip type (room sharing & group rates), duration, and traveler count.
 */
export function calculateBudgetBreakdown(
  destination: Destination,
  prefs: Pick<TravelPreferences, 'durationDays' | 'travelers' | 'budgetTier' | 'budgetLimitUsd'> & {
    tripType?: TripType;
  }
): BudgetBreakdown {
  const days = Math.max(1, Math.min(14, Math.round(prefs.durationDays)));
  const travelers = Math.max(1, Math.min(20, Math.round(prefs.travelers)));
  const tier = BUDGET_OPTION_PROFILES[prefs.budgetTier] || BUDGET_OPTION_PROFILES.balanced;
  const tripProfile = TRIP_TYPE_PROFILES[prefs.tripType || 'friends'];
  const roomsNeeded = Math.ceil(travelers / tripProfile.roomOccupancy);
  const nights = Math.max(1, days - 1);

  const transitGroupDiscount =
    tripProfile.id === 'school'
      ? 0.72
      : tripProfile.id === 'friends'
        ? 0.85
        : tripProfile.id === 'family'
          ? 0.9
          : tripProfile.id === 'corporate'
            ? 1.15
            : 1.0;

  const flightsUsd = Math.round(destination.avgDailyFlightBaseUsd * tier.flightFactor * travelers);
  const accommodationUsd = Math.round(
    tier.lodgingPerNight * tripProfile.lodgingMultiplier * destination.costIndex * nights * roomsNeeded
  );
  const diningUsd = Math.round(
    tier.diningPerDay * tripProfile.diningMultiplier * destination.costIndex * days * travelers
  );
  const activitiesUsd = Math.round(
    tier.activitiesPerDay * tripProfile.activityMultiplier * destination.costIndex * days * travelers
  );
  const localTransportUsd = Math.round(
    tier.transitPerDay * transitGroupDiscount * destination.costIndex * days * travelers
  );

  const subtotal = flightsUsd + accommodationUsd + diningUsd + activitiesUsd + localTransportUsd;
  const contingencyUsd = Math.round(subtotal * 0.05);
  const totalUsd = subtotal + contingencyUsd;

  const perPersonUsd = Math.round(totalUsd / travelers);
  const perDayUsd = Math.round(totalUsd / days);
  const limit = Math.max(1, prefs.budgetLimitUsd);
  const withinBudget = totalUsd <= limit;
  const deltaFromLimitUsd = totalUsd - limit;
  const utilizationPct = Math.round((totalUsd / limit) * 100);

  return {
    flightsUsd,
    accommodationUsd,
    diningUsd,
    activitiesUsd,
    localTransportUsd,
    contingencyUsd,
    totalUsd,
    perPersonUsd,
    perDayUsd,
    withinBudget,
    deltaFromLimitUsd,
    utilizationPct,
  };
}
