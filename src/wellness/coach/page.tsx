"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Check,
  Loader2,
  Mic,
  Send,
  Sparkles,
  Trash2,
  Volume2,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProviders";
import type { WellnessAiMessage } from "@/types/wellness";

const MODES: { id: WellnessAiMessage["mode"]; label: string; sample: string }[] = [
  {
    id: "COACH",
    label: "Wellness Coach",
    sample: "How can I stay energized gently during study hours?",
  },
  {
    id: "ROUTINE",
    label: "Daily Routine Generator",
    sample: "Help me make a calmer evening routine.",
  },
  {
    id: "PATTERNS",
    label: "Pattern Analyzer",
    sample: "Summarize patterns in my recent hydration and sleep logs.",
  },
  {
    id: "SMART_REMINDER",
    label: "Smart Reminder Planner",
    sample: "Suggest better times for my water and break reminders.",
  },
  {
    id: "DOCTOR_PREP",
    label: "Doctor Visit Prep",
    sample: "Help me organize questions about fatigue and sleep timing for my doctor.",
  },
  {
    id: "MEAL_IDEAS",
    label: "Healthy Meal Ideas",
    sample: "Suggest simple, balanced lunch ideas with rice, lentils, and vegetables.",
  },
];

interface SpeechRecInstance {
  lang: string;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
}

export default function WellnessCoachPage() {
  const { language } = useApp();
  const [mode, setMode] = useState<WellnessAiMessage["mode"]>("COACH");
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<WellnessAiMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>({});
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    const res = await fetch("/api/wellness/coach", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setMessages(d.conversation?.messages ?? []);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void loadHistory();
    });
  }, [loadHistory]);

  const askCoach = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || sending) return;
    setSending(true);
    setStatusMsg(null);
    const res = await fetch("/api/wellness/coach", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode, prompt: prompt.trim(), language }),
    });
    const d = await res.json();
    if (res.ok && d.conversation) {
      setMessages(d.conversation.messages ?? []);
      setPrompt("");
    } else {
      setStatusMsg(d.error || "Unable to reach wellness coach.");
    }
    setSending(false);
  };

  const handleVoiceInput = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecInstance;
      webkitSpeechRecognition?: new () => SpeechRecInstance;
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      setStatusMsg("Browser voice recognition is unsupported here; please type your question.");
      return;
    }
    const r = new Rec();
    r.lang = language === "bn" ? "bn-BD" : "en-US";
    r.onresult = (ev) => {
      const text = ev.results[0]?.[0]?.transcript;
      if (text) setPrompt((prev) => (prev ? `${prev} ${text}` : text));
    };
    r.onerror = () => setStatusMsg("Microphone unavailable or denied.");
    r.start();
  };

  const readAloud = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setStatusMsg("Speech synthesis is unavailable in this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = language === "bn" ? "bn-BD" : "en-US";
    window.speechSynthesis.speak(utter);
  };

  const savePlanAsReminder = async (stepText: string) => {
    const res = await fetch("/api/wellness/reminders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category: "CUSTOM",
        title: stepText.slice(0, 120),
        schedule_time: "20:30",
        frequency: "DAILY",
        family_shared: false,
      }),
    });
    if (res.ok) {
      setStatusMsg("Saved suggestion to your Reminders.");
    }
  };

  return (
    <AppShell title="AI Personal Wellness Coach">
      <div className="space-y-6">
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-teal-400" />
              <h2 className="text-base font-bold">
                AI Wellness Coach, Routine Generator &amp; Visit Prep
              </h2>
            </div>
            <button
              type="button"
              onClick={async () => {
                await fetch("/api/wellness/coach", { method: "DELETE" });
                setMessages([]);
                setStatusMsg("AI conversation history cleared.");
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-color)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--emergency-red)]"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear AI History
            </button>
          </div>

          <p className="text-xs text-[var(--text-secondary)]">
            Supports Bangla &amp; English voice or text. Educational support only — never diagnoses conditions, interprets medical images, or changes medication doses.
          </p>

          <div className="flex flex-wrap gap-2">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMode(m.id);
                  if (!prompt.trim()) setPrompt(m.sample);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  mode === m.id
                    ? "bg-teal-600 text-white"
                    : "border border-[var(--border-color)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <form onSubmit={askCoach} className="flex flex-col gap-2 sm:flex-row">
            <input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask a wellness question, build a calmer evening routine, or prep for a doctor visit..."
              className="flex-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2.5 text-xs"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleVoiceInput}
                title="Voice input"
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-semibold hover:border-[var(--tech-blue)]"
              >
                <Mic className="h-4 w-4 text-[var(--tech-blue)]" /> Voice
              </button>
              <button
                type="submit"
                disabled={sending || !prompt.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tech-blue)] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>Ask Coach</span>
              </button>
            </div>
          </form>

          {statusMsg && (
            <p className="text-xs font-semibold text-teal-400">{statusMsg}</p>
          )}
        </div>

        {/* Structured AI Responses */}
        <div className="space-y-4">
          {messages.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-8 text-center text-xs text-[var(--text-secondary)]">
              Select a mode above and ask your first question (e.g., &quot;Help me make a calmer evening routine.&quot;).
            </div>
          ) : (
            messages
              .filter((m) => !dismissedIds[m.id])
              .map((m) => (
                <div
                  key={m.id}
                  className={`rounded-2xl border p-5 text-xs space-y-3 ${
                    m.role === "user"
                      ? "border-[var(--border-color)] bg-[var(--bg-elevated)]"
                      : "border-teal-500/35 bg-[var(--bg-card)]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold uppercase tracking-wider text-teal-400">
                      {m.role === "user" ? "You" : `AI Coach • ${m.mode}`}
                    </span>
                    {m.role === "assistant" && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => readAloud(m.content)}
                          className="inline-flex items-center gap-1 rounded border border-[var(--border-color)] px-2 py-1 text-[11px] font-semibold"
                        >
                          <Volume2 className="h-3.5 w-3.5 text-[var(--tech-blue)]" /> Read Aloud
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDismissedIds((d) => ({ ...d, [m.id]: true }))
                          }
                          className="rounded border border-[var(--border-color)] px-2 py-1 text-[11px] text-[var(--text-secondary)]"
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>

                  {m.structured ? (
                    <div className="space-y-2">
                      <p>
                        <strong>AI Understanding:</strong>{" "}
                        {m.structured.ai_understanding}
                      </p>
                      <div className="space-y-1.5">
                        <p className="font-bold">Suggested Plan (Editable / Saveable):</p>
                        {m.structured.suggested_plan.map((step, i) => (
                          <div
                            key={i}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--bg-elevated)] px-3 py-2"
                          >
                            <span>{step}</span>
                            <button
                              type="button"
                              onClick={() => void savePlanAsReminder(step)}
                              className="inline-flex items-center gap-1 rounded bg-teal-600/20 px-2 py-0.5 text-[10px] font-bold text-teal-400 hover:bg-teal-600 hover:text-white"
                            >
                              <Check className="h-3 w-3" /> Save as Reminder
                            </button>
                          </div>
                        ))}
                      </div>
                      <p className="rounded-lg border border-[var(--warning-amber)]/30 bg-[var(--warning-amber)]/10 px-3 py-2 text-[11px] text-[var(--warning-amber)]">
                        <strong>Safety Note:</strong> {m.structured.safety_note}
                      </p>
                    </div>
                  ) : (
                    <p>{m.content}</p>
                  )}
                </div>
              ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
