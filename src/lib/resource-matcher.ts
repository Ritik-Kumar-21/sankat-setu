import { VERIFIED_RESOURCES } from "@/data/verified-resources";
import type {
  IncidentCategory,
  MatchedResource,
  RegionCode,
  ResourceTag,
  UrgencyLevel,
} from "@/lib/types";

const CATEGORY_DEFAULT_TAGS: Record<IncidentCategory, ResourceTag[]> = {
  flood_waterlogging: ["unified_emergency", "disaster_control", "flood_rescue", "shelter_relief"],
  road_accident: ["unified_emergency", "medical_ambulance", "highway_accident", "police_emergency"],
  medical_emergency: ["unified_emergency", "medical_ambulance"],
  missing_person: ["unified_emergency", "missing_person", "police_emergency", "child_protection"],
  food_shortage: ["food_relief", "shelter_relief", "disaster_control"],
  public_safety: ["unified_emergency", "police_emergency", "women_safety"],
  fire_hazard: ["unified_emergency", "fire_rescue", "medical_ambulance"],
  infrastructure_collapse: ["unified_emergency", "disaster_control", "fire_rescue", "medical_ambulance"],
  mental_health_crisis: ["mental_health", "unified_emergency"],
  other: ["unified_emergency", "disaster_control"],
};

const SPECIALIST_TAGS = new Set<ResourceTag>([
  "child_protection",
  "missing_person",
  "food_relief",
  "women_safety",
  "highway_accident",
  "senior_support",
  "mental_health",
  "fire_rescue",
]);

export interface MatchResourcesInput {
  region: RegionCode;
  category: IncidentCategory;
  secondaryCategories?: IncidentCategory[];
  recommendedTags: ResourceTag[];
  urgency: UrgencyLevel;
  limit?: number;
}

/**
 * Deterministically ranks verified emergency services, government portals, and NGOs
 * using category defaults + Gemini's extracted resource tags.
 * Never fabricates contacts outside VERIFIED_RESOURCES.
 */
export function matchVerifiedResources(input: MatchResourcesInput): MatchedResource[] {
  const {
    region,
    category,
    secondaryCategories = [],
    recommendedTags,
    urgency,
    limit = 8,
  } = input;

  const recommendedSet = new Set<ResourceTag>(recommendedTags);
  const desiredTags = new Set<ResourceTag>([
    ...CATEGORY_DEFAULT_TAGS[category],
    ...secondaryCategories.flatMap((sec) => CATEGORY_DEFAULT_TAGS[sec]),
    ...recommendedTags,
  ]);

  if (urgency === "CRITICAL" || urgency === "HIGH") {
    desiredTags.add("unified_emergency");
  }

  const regionalCandidates = VERIFIED_RESOURCES.filter((resource) => {
    if (region === "GLOBAL") {
      return resource.region === "GLOBAL" || resource.id === "in-erss-112" || resource.id === "us-911";
    }
    return resource.region === region;
  });

  const fallbackCandidates =
    region === "GLOBAL"
      ? []
      : VERIFIED_RESOURCES.filter((resource) => resource.region === "GLOBAL");

  const scoreCandidate = (resource: (typeof VERIFIED_RESOURCES)[number]): MatchedResource | null => {
    const matchedReasons = resource.tags.filter((tag) => desiredTags.has(tag));
    if (matchedReasons.length === 0) {
      return null;
    }

    let score = matchedReasons.length * 8;

    for (const tag of matchedReasons) {
      if (recommendedSet.has(tag)) {
        score += SPECIALIST_TAGS.has(tag) ? 16 : 6;
      }
    }

    if (resource.region === region) {
      score += 8;
    }

    if (
      (urgency === "CRITICAL" || urgency === "HIGH") &&
      resource.tags.includes("unified_emergency") &&
      resource.phone !== null
    ) {
      score += 18;
    }

    if (resource.type === "statutory_helpline" && resource.phone !== null) {
      score += 5;
    }

    return {
      ...resource,
      matchScore: score,
      matchedReasons,
    };
  };

  const scored: MatchedResource[] = [];
  for (const resource of regionalCandidates) {
    const match = scoreCandidate(resource);
    if (match) scored.push(match);
  }

  if (scored.length < 3) {
    for (const resource of fallbackCandidates) {
      const match = scoreCandidate(resource);
      if (match) scored.push(match);
    }
  }

  scored.sort((a, b) => {
    if (b.matchScore !== a.matchScore) {
      return b.matchScore - a.matchScore;
    }
    if (a.phone && !b.phone) return -1;
    if (!a.phone && b.phone) return 1;
    return a.name.localeCompare(b.name);
  });

  return scored.slice(0, limit);
}
