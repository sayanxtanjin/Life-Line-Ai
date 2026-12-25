import { describe, expect, it } from "vitest";
import {
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from "@/lib/auth/crypto";
import {
  canManageStationRoute,
  canViewIncident,
  type AuthContext,
} from "@/lib/permissions/rbac";
import type {
  Incident,
  IncidentAssignment,
  IncidentStationRoute,
  Profile,
} from "@/types/shurokkha";

function makeUser(id: string, role: Profile["role"]): Profile {
  const now = new Date().toISOString();
  return {
    id,
    full_name: `User ${id}`,
    email: `${id}@example.com`,
    phone: null,
    avatar_url: null,
    role,
    account_status: "ACTIVE",
    preferred_language: "en",
    theme_preference: "dark",
    notification_preferences: { in_app: true, email: false },
    privacy_preferences: {
      share_precise_location: true,
      hide_phone_from_public: true,
    },
    is_demo: true,
    created_at: now,
    updated_at: now,
  };
}

describe("Security, Cryptography & RBAC Isolation", () => {
  it("hashes and verifies passwords with scrypt timingSafeEqual", () => {
    const hash = hashPassword("StrongPass123!");
    expect(verifyPassword("StrongPass123!", hash)).toBe(true);
    expect(verifyPassword("WrongPass!", hash)).toBe(false);
  });

  it("signs and verifies HMAC session tokens and rejects tampering", () => {
    const token = signSessionToken("user-123");
    const verified = verifySessionToken(token);
    expect(verified?.userId).toBe("user-123");

    const tampered = token.slice(0, -3) + "xxx";
    expect(verifySessionToken(tampered)).toBeNull();
  });

  it("blocks Citizen A from viewing Citizen B's report", () => {
    const citizenA: AuthContext = {
      user: makeUser("cit-a", "citizen"),
      stationIds: [],
      stationRoles: {},
    };
    const incOfB = {
      id: "inc-b",
      reporter_id: "cit-b",
    } as Incident;

    expect(canViewIncident(citizenA, incOfB, [], [])).toBe(false);
    expect(
      canViewIncident(citizenA, { ...incOfB, reporter_id: "cit-a" }, [], [])
    ).toBe(true);
  });

  it("isolates Station A from viewing or modifying Station B's routes", () => {
    const stationAUser: AuthContext = {
      user: makeUser("st-user-a", "station_admin"),
      stationIds: ["station-a"],
      stationRoles: { "station-a": "station_admin" },
    };
    const incident = { id: "inc-1", reporter_id: "cit-1" } as Incident;
    const routeForStationB = {
      id: "route-b",
      incident_id: "inc-1",
      station_id: "station-b",
      recipient_status: "DELIVERED",
    } as IncidentStationRoute;

    expect(
      canViewIncident(stationAUser, incident, [routeForStationB], [])
    ).toBe(false);
    expect(canManageStationRoute(stationAUser, routeForStationB)).toBe(false);

    const routeForStationA = {
      ...routeForStationB,
      id: "route-a",
      station_id: "station-a",
    };
    expect(
      canViewIncident(stationAUser, incident, [routeForStationA], [])
    ).toBe(true);
    expect(canManageStationRoute(stationAUser, routeForStationA)).toBe(true);
  });

  it("restricts Responders to only their assigned incidents", () => {
    const responder: AuthContext = {
      user: makeUser("resp-1", "responder"),
      stationIds: [],
      stationRoles: {},
    };
    const inc = { id: "inc-1", reporter_id: "cit-1" } as Incident;
    const otherAssignment = {
      id: "a1",
      incident_id: "inc-1",
      responder_id: "resp-2",
      assignment_status: "ASSIGNED",
    } as IncidentAssignment;

    expect(canViewIncident(responder, inc, [], [otherAssignment])).toBe(false);
    expect(
      canViewIncident(
        responder,
        inc,
        [],
        [{ ...otherAssignment, responder_id: "resp-1" }]
      )
    ).toBe(true);
  });
});
