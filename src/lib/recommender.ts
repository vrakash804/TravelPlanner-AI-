import type {
  Destination,
  FeatureVector,
  RecommendationResult,
  TravelPreferences,
  TripType,
} from '../types/travel';
import { calculateBudgetBreakdown } from './budget';

const FEATURE_KEYS: (keyof FeatureVector)[] = [
  'culture',
  'gastronomy',
  'nature',
  'nightlife',
  'relaxation',
  'architecture',
];

const TRAIT_LABELS: Record<keyof FeatureVector, string> = {
  culture: 'Culture & Heritage',
  gastronomy: 'Gastronomy',
  nature: 'Outdoor & Nature',
  nightlife: 'Nightlife & Urban',
  relaxation: 'Relaxation',
  architecture: 'Architecture & Design',
  walkability: 'Walkability',
};

/**
 * Computes cosine similarity between two numeric vectors of equal length.
 * Returns a value in [0, 1] for non-negative feature vectors.
 */
export function computeCosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) {
    throw new Error('Feature vectors must be non-empty and equal length');
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  if (normA === 0 || normB === 0) {
    return 0;
  }

  const raw = dot / (Math.sqrt(normA) * Math.sqrt(normB));
  return Math.max(0, Math.min(1, Number(raw.toFixed(4))));
}

/**
 * Normalizes user 1..5 preference weights into a [0, 1] preference vector,
 * adding a walkability preference derived from travel pace.
 */
export function buildUserFeatureVector(prefs: TravelPreferences): number[] {
  const paceWalkability =
    prefs.pace === 'packed' ? 0.95 : prefs.pace === 'moderate' ? 0.8 : 0.6;

  return [
    prefs.cultureWeight / 5,
    prefs.gastronomyWeight / 5,
    prefs.natureWeight / 5,
    prefs.nightlifeWeight / 5,
    prefs.relaxationWeight / 5,
    prefs.architectureWeight / 5,
    paceWalkability,
  ];
}

export function extractDestinationVector(dest: Destination): number[] {
  return [
    dest.features.culture,
    dest.features.gastronomy,
    dest.features.nature,
    dest.features.nightlife,
    dest.features.relaxation,
    dest.features.architecture,
    dest.features.walkability,
  ];
}

function computeTripTypeAffinity(dest: Destination, tripType: TripType): number {
  const f = dest.features;
  switch (tripType) {
    case 'friends':
      return (f.nightlife * 0.45 + f.gastronomy * 0.3 + f.nature * 0.25) * 0.05;
    case 'family':
      return (f.relaxation * 0.4 + f.nature * 0.3 + f.culture * 0.3) * 0.05;
    case 'school':
      return (f.culture * 0.45 + f.architecture * 0.35 + f.walkability * 0.2) * 0.05;
    case 'couple':
      return (f.gastronomy * 0.35 + f.relaxation * 0.35 + f.architecture * 0.3) * 0.05;
    case 'corporate':
      return (f.walkability * 0.4 + f.gastronomy * 0.3 + f.architecture * 0.3) * 0.05;
    case 'solo':
    default:
      return (f.walkability * 0.4 + f.culture * 0.3 + f.gastronomy * 0.3) * 0.05;
  }
}

/**
 * Ranks destinations using cosine similarity combined with climate alignment,
 * trip type affinity, and automated budget compatibility.
 */
export function rankDestinations(
  destinations: Destination[],
  prefs: TravelPreferences
): RecommendationResult[] {
  const userVec = buildUserFeatureVector(prefs);

  const results = destinations.map((destination) => {
    const destVec = extractDestinationVector(destination);
    const cosineSimilarity = computeCosineSimilarity(userVec, destVec);

    let climateBonus = 0.05;
    if (prefs.climate !== 'any') {
      climateBonus = destination.climateZone === prefs.climate ? 0.1 : 0;
    }

    const budget = calculateBudgetBreakdown(destination, prefs);
    const budgetFitScore = budget.withinBudget
      ? 0.08
      : Math.max(-0.1, 0.05 - 0.16 * (budget.deltaFromLimitUsd / Math.max(500, prefs.budgetLimitUsd)));

    const tripAffinity = computeTripTypeAffinity(destination, prefs.tripType || 'friends');
    const rawFinal = cosineSimilarity * 0.76 + climateBonus + budgetFitScore + tripAffinity;
    const finalScore = Math.max(0, Math.min(0.99, Number(rawFinal.toFixed(4))));
    const matchPercentage = Math.round(finalScore * 100);

    // Determine top 3 contributing traits by user weight * destination score
    const traitScores = FEATURE_KEYS.map((key) => {
      const weightKey = `${key}Weight` as keyof TravelPreferences;
      const weight = Number(prefs[weightKey] ?? 3);
      return {
        label: TRAIT_LABELS[key],
        contribution: (weight / 5) * destination.features[key],
      };
    }).sort((x, y) => y.contribution - x.contribution);

    return {
      destination,
      cosineSimilarity,
      climateBonus: Number(climateBonus.toFixed(4)),
      budgetFitScore: Number(budgetFitScore.toFixed(4)),
      finalScore,
      matchPercentage,
      topMatchedTraits: traitScores.slice(0, 3).map((t) => t.label),
    };
  });

  return results.sort((a, b) => b.finalScore - a.finalScore);
}
