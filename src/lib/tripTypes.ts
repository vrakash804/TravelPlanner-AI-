import type { TripType } from '../types/travel';

export interface TripTypeProfile {
  id: TripType;
  label: string;
  shortLabel: string;
  description: string;
  defaultTravelers: number;
  roomOccupancy: number;
  lodgingMultiplier: number;
  diningMultiplier: number;
  activityMultiplier: number;
  planningGuidance: string;
}

export const TRIP_TYPE_PROFILES: Record<TripType, TripTypeProfile> = {
  friends: {
    id: 'friends',
    label: 'Friends Trip',
    shortLabel: 'Friends',
    description: 'Shared rooms, lively dining, adventure spots, and energetic evening neighborhoods.',
    defaultTravelers: 4,
    roomOccupancy: 2,
    lodgingMultiplier: 1.0,
    diningMultiplier: 1.0,
    activityMultiplier: 1.0,
    planningGuidance:
      'Focus on social group experiences, vibrant street food or shared dining, scenic viewpoints, and lively evening neighborhoods.',
  },
  family: {
    id: 'family',
    label: 'Family Vacation',
    shortLabel: 'Family',
    description: 'Family suites, all-ages attractions, comfortable pace, and kid-friendly dining.',
    defaultTravelers: 4,
    roomOccupancy: 3,
    lodgingMultiplier: 1.05,
    diningMultiplier: 0.9,
    activityMultiplier: 0.92,
    planningGuidance:
      'Focus on family-friendly cultural landmarks, spacious parks/gardens, comfortable pacing with midday rest, and welcoming casual restaurants.',
  },
  school: {
    id: 'school',
    label: 'School / Educational',
    shortLabel: 'School',
    description: 'Quad dorm/group lodging, student museum passes, heritage learning, and early evenings.',
    defaultTravelers: 12,
    roomOccupancy: 4,
    lodgingMultiplier: 0.78,
    diningMultiplier: 0.75,
    activityMultiplier: 0.72,
    planningGuidance:
      'Focus on historical monuments, science/art museums, guided educational walks, structured group meal spots, and safe early-evening cultural wrap-ups.',
  },
  solo: {
    id: 'solo',
    label: 'Solo Explorer',
    shortLabel: 'Solo',
    description: 'Private single lodging, walkable districts, local cafes, and flexible cultural stops.',
    defaultTravelers: 1,
    roomOccupancy: 1,
    lodgingMultiplier: 0.95,
    diningMultiplier: 1.0,
    activityMultiplier: 1.0,
    planningGuidance:
      'Focus on safe walkable neighborhoods, counter dining/local cafes, museum passes, and immersive local craft or walking tours.',
  },
  couple: {
    id: 'couple',
    label: 'Couple Getaway',
    shortLabel: 'Couple',
    description: 'Scenic viewpoints, boutique stays, signature dining, and unhurried coastal or garden walks.',
    defaultTravelers: 2,
    roomOccupancy: 2,
    lodgingMultiplier: 1.12,
    diningMultiplier: 1.15,
    activityMultiplier: 1.05,
    planningGuidance:
      'Focus on scenic sunset spots, intimate neighborhood bistros, boutique architecture, and restorative gardens or waterfront promenades.',
  },
  corporate: {
    id: 'corporate',
    label: 'Corporate Offsite',
    shortLabel: 'Corporate',
    description: 'Single-occupancy business rooms, smooth transit, team dining, and iconic city highlights.',
    defaultTravelers: 6,
    roomOccupancy: 1,
    lodgingMultiplier: 1.15,
    diningMultiplier: 1.2,
    activityMultiplier: 1.1,
    planningGuidance:
      'Focus on reliable transit logistics, group-reservable restaurants, architectural districts, and crisp half-day team excursion blocks.',
  },
};

export const TRIP_TYPE_LIST: TripTypeProfile[] = Object.values(TRIP_TYPE_PROFILES);
