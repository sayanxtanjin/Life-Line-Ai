"use client";

import React, { useState } from "react";
import { PublicFooter, PublicHeader } from "@/components/layout/PublicChrome";
import { useApp } from "@/components/providers/AppProviders";
import { CheckCircle2, Send } from "lucide-react";

export default function ContactPage() {
  const { dict } = useApp();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentId, setSentId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, subject, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to send message");
      } else {
        setSentId(data.id);
        setName("");
        setEmail("");
        setSubject("");
        setMessage("");
      }
    } catch {
      setError("Network error while sending message");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-main)] text-[var(--text-primary)]">
      <PublicHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-14 sm:px-6">
        <h1 className="text-3xl font-extrabold">{dict.contact.title}</h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          {dict.contact.subtitle}
        </p>

        <form
          onSubmit={handleSubmit}
          className="mt-8 space-y-4 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6"
        >
          {sentId && (
            <div className="flex items-center gap-2 rounded-lg border border-[var(--success-green)]/40 bg-[var(--success-green)]/10 p-3 text-xs font-medium text-[var(--success-green)]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                {dict.contact.sentNotice} {sentId.slice(0, 8)}).
              </span>
            </div>
          )}
          {error && (
            <div className="rounded-lg border border-[var(--emergency-red)]/40 bg-[var(--emergency-red)]/10 p-3 text-xs text-[var(--emergency-red)]">
              {error}
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {dict.contact.nameLabel}
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {dict.contact.emailLabel}
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {dict.contact.subjectLabel}
            </label>
            <input
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {dict.contact.messageLabel}
            </label>
            <textarea
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--tech-blue)] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            <span>{submitting ? dict.contact.sending : dict.contact.sendBtn}</span>
          </button>
        </form>
      </main>
      <PublicFooter />
    </div>
  );
}
