import { describe, expect, it } from "vitest";
import { db } from "@/lib/db/repository";
import { DEMO_IDS } from "@/lib/db/local-store";
import { INCIDENT_CATEGORIES } from "@/types/shurokkha";

describe("PDF Complete Specification Features", () => {
  it("supports all PDF incident categories including Rescue and Environmental", () => {
    expect(INCIDENT_CATEGORIES).toContain("RESCUE");
    expect(INCIDENT_CATEGORIES).toContain("ENVIRONMENTAL");
    expect(INCIDENT_CATEGORIES).toContain("PUBLIC_SAFETY");
    expect(INCIDENT_CATEGORIES).toContain("INFRASTRUCTURE");
  });

  it("manages emergency resources, transactional allocation, and stock return", async () => {
    const res = await db.createResource({
      name: "Unit Test Rescue Boat",
      category: "RESCUE_GEAR",
      station_id: DEMO_IDS.STATIONS.DISASTER,
      total_quantity: 2,
      available_quantity: 2,
      unit: "boats",
      notes: "Test unit",
      is_demo: true,
    });
    expect(res.status).toBe("AVAILABLE");

    const alloc = await db.allocateResource({
      resource_id: res.id,
      incident_id: "55555555-5555-4555-8555-555555555501",
      allocated_by: DEMO_IDS.USERS.MAIN_ADMIN,
      quantity: 2,
      notes: "Flood rescue deployment",
    });
    expect(alloc.status).toBe("ALLOCATED");

    const updatedResources = await db.listResources();
    const afterAlloc = updatedResources.find((r) => r.id === res.id);
    expect(afterAlloc?.available_quantity).toBe(0);
    expect(afterAlloc?.status).toBe("OUT_OF_STOCK");

    await expect(
      db.allocateResource({
        resource_id: res.id,
        incident_id: "55555555-5555-4555-8555-555555555501",
        allocated_by: DEMO_IDS.USERS.MAIN_ADMIN,
        quantity: 1,
      })
    ).rejects.toThrow(/Insufficient/);

    const returned = await db.returnResourceAllocation(alloc.id);
    expect(returned?.status).toBe("RETURNED");
  });

  it("stores incident-specific admin-to-responder coordination messages", async () => {
    const msg = await db.createIncidentMessage({
      incident_id: "55555555-5555-4555-8555-555555555501",
      sender_id: DEMO_IDS.USERS.RESPONDER,
      sender_name: "Demo Responder",
      sender_role: "responder",
      message: "Arrived at east perimeter; requesting additional hose line.",
    });
    const list = await db.listIncidentMessages(
      "55555555-5555-4555-8555-555555555501"
    );
    expect(list.some((m) => m.id === msg.id)).toBe(true);
  });

  it("updates and reads admin platform & AI governance settings", async () => {
    const before = await db.getAdminSettings();
    const updated = await db.updateAdminSettings({
      default_map_heatmap_enabled: true,
      duplicate_similarity_threshold: 0.45,
    });
    expect(updated.default_map_heatmap_enabled).toBe(true);
    expect(updated.duplicate_similarity_threshold).toBe(0.45);
    await db.updateAdminSettings({
      default_map_heatmap_enabled: before.default_map_heatmap_enabled,
      duplicate_similarity_threshold: before.duplicate_similarity_threshold,
    });
  });
});
