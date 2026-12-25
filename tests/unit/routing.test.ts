import { describe, expect, it } from "vitest";
import {
  calculateCombinedIncidentStatus,
  evaluateRoutingRulesForIncident,
} from "@/lib/routing/engine";
import { buildInitialSeedState } from "@/lib/db/local-store";
import type { Incident, IncidentStationRoute } from "@/types/shurokkha";

function makeIncident(overrides: Partial<Incident>): Incident {
  const now = new Date().toISOString();
  return {
    id: "inc-test-1",
    incident_number: "FIRE-2026-9001",
    reporter_id: "user-1",
    title: "Test incident",
    description: "Test description",
    original_language: "en",
    category: "FIRE",
    ai_suggested_category: "FIRE",
    severity: "HIGH",
    ai_suggested_severity: "HIGH",
    ai_summary: null,
    reported_facts: [],
    reported_risks: [],
    recommended_actions: [],
    missing_information: [],
    ai_analysis_status: "COMPLETED",
    ai_error: null,
    ai_is_demo_mock: false,
    verification_status: "PENDING",
    latitude: 23.74,
    longitude: 90.4,
    location_description: "Motijheel, Dhaka",
    voice_transcript: null,
    contact_phone: null,
    overall_status: "SUBMITTED",
    assigned_to: null,
    idempotency_key: null,
    is_demo: true,
    created_at: now,
    updated_at: now,
    resolved_at: null,
    ...overrides,
  };
}

function makeRoute(
  id: string,
  stationId: string,
  status: IncidentStationRoute["recipient_status"]
): IncidentStationRoute {
  return {
    id,
    incident_id: "inc-test-1",
    station_id: stationId,
    routing_rule_id: null,
    routing_reason: "Test rule",
    recipient_status: status,
    created_at: new Date().toISOString(),
    sent_at: null,
    delivered_at: null,
    acknowledged_at: null,
    reviewed_at: null,
    completed_at: null,
    last_error: null,
  };
}

describe("Multi-Station Routing Engine", () => {
  const seed = buildInitialSeedState();

  it("routes FIRE incident simultaneously to Fire Service AND Healthcare stations", () => {
    const incident = makeIncident({
      category: "FIRE",
      description: "Building fire with heavy smoke on 3rd floor",
    });

    const result = evaluateRoutingRulesForIncident(
      incident,
      seed.routing_rules,
      seed.service_stations,
      seed.station_coverage_areas
    );

    const types = result.matches.map((m) => m.station.station_type);
    expect(types).toContain("FIRE_SERVICE");
    expect(types).toContain("HEALTHCARE");
    expect(result.matches.length).toBe(2);
  });

  it("routes MEDICAL emergency strictly to Healthcare station", () => {
    const incident = makeIncident({
      category: "MEDICAL",
      description: "Patient collapsed with chest pain",
    });

    const result = evaluateRoutingRulesForIncident(
      incident,
      seed.routing_rules,
      seed.service_stations,
      seed.station_coverage_areas
    );

    expect(result.matches.length).toBe(1);
    expect(result.matches[0].station.station_type).toBe("HEALTHCARE");
  });

  it("routes ROAD_ACCIDENT to Healthcare only when no hazard keyword is present", () => {
    const incident = makeIncident({
      category: "ROAD_ACCIDENT",
      description: "Minor motorcycle collision with leg abrasion",
    });

    const result = evaluateRoutingRulesForIncident(
      incident,
      seed.routing_rules,
      seed.service_stations,
      seed.station_coverage_areas
    );

    expect(result.matches.map((m) => m.station.station_type)).toEqual([
      "HEALTHCARE",
    ]);
  });

  it("routes ROAD_ACCIDENT to both Healthcare AND Fire Service when entrapment or fuel leak is reported", () => {
    const incident = makeIncident({
      category: "ROAD_ACCIDENT",
      description: "Car collision, driver trapped inside and fuel leaking",
    });

    const result = evaluateRoutingRulesForIncident(
      incident,
      seed.routing_rules,
      seed.service_stations,
      seed.station_coverage_areas
    );

    const types = result.matches.map((m) => m.station.station_type);
    expect(types).toContain("HEALTHCARE");
    expect(types).toContain("FIRE_SERVICE");
  });

  it("places incident in manual routing queue when coordinates are missing", () => {
    const incident = makeIncident({
      category: "FIRE",
      latitude: null,
      longitude: null,
    });

    const result = evaluateRoutingRulesForIncident(
      incident,
      seed.routing_rules,
      seed.service_stations,
      seed.station_coverage_areas
    );

    expect(result.matches.length).toBe(0);
    expect(result.locationMissing).toBe(true);
  });

  it("places UNKNOWN category into manual routing without guessing destination", () => {
    const incident = makeIncident({ category: "UNKNOWN" });
    const result = evaluateRoutingRulesForIncident(
      incident,
      seed.routing_rules,
      seed.service_stations,
      seed.station_coverage_areas
    );
    expect(result.matches.length).toBe(0);
    expect(result.noRuleMatched).toBe(true);
  });

  it("calculates combined incident status accurately across independent stations", () => {
    const r1 = makeRoute("r1", "st-fire", "DELIVERED");
    const r2 = makeRoute("r2", "st-med", "DELIVERED");
    expect(calculateCombinedIncidentStatus("ROUTED", [r1, r2])).toBe("ROUTED");

    r1.recipient_status = "ACKNOWLEDGED";
    expect(calculateCombinedIncidentStatus("ROUTED", [r1, r2])).toBe(
      "AWAITING_MULTI_STATION_REVIEW"
    );

    r2.recipient_status = "ACKNOWLEDGED";
    expect(calculateCombinedIncidentStatus("ROUTED", [r1, r2])).toBe(
      "MULTI_STATION_REVIEW_STARTED"
    );

    r1.recipient_status = "COMPLETED";
    expect(calculateCombinedIncidentStatus("ROUTED", [r1, r2])).toBe(
      "PARTIAL_STATION_REVIEW_COMPLETED"
    );

    r2.recipient_status = "COMPLETED";
    expect(calculateCombinedIncidentStatus("ROUTED", [r1, r2])).toBe(
      "REQUIRED_STATION_REVIEWS_COMPLETED"
    );

    // Preserves explicit RESOLVED
    expect(calculateCombinedIncidentStatus("RESOLVED", [r1, r2])).toBe(
      "RESOLVED"
    );
  });
});
