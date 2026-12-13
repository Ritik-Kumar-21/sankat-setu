import { describe, expect, it } from "vitest";
import { VERIFIED_RESOURCES } from "@/data/verified-resources";
import { matchVerifiedResources } from "@/lib/resource-matcher";

describe("VERIFIED_RESOURCES integrity", () => {
  it("contains valid verification URLs and unique IDs without empty fields", () => {
    const ids = new Set<string>();
    for (const res of VERIFIED_RESOURCES) {
      expect(ids.has(res.id)).toBe(false);
      ids.add(res.id);
      expect(res.name.trim().length).toBeGreaterThan(2);
      expect(res.nameHi.trim().length).toBeGreaterThan(2);
      expect(res.verificationSource.trim().length).toBeGreaterThan(2);
      expect(res.verificationUrl.startsWith("https://")).toBe(true);
      expect(res.website.startsWith("https://")).toBe(true);
      expect(res.tags.length).toBeGreaterThan(0);
    }
  });
});

describe("matchVerifiedResources", () => {
  it("prioritizes 112, disaster control rooms, and child protection for Indian flood + children", () => {
    const matches = matchVerifiedResources({
      region: "IN",
      category: "flood_waterlogging",
      secondaryCategories: ["public_safety"],
      recommendedTags: ["unified_emergency", "flood_rescue", "disaster_control", "child_protection"],
      urgency: "CRITICAL",
    });

    const ids = matches.map((m) => m.id);
    expect(ids[0]).toBe("in-erss-112");
    expect(ids).toContain("in-ddmc-1077");
    expect(ids).toContain("in-sdma-1070");
    expect(ids).toContain("in-childline-1098");
  });

  it("matches highway 1033 and ambulance 108 for Indian road accidents", () => {
    const matches = matchVerifiedResources({
      region: "IN",
      category: "road_accident",
      recommendedTags: ["medical_ambulance", "highway_accident", "unified_emergency"],
      urgency: "CRITICAL",
    });

    const phones = matches.map((m) => m.phone);
    expect(phones).toContain("112");
    expect(phones).toContain("108");
    expect(phones).toContain("1033");
  });

  it("matches Khoya-Paya and Childline 1098 for missing child alerts", () => {
    const matches = matchVerifiedResources({
      region: "IN",
      category: "missing_person",
      recommendedTags: ["missing_person", "child_protection", "police_emergency"],
      urgency: "CRITICAL",
    });

    const ids = matches.map((m) => m.id);
    expect(ids).toContain("in-childline-1098");
    expect(ids).toContain("in-khoya-paya");
    expect(ids).toContain("in-erss-112");
  });

  it("switches cleanly to US resources when region is US", () => {
    const matches = matchVerifiedResources({
      region: "US",
      category: "food_shortage",
      recommendedTags: ["food_relief", "shelter_relief"],
      urgency: "HIGH",
    });

    const ids = matches.map((m) => m.id);
    expect(ids).toContain("us-211");
    expect(ids).toContain("us-redcross-fema");
    expect(ids).not.toContain("in-ddmc-1077");
  });

  it("includes global Red Cross fallback when region is GLOBAL", () => {
    const matches = matchVerifiedResources({
      region: "GLOBAL",
      category: "flood_waterlogging",
      recommendedTags: ["flood_rescue", "shelter_relief"],
      urgency: "MODERATE",
    });

    expect(matches.some((m) => m.id === "global-icrc-local")).toBe(true);
  });
});
