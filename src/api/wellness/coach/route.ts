import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/session";
import { wellnessDb } from "@/lib/db/wellness-repository";
import { isDemoMode } from "@/lib/supabase/config";
import type { WellnessAiMessage } from "@/types/wellness";

const coachSchema = z.object({
  mode: z
    .enum([
      "COACH",
      "ROUTINE",
      "PATTERNS",
      "SMART_REMINDER",
      "DOCTOR_PREP",
      "MEAL_IDEAS",
    ])
    .default("COACH"),
  prompt: z.string().trim().min(2).max(1500),
  language: z.enum(["en", "bn"]).default("en"),
});

const structuredCoachResponseSchema = z.object({
  user_request: z.string(),
  ai_understanding: z.string(),
  suggested_plan: z.array(z.string()).min(1).max(8),
  safety_note: z.string(),
});

function buildGroundedFallback(params: {
  mode: WellnessAiMessage["mode"];
  prompt: string;
  language: "en" | "bn";
  stats: {
    hydrationCount: number;
    sleepCount: number;
    avgSleepHours: number | null;
    moodCount: number;
    snoozedReminders: number;
    busyHours: string | null;
    quietHours: string | null;
  };
}): NonNullable<WellnessAiMessage["structured"]> {
  const { mode, prompt, language, stats } = params;
  const isBn = language === "bn";

  if (mode === "ROUTINE") {
    return isBn
      ? {
          user_request: prompt,
          ai_understanding: "আপনি আপনার দৈনন্দিন সময়ের সাথে মানানসই একটি সহজ রুটিন চান।",
          suggested_plan: [
            "সকাল: ঘুম থেকে ওঠার পর এক গ্লাস পানি এবং ৫ মিনিট হালকা স্ট্রেচিং।",
            `কাজের/পড়াশোনার সময় (${stats.busyHours || "সকাল–দুপুর"}): প্রতি ১ ঘণ্টায় ২০ সেকেন্ড চোখের বিশ্রাম।`,
            `রাত (${stats.quietHours || "রাত ১০:৩০"}): ঘুমের আগে স্ক্রিন কমিয়ে শান্ত প্রস্তুতি রিমাইন্ডার।`,
          ],
          safety_note:
            "এটি কেবল সাধারণ রুটিন ধারণা — আপনি নিজের সুবিধামতো এটি সম্পাদনা বা বাতিল করতে পারবেন।",
        }
      : {
          user_request: prompt,
          ai_understanding:
            "You want a calm, editable daily wellness routine tailored around your schedule.",
          suggested_plan: [
            "Morning: Log a glass of water and take a 5-minute gentle stretch after waking.",
            `Work / study block (${stats.busyHours || "daytime"}): Schedule a brief eye-rest & posture break.`,
            `Evening wind-down (${stats.quietHours || "22:30"}): Dim screens and prepare essentials for restful sleep.`,
          ],
          safety_note:
            "General routine suggestion only; edit, save, or dismiss any step as you prefer.",
        };
  }

  if (mode === "PATTERNS") {
    const missingSleep = stats.sleepCount === 0;
    return isBn
      ? {
          user_request: prompt,
          ai_understanding: "আপনার নিজের সংরক্ষিত লগ থেকে অভ্যাসের ধারা বিশ্লেষণ।",
          suggested_plan: [
            `হাইড্রেশন লগ: মোট ${stats.hydrationCount}টি এন্ট্রি পাওয়া গেছে।`,
            missingSleep
              ? "ঘুমের তথ্য এখনও অসম্পূর্ণ — আরও কয়েক রাতের লগ যোগ করলে ধারা স্পষ্ট হবে।"
              : `ঘুমের লগ: ${stats.sleepCount}টি এন্ট্রি (গড় প্রায় ${stats.avgSleepHours} ঘণ্টা)।`,
            `মন ও বিশ্রাম লগ: ${stats.moodCount}টি চেক-ইন; স্নুজ করা রিমাইন্ডার: ${stats.snoozedReminders}টি।`,
          ],
          safety_note:
            "শুধুমাত্র আপনার নিজের লগের ওপর ভিত্তি করে সাধারণ পর্যবেক্ষণ; কোনো চিকিৎসাবিষয়ক নির্ণয় নয়।",
        }
      : {
          user_request: prompt,
          ai_understanding:
            "Pattern summary generated strictly from your recorded wellness logs.",
          suggested_plan: [
            `Hydration entries logged: ${stats.hydrationCount} recorded item(s).`,
            missingSleep
              ? "Sleep pattern data is currently missing — log a few sleep/wake entries to observe consistency."
              : `Sleep logs recorded: ${stats.sleepCount} night(s), averaging ~${stats.avgSleepHours} hrs.`,
            `Mood check-ins recorded: ${stats.moodCount}; snoozed reminders: ${stats.snoozedReminders}.`,
          ],
          safety_note:
            "Grounded only in your recorded logs; states missing information clearly and never infers medical diagnoses.",
        };
  }

  if (mode === "SMART_REMINDER") {
    return {
      user_request: prompt,
      ai_understanding: isBn
        ? "আপনার ব্যস্ত ও নীরব সময়ের বাইরে সুবিধাজনক রিমাইন্ডার সময় প্রস্তাব।"
        : "Suggesting calmer non-urgent reminder windows outside your busy & quiet hours.",
      suggested_plan: isBn
        ? [
            `ব্যস্ত সময় (${stats.busyHours || "09:00-13:00"}) এড়িয়ে দুপুর ১:১৫-এ পানি ও হাঁটার রিমাইন্ডার রাখুন।`,
            `নীরব সময়ের (${stats.quietHours || "23:00-06:30"}) ৩০ মিনিট আগে রাতের বিশ্রাম রিমাইন্ডার নির্ধারণ করুন।`,
            "যেকোনো পরিবর্তন কার্যকর করার আগে আপনার অনুমোদন প্রয়োজন।",
          ]
        : [
            `Move mid-morning hydration break outside busy hours (${stats.busyHours || "09:00-13:00"}) to 13:15.`,
            `Keep wind-down cue 30 minutes before quiet hours (${stats.quietHours || "23:00-06:30"}).`,
            "Review and approve any reminder time changes manually in the Reminders tab.",
          ],
      safety_note: isBn
        ? "আপনি প্রতিটি রিমাইন্ডার পরিবর্তন নিজে অনুমোদন করবেন।"
        : "All reminder adjustments require your explicit approval.",
    };
  }

  if (mode === "DOCTOR_PREP") {
    return {
      user_request: prompt,
      ai_understanding: isBn
        ? "চিকিৎসকের সাথে আলোচনার জন্য আপনার নোট ও লগ গুছিয়ে নেওয়া।"
        : "Organizing your logged wellness notes and questions for an upcoming clinician visit.",
      suggested_plan: isBn
        ? [
            `সাম্প্রতিক ঘুমের সারসংক্ষেপ: ${stats.sleepCount}টি লগ (গড় ${stats.avgSleepHours ?? "তথ্য নেই"} ঘণ্টা)।`,
            `আলোচনার মূল বিষয়: "${prompt}"`,
            "আপনার বর্তমান ওষুধের তালিকা ও ফার্মেসির নির্দেশনা সাথে রাখুন।",
          ]
        : [
            `Sleep context from your logs: ${stats.sleepCount} entry(s), avg ${stats.avgSleepHours ?? "not yet logged"} hrs.`,
            `Your topic/question to discuss: "${prompt}"`,
            "Bring your exact pharmacy-entered medication schedule for your clinician to review.",
          ],
      safety_note: isBn
        ? "চিকিৎসা পরামর্শ বা ওষুধ পরিবর্তনের নির্দেশনা নয় — কেবল ভিজিট প্রস্তুতির সারসংক্ষেপ।"
        : "Visit organization aid only; does not diagnose conditions or advise changing medications.",
    };
  }

  if (mode === "MEAL_IDEAS") {
    return {
      user_request: prompt,
      ai_understanding: isBn
        ? "সহজ, সুষম এবং কোনো ক্যালরি সীমাবদ্ধতাহীন খাবারের ধারণা।"
        : "Simple balanced meal ideas tailored to your preferences without calorie limits.",
      suggested_plan: isBn
        ? [
            "সকাল: ডিম বা ডাল, লাল আটার রুটি/ওটস ও একটি মৌসুমি ফল।",
            "দুপুর: ভাত বা খিচুড়ি, শাকসবজি, ডাল এবং মাছ/মুরগি বা উদ্ভিজ্জ প্রোটিন।",
            "হালকা নাস্তা: মুড়ি-ছোলা, দই অথবা এক মুঠো বাদাম ও পানি।",
          ]
        : [
            "Breakfast idea: Whole-grain oats or flatbread with eggs/lentils and seasonal fruit.",
            "Lunch idea: Balanced plate with rice or grains, mixed vegetables, lentils, and fish/poultry or legumes.",
            "Simple snack: Yogurt, roasted chickpeas, nuts, and plain water.",
          ],
      safety_note: isBn
        ? "সাধারণ খাদ্যশিক্ষা মাত্র; কোনো ওজন কমানো বা কঠোর ডায়েট পরিকল্পনা নয়।"
        : "General food education only — zero calorie targets, body scoring, or restrictive diet plans.",
    };
  }

  return {
    user_request: prompt,
    ai_understanding: isBn
      ? "সাধারণ দৈনন্দিন সুস্থতা বিষয়ক প্রশ্ন।"
      : "General everyday wellness and routine support question.",
    suggested_plan: isBn
      ? [
          "ছোট ও সহজলভ্য অভ্যাস দিয়ে শুরু করুন — যেমন পানি পান, হালকা হাঁটা বা চোখের বিশ্রাম।",
          "প্রতিদিনের অভ্যাসগুলো My Health পাতায় সহজেই লগ ও সম্পাদনা করতে পারবেন।",
          "তীব্র বা উদ্বেগজনক শারীরিক উপসর্গ থাকলে সরাসরি ৯৯৯ বা নিকটস্থ চিকিৎসকের শরণাপন্ন হোন।",
        ]
      : [
          "Start with one small, manageable step today — hydration, a 5-minute stretch, or a gentle screen break.",
          "Record entries in My Health only for the habits you choose; you can edit or delete any log anytime.",
          "If you experience urgent or concerning symptoms, contact local emergency services (999) or a healthcare professional directly.",
        ],
    safety_note: isBn
      ? "সাধারণ শিক্ষামূলক তথ্য মাত্র; এটি চিকিৎসকের বিকল্প বা জরুরি সেবা ব্যবস্থা নয়।"
      : "General educational information only; not a medical diagnosis, prescription, or emergency dispatch service.",
  };
}

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const conversation = await wellnessDb.getConversation(ctx.user.id);
  return NextResponse.json({ conversation });
}

export async function POST(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = coachSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid wellness request." },
        { status: 400 }
      );
    }

    const { mode, prompt, language } = parsed.data;
    const [logs, sleepLogs, moodLogs, reminders, prefs] = await Promise.all([
      wellnessDb.listLogs(ctx.user.id),
      wellnessDb.listSleepLogs(ctx.user.id),
      wellnessDb.listMoodLogs(ctx.user.id),
      wellnessDb.listReminders(ctx.user.id),
      wellnessDb.getPreferences(ctx.user.id),
    ]);

    const avgSleep =
      sleepLogs.length > 0
        ? Math.round(
            (sleepLogs.reduce((s, x) => s + x.duration_hours, 0) /
              sleepLogs.length) *
              10
          ) / 10
        : null;

    const stats = {
      hydrationCount: logs.filter((l) => l.type === "HYDRATION").length,
      sleepCount: sleepLogs.length,
      avgSleepHours: avgSleep,
      moodCount: moodLogs.length,
      snoozedReminders: reminders.filter((r) => Boolean(r.snooze_until)).length,
      busyHours: prefs.busy_hours,
      quietHours: prefs.quiet_hours,
    };

    let structured: NonNullable<WellnessAiMessage["structured"]> | null = null;
    let isDemoMock = false;

    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey) {
      try {
        const ai = new GoogleGenAI({ apiKey });
        const resp = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `Mode: ${mode}\nLanguage: ${language === "bn" ? "Bangla" : "English"}\nUser Request: ${prompt}\nUser Wellness Log Summary: ${JSON.stringify(stats)}`,
                },
              ],
            },
          ],
          config: {
            systemInstruction:
              "You are LifeLine AI's supportive personal wellness coach. Return structured JSON only. Use only the user's actual logs for insights and state clearly when information is missing. Never diagnose conditions, interpret medical images, prescribe treatment, advise changing medication doses, score bodies, recommend calorie restriction, or claim to dispatch emergency services. For urgent symptoms, advise contacting 999 or a qualified healthcare professional.",
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                user_request: { type: Type.STRING },
                ai_understanding: { type: Type.STRING },
                suggested_plan: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                safety_note: { type: Type.STRING },
              },
              required: [
                "user_request",
                "ai_understanding",
                "suggested_plan",
                "safety_note",
              ],
            },
          },
        });
        const parsedJson = structuredCoachResponseSchema.safeParse(
          JSON.parse(resp.text || "{}")
        );
        if (parsedJson.success) {
          structured = parsedJson.data;
        }
      } catch {
        // Fall through cleanly to grounded fallback
      }
    }

    if (!structured) {
      isDemoMock = isDemoMode();
      structured = buildGroundedFallback({ mode, prompt, language, stats });
    }

    const now = new Date().toISOString();
    const userMsg: WellnessAiMessage = {
      id: randomUUID(),
      role: "user",
      mode,
      content: prompt,
      created_at: now,
    };
    const assistantMsg: WellnessAiMessage = {
      id: randomUUID(),
      role: "assistant",
      mode,
      content: structured.suggested_plan.join(" • "),
      structured,
      created_at: now,
    };

    const conversation = await wellnessDb.appendConversationMessages(
      ctx.user.id,
      [userMsg, assistantMsg]
    );

    return NextResponse.json({
      reply: assistantMsg,
      conversation,
      isDemoMock,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Wellness coach error" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await wellnessDb.clearConversation(ctx.user.id);
  return NextResponse.json({ ok: true });
}
