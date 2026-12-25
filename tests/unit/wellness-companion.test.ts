import { describe, expect, it } from "vitest";
import { wellnessDb } from "@/lib/db/wellness-repository";
import { DEMO_IDS } from "@/lib/db/local-store";

describe("Personal AI Wellness Companion Repository & Isolation", () => {
  it("isolates wellness logs, sleep, mood, and reminders per user", async () => {
    const uid = DEMO_IDS.USERS.CITIZEN;
    const otherUid = DEMO_IDS.USERS.RESPONDER;

    const water = await wellnessDb.createLog(uid, {
      type: "HYDRATION",
      label: "Unit Test Glass",
      value: 250,
      unit: "ml",
      note: null,
    });
    expect(water.value).toBe(250);

    // Other user cannot see or delete citizen's log
    const otherLogs = await wellnessDb.listLogs(otherUid);
    expect(otherLogs.some((l) => l.id === water.id)).toBe(false);
    const forbiddenDelete = await wellnessDb.deleteLog(otherUid, water.id);
    expect(forbiddenDelete).toBe(false);

    const ownDelete = await wellnessDb.deleteLog(uid, water.id);
    expect(ownDelete).toBe(true);
  });

  it("supports sensitive mood entry deletion, medication dose logging, and reminder snooze", async () => {
    const uid = DEMO_IDS.USERS.CITIZEN;
    const mood = await wellnessDb.createMoodLog(uid, {
      mood_label: "STRESSED",
      journal_text: "Sensitive private note",
      reflection_prompt: null,
    });
    expect((await wellnessDb.listMoodLogs(uid)).some((m) => m.id === mood.id)).toBe(true);
    expect(await wellnessDb.deleteMoodLog(uid, mood.id)).toBe(true);

    const med = await wellnessDb.createMedication(uid, {
      medication_name: "Test Prescribed Supplement",
      instructions: "Per pharmacy label",
      reminder_times: ["08:00"],
    });
    const taken = await wellnessDb.logMedicationDose(uid, med.id, "TAKEN");
    expect(taken?.taken_history[0]?.status).toBe("TAKEN");

    const rem = await wellnessDb.createReminder(uid, {
      category: "EYE_POSTURE",
      title: "Screen break test",
      schedule_time: "14:00",
      frequency: "DAILY",
      enabled: true,
      snooze_until: null,
      family_shared: false,
      notes: null,
    });
    const snoozed = await wellnessDb.updateReminder(uid, rem.id, {
      snooze_until: new Date(Date.now() + 3600000).toISOString(),
    });
    expect(snoozed?.snooze_until).toBeTruthy();
    expect(await wellnessDb.deleteReminder(uid, rem.id)).toBe(true);
  });

  it("keeps family sharing off by default and persists/clears AI conversation history", async () => {
    const uid = DEMO_IDS.USERS.CITIZEN;
    const prefs = await wellnessDb.getPreferences(uid);
    expect(prefs.family_sharing_enabled).toBe(false);

    await wellnessDb.appendConversationMessages(uid, [
      {
        id: "msg-1",
        role: "user",
        mode: "ROUTINE",
        content: "Evening routine",
        created_at: new Date().toISOString(),
      },
    ]);
    const convo = await wellnessDb.getConversation(uid);
    expect(convo.messages.length).toBeGreaterThan(0);

    await wellnessDb.clearConversation(uid);
    const cleared = await wellnessDb.getConversation(uid);
    expect(cleared.messages.length).toBe(0);
  });
});
