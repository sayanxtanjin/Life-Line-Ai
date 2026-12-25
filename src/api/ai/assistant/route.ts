import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { isDemoMode } from "@/lib/supabase/config";

const assistantSchema = z.object({
  question: z.string().trim().min(2).max(1000),
  language: z.enum(["en", "bn"]).default("en"),
});

function buildDemoAssistantReply(question: string, language: "en" | "bn"): string {
  const q = question.toLowerCase();
  if (language === "bn") {
    if (q.includes("আগুন") || q.includes("fire") || q.includes("ধোঁয়া")) {
      return "[ডেমো এআই সহায়ক] তাৎক্ষণিক বিপদে প্রথমে ৯৯৯-এ কল করুন এবং নিরাপদ দূরত্বে সরে যান। লাইফলাইন এআই-এ 'ছবি দিয়ে রিপোর্ট' বা 'জরুরি রিপোর্ট' ব্যবহার করলে আপনার জিপিএস অবস্থানসহ প্রতিবেদন একযোগে ফায়ার সার্ভিস ও স্বাস্থ্যসেবা স্টেশনে রাউট করা হবে। এটি শুধুমাত্র তথ্যগত সহায়তা, সরাসরি প্রেরণ ব্যবস্থা নয়।";
    }
    return "[ডেমো এআই সহায়ক] জরুরি পরিস্থিতিতে জীবন ঝুঁকিতে থাকলে আগে ৯৯৯-এ কল করুন। লাইফলাইন এআই-এ সাইন ইন ছাড়াই একটি ছবি বা সংক্ষিপ্ত বিবরণ ও ফোন নম্বর দিয়ে রিপোর্ট জমা দেওয়া যায়; এআই প্রাথমিক মাত্রা নির্ণয় করে এবং অনুমোদিত স্টেশনগুলো যাচাই করে।";
  }
  if (q.includes("fire") || q.includes("smoke")) {
    return "[DEMO AI ASSISTANT] If anyone is in immediate danger, call National Helpline 999 first and move safely away from smoke or flames. In LifeLine AI, you can submit a photo or report without signing in—the system locks GPS automatically and routes to both Fire Service and Healthcare stations. This guidance does not replace official emergency dispatch.";
  }
  if (q.includes("image") || q.includes("photo") || q.includes("gps") || q.includes("sign")) {
    return "[DEMO AI ASSISTANT] Anyone can submit a report by clicking 'Report by Image' on the home page or visiting /report—no sign-in is required. Upload 1 clear photo, confirm your callback phone, and high-accuracy GPS (or photo EXIF location) is attached automatically for multi-station routing.";
  }
  return "[DEMO AI ASSISTANT] Call 999 immediately for life-threatening emergencies. To log a tracked incident in LifeLine AI, provide your callback phone, optional photo/voice/text details, and GPS/map location. All AI outputs are preliminary and reviewed by human operators.";
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = assistantSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid question." },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({
        reply: buildDemoAssistantReply(parsed.data.question, parsed.data.language),
        isDemoMock: isDemoMode(),
      });
    }

    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [
        {
          role: "user",
          parts: [{ text: parsed.data.question }],
        },
      ],
      config: {
        systemInstruction: `You are LifeLine AI's Emergency Information Assistant. Answer general questions concisely in ${
          parsed.data.language === "bn" ? "Bangla" : "English"
        } about reporting procedures, multi-station coordination, and safe non-diagnostic precautionary steps. Never diagnose injuries, never claim emergency units were physically dispatched, and always remind users to call 999 in immediate danger.`,
      },
    });

    const text = response.text?.trim();
    return NextResponse.json({
      reply:
        text ||
        buildDemoAssistantReply(parsed.data.question, parsed.data.language),
      isDemoMock: false,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Assistant unavailable" },
      { status: 500 }
    );
  }
}
