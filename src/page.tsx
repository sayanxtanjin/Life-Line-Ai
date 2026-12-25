"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Brain,
  Building2,
  CheckCircle2,
  Compass,
  GitFork,
  Globe,
  ImagePlus,
  Loader2,
  MapPin,
  Mic,
  PhoneCall,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Siren,
  X,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { PublicFooter, PublicHeader } from "@/components/layout/PublicChrome";
import { QuickImageReportModal } from "@/components/reporting/QuickImageReportModal";
import {
  captureHighAccuracyGps,
  reverseGeocodeClient,
} from "@/lib/location/auto-gps";
import { RecipientStatusBadge } from "@/components/ui/Badges";
import type {
  Incident,
  IncidentCategory,
  IncidentStationRoute,
} from "@/types/shurokkha";

interface PublicStats {
  totalIncidents: number;
  awaitingReview: number;
  underReview: number;
  resolvedIncidents: number;
  activeStations: number;
  isDemoData: boolean;
}

const FEATURE_ICONS = [
  Brain,
  Mic,
  GitFork,
  Building2,
  MapPin,
  Globe,
  Radio,
  ShieldCheck,
  BarChart3,
];

export default function HomePage() {
  const { user, dict, systemStatus, language } = useApp();
  const router = useRouter();
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [sosOpen, setSosOpen] = useState(false);
  const [sosCategory, setSosCategory] = useState<IncidentCategory>("MEDICAL");
  const [sosPhone, setSosPhone] = useState("");
  const [sosNotes, setSosNotes] = useState("");
  const [sosCoords, setSosCoords] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [sosGeoMsg, setSosGeoMsg] = useState<string | null>(null);
  const sosCoordsRef = useRef(sosCoords);
  useEffect(() => {
    sosCoordsRef.current = sosCoords;
  }, [sosCoords]);
  const [sosSubmitting, setSosSubmitting] = useState(false);
  const [sosError, setSosError] = useState<string | null>(null);
  const [sosResult, setSosResult] = useState<{
    incident: Incident;
    routes: IncidentStationRoute[];
    manualQueueReason?: string;
    trackingToken: string;
  } | null>(null);

  useEffect(() => {
    fetch("/api/public/stats")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setStats(d);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!sosOpen || sosCoordsRef.current) return;
    let active = true;
    captureHighAccuracyGps(5000).then(async ({ point }) => {
      if (!active || !point || sosCoordsRef.current) return;
      setSosCoords({ lat: point.latitude, lng: point.longitude });
      setSosGeoMsg(null);
      const addr = await reverseGeocodeClient(
        point.latitude,
        point.longitude,
        language
      );
      if (active && addr) {
        setSosNotes((prev) => (prev.trim() ? prev : addr));
      }
    });
    return () => {
      active = false;
    };
  }, [sosOpen, language]);

  const reportHref = "/report";

  const captureSosGps = async () => {
    setSosGeoMsg(dict.report.gpsAcquiring);
    const { point, error } = await captureHighAccuracyGps(8000);
    if (!point) {
      setSosGeoMsg(error || dict.report.gpsUnavailable);
      return;
    }
    setSosCoords({ lat: point.latitude, lng: point.longitude });
    setSosGeoMsg(null);
    const addr = await reverseGeocodeClient(
      point.latitude,
      point.longitude,
      language
    );
    if (addr) {
      setSosNotes((prev) => (prev.trim() ? prev : addr));
    }
  };

  const handleSendSos = async () => {
    if (sosSubmitting) return;
    setSosSubmitting(true);
    setSosError(null);
    try {
      let coords = sosCoordsRef.current;
      let notesToSend = sosNotes.trim();
      if (!coords) {
        const { point } = await captureHighAccuracyGps(1800);
        if (point) {
          coords = { lat: point.latitude, lng: point.longitude };
          setSosCoords(coords);
          if (!notesToSend) {
            const addr = await reverseGeocodeClient(
              point.latitude,
              point.longitude,
              language
            );
            if (addr) {
              notesToSend = addr;
              setSosNotes(addr);
            }
          }
        }
      }

      const res = await fetch("/api/sos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: sosCategory,
          contact_phone: sosPhone.trim() || null,
          notes: notesToSend || undefined,
          original_language: language,
          latitude: coords?.lat ?? null,
          longitude: coords?.lng ?? null,
          idempotency_key: `sos-${Date.now()}`,
          use_demo_ai_simulation:
            !systemStatus.geminiConfigured && systemStatus.demoMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSosError(data.error || "Failed to send SOS signal.");
      } else if (user) {
        setSosOpen(false);
        router.push(`/my-reports/${data.incident.id}`);
      } else {
        setSosResult({
          incident: data.incident,
          routes: data.routes ?? [],
          manualQueueReason: data.manualQueueReason,
          trackingToken: data.trackingToken,
        });
      }
    } catch {
      setSosError("Network error while sending SOS signal.");
    } finally {
      setSosSubmitting(false);
    }
  };

  const refreshSosStatus = async () => {
    if (!sosResult) return;
    const res = await fetch(
      `/api/sos/${sosResult.incident.id}?token=${encodeURIComponent(sosResult.trackingToken)}`,
      { cache: "no-store" }
    );
    if (res.ok) {
      const data = await res.json();
      setSosResult((prev) =>
        prev
          ? {
              ...prev,
              incident: { ...prev.incident, ...data.incident },
              routes: data.routes ?? prev.routes,
            }
          : null
      );
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-main)] text-[var(--text-primary)]">
      <PublicHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="border-b border-[var(--border-color)] bg-[var(--bg-sidebar)]/40 py-16 sm:py-24">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--emergency-red)]/35 bg-[var(--emergency-red)]/10 px-3 py-1 text-xs font-semibold text-[var(--emergency-red)]">
                <Activity className="h-3.5 w-3.5" />
                <span>{dict.brand.badgePill}</span>
              </div>

              <h1 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-5xl">
                {dict.brand.tagline}
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
                {dict.landing.heroSubtitle}
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href={reportHref}
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--emergency-red)] px-6 py-3.5 text-sm font-bold text-white shadow-lg transition hover:opacity-90"
                >
                  <ShieldAlert className="h-4 w-4" />
                  <span>{dict.landing.primaryCta}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => setImageModalOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--tech-blue)]/60 bg-[var(--tech-blue)]/15 px-5 py-3.5 text-sm font-bold text-[var(--tech-blue)] shadow-sm transition hover:bg-[var(--tech-blue)] hover:text-white"
                >
                  <ImagePlus className="h-4 w-4" />
                  <span>{dict.landing.imageReportCta}</span>
                </button>
                <a
                  href="#features"
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-6 py-3.5 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--tech-blue)]"
                >
                  <span>{dict.landing.secondaryCta}</span>
                </a>
                <button
                  type="button"
                  onClick={() => setSosOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl border-2 border-[var(--emergency-red)] bg-[var(--emergency-red)]/15 px-5 py-3.5 text-sm font-extrabold text-[var(--emergency-red)] shadow-sm transition hover:bg-[var(--emergency-red)] hover:text-white"
                >
                  <Siren className="h-4 w-4 animate-pulse" />
                  <span>{dict.landing.sosCta}</span>
                </button>
              </div>
            </div>

            {/* Stitch Command Center + Concentric SOS Showcase Card */}
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--emergency-red)]" />
                  <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    {dict.landing.previewHeader}
                  </span>
                </div>
                <span className="rounded bg-[var(--tech-blue)]/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--tech-blue)]">
                  {dict.landing.previewBadge}
                </span>
              </div>

              {/* Stitch Concentric SOS Ring & Multimodal Quick Actions */}
              <div className="flex flex-col items-center justify-between gap-4 rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] p-4 sm:flex-row">
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setSosOpen(true)}
                    aria-label="Trigger instant SOS dialog"
                    className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-full border border-[var(--emergency-red)]/25 bg-[var(--emergency-red)]/10 transition active:scale-95"
                  >
                    <span className="flex h-16 w-16 flex-col items-center justify-center rounded-full bg-[var(--emergency-red)] text-white shadow-lg">
                      <span className="text-sm font-extrabold tracking-tight">SOS</span>
                      <span className="font-mono text-[9px] opacity-90">ALERT</span>
                    </span>
                  </button>
                  <div>
                    <p className="text-sm font-bold text-[var(--text-primary)]">
                      {dict.landing.sosCta} &amp; {dict.landing.imageReportCta}
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {dict.landing.imageInstantHint}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <Link
                        href="/report"
                        className="inline-flex items-center gap-1 rounded-md border border-[var(--border-color)] bg-[var(--bg-card)] px-2.5 py-1 text-[11px] font-semibold hover:border-[var(--tech-blue)]"
                      >
                        <Mic className="h-3 w-3 text-[var(--tech-blue)]" /> Voice
                      </Link>
                      <button
                        type="button"
                        onClick={() => setImageModalOpen(true)}
                        className="inline-flex items-center gap-1 rounded-md border border-[var(--border-color)] bg-[var(--bg-card)] px-2.5 py-1 text-[11px] font-semibold hover:border-[var(--tech-blue)]"
                      >
                        <ImagePlus className="h-3 w-3 text-[var(--tech-blue)]" /> Photo AI
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] p-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-[var(--text-primary)]">
                      {dict.landing.previewIncidentTitle}
                    </span>
                    <span className="rounded-full bg-[var(--emergency-red)]/15 px-2 py-0.5 text-[10px] font-bold text-[var(--emergency-red)]">
                      {dict.severities.CRITICAL}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    {dict.landing.previewIncidentSub}
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] p-3">
                    <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                      {dict.landing.previewRecipient1Label}
                    </p>
                    <p className="mt-1 text-xs font-bold">
                      {dict.landing.previewRecipient1Name}
                    </p>
                    <span className="mt-2 inline-flex items-center gap-1 rounded bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-400">
                      <CheckCircle2 className="h-3 w-3" /> {dict.statuses.ACKNOWLEDGED}
                    </span>
                  </div>
                  <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] p-3">
                    <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                      {dict.landing.previewRecipient2Label}
                    </p>
                    <p className="mt-1 text-xs font-bold">
                      {dict.landing.previewRecipient2Name}
                    </p>
                    <span className="mt-2 inline-flex items-center gap-1 rounded bg-[var(--tech-blue)]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--tech-blue)]">
                      <AlertTriangle className="h-3 w-3" /> {dict.statuses.DELIVERED}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-[var(--tech-blue)]/30 bg-[var(--tech-blue)]/10 px-3.5 py-2.5 text-xs">
                  <span className="font-medium text-[var(--text-secondary)]">
                    {dict.landing.previewCombinedLabel}
                  </span>
                  <span className="font-bold text-[var(--tech-blue)]">
                    {dict.statuses.AWAITING_MULTI_STATION_REVIEW}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Live Database Stats */}
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">{dict.landing.statsTitle}</h2>
            {stats?.isDemoData && (
              <span className="rounded-full border border-[var(--warning-amber)]/40 bg-[var(--warning-amber)]/10 px-3 py-0.5 text-xs font-semibold text-[var(--warning-amber)]">
                {dict.landing.demoCountsBadge}
              </span>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: dict.landing.totalIncidents, value: stats?.totalIncidents ?? "—" },
              { label: dict.landing.awaitingReview, value: stats?.awaitingReview ?? "—" },
              { label: dict.landing.underReview, value: stats?.underReview ?? "—" },
              { label: dict.landing.resolvedIncidents, value: stats?.resolvedIncidents ?? "—" },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm"
              >
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  {item.label}
                </p>
                <p className="mt-2 font-mono text-3xl font-extrabold tabular-nums text-[var(--text-primary)]">
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Incident Visual Scenarios */}
        <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold">{dict.landing.scenariosTitle}</h2>
              <p className="mt-1.5 max-w-2xl text-xs text-[var(--text-secondary)] sm:text-sm">
                {dict.landing.scenariosSubtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setImageModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--tech-blue)]/40 bg-[var(--tech-blue)]/10 px-4 py-2 text-xs font-bold text-[var(--tech-blue)] transition hover:bg-[var(--tech-blue)] hover:text-white"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              <span>{dict.landing.imageReportCta} →</span>
            </button>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {dict.landing.scenarios.map((sc) => (
              <div
                key={sc.image}
                className="group overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] shadow-sm transition hover:border-[var(--tech-blue)]/60"
              >
                <div className="relative h-48 w-full overflow-hidden bg-[var(--bg-elevated)]">
                  <Image
                    src={sc.image}
                    alt={sc.title}
                    fill
                    className="object-cover transition duration-300 group-hover:scale-105"
                  />
                  <span className="absolute left-3 top-3 rounded-md bg-black/75 px-2.5 py-1 text-[10px] font-bold tracking-wider text-white backdrop-blur">
                    {sc.badge}
                  </span>
                </div>
                <div className="p-5">
                  <h3 className="text-base font-bold">{sc.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {sc.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          className="border-y border-[var(--border-color)] bg-[var(--bg-sidebar)]/40 py-16"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <h2 className="text-2xl font-bold">{dict.landing.howItWorksTitle}</h2>
            <div className="mt-8 grid gap-5 md:grid-cols-5">
              {dict.landing.steps.map((s) => (
                <div
                  key={s.num}
                  className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4"
                >
                  <span className="text-xs font-extrabold text-[var(--tech-blue)]">
                    {dict.landing.stepLabel} {s.num}
                  </span>
                  <h3 className="mt-2 text-sm font-bold">{s.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {s.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <h2 className="text-2xl font-bold">{dict.landing.featuresTitle}</h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {dict.landing.features.map((f, idx) => {
              const Icon = FEATURE_ICONS[idx] ?? ShieldCheck;
              return (
                <div
                  key={f.title}
                  className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5"
                >
                  <div className="inline-flex rounded-lg bg-[var(--tech-blue)]/15 p-2.5 text-[var(--tech-blue)]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-3 text-base font-bold">{f.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {f.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* FAQ */}
        <section className="border-t border-[var(--border-color)] bg-[var(--bg-sidebar)]/40 py-14">
          <div className="mx-auto max-w-4xl px-4 sm:px-6">
            <h2 className="text-2xl font-bold">{dict.landing.faqTitle}</h2>
            <div className="mt-6 space-y-4">
              {dict.landing.faqs.map((item) => (
                <div
                  key={item.q}
                  className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5"
                >
                  <h3 className="text-sm font-bold">{item.q}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {item.a}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />

      {sosOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sos-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[var(--emergency-red)]/50 bg-[var(--bg-card)] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[var(--border-color)] pb-4">
              <div className="flex items-center gap-2.5">
                <div className="rounded-lg bg-[var(--emergency-red)]/15 p-2 text-[var(--emergency-red)]">
                  <Siren className="h-5 w-5" />
                </div>
                <h2 id="sos-modal-title" className="text-lg font-extrabold">
                  {dict.landing.sosModalTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSosOpen(false)}
                aria-label={dict.landing.sosClose}
                className="rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">
              {dict.landing.sosModalSubtitle}
            </p>

            <a
              href="tel:999"
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--emergency-red)] px-4 py-3 text-sm font-bold text-white hover:opacity-90"
            >
              <PhoneCall className="h-4 w-4" />
              <span>{dict.landing.sosCall999}</span>
            </a>

            {sosResult ? (
              <div className="mt-5 space-y-3 border-t border-[var(--border-color)] pt-4">
                <div className="flex items-start gap-2 rounded-xl border border-[var(--success-green)]/40 bg-[var(--success-green)]/10 p-3 text-xs">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success-green)]" />
                  <div>
                    <p className="font-bold">
                      {dict.landing.sosSentTitle}{" "}
                      {sosResult.incident.incident_number}
                    </p>
                    <p className="mt-0.5 text-[var(--text-secondary)]">
                      {dict.report.overallStatusLabel}{" "}
                      <strong>
                        {(dict.statuses as Record<string, string>)[
                          sosResult.incident.overall_status
                        ] ?? sosResult.incident.overall_status.replace(/_/g, " ")}
                      </strong>
                    </p>
                  </div>
                </div>

                {sosResult.manualQueueReason && (
                  <p className="rounded-lg border border-[var(--warning-amber)]/40 bg-[var(--warning-amber)]/10 p-2.5 text-xs text-[var(--warning-amber)]">
                    {sosResult.manualQueueReason}
                  </p>
                )}

                {sosResult.routes.length > 0 && (
                  <div className="space-y-2">
                    {sosResult.routes.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] p-2.5 text-xs"
                      >
                        <span className="font-semibold">
                          {r.station?.station_name || r.station_id}
                        </span>
                        <RecipientStatusBadge status={r.recipient_status} />
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={refreshSosStatus}
                    className="flex-1 rounded-lg bg-[var(--tech-blue)] py-2 text-xs font-semibold text-white"
                  >
                    {dict.landing.sosRefreshStatus}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSosResult(null);
                      setSosNotes("");
                      setSosPhone("");
                    }}
                    className="flex-1 rounded-lg border border-[var(--border-color)] py-2 text-xs font-semibold"
                  >
                    {dict.landing.sosSendAnother}
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-5 space-y-3 border-t border-[var(--border-color)] pt-4">
                <p className="text-[11px] font-semibold text-[var(--tech-blue)]">
                  {dict.landing.sosInstantHint}
                </p>
                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    {dict.landing.sosCategoryLabel}
                  </label>
                  <select
                    value={sosCategory}
                    onChange={(e) =>
                      setSosCategory(e.target.value as IncidentCategory)
                    }
                    className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                  >
                    <option value="MEDICAL">{dict.categories.MEDICAL}</option>
                    <option value="FIRE">{dict.categories.FIRE}</option>
                    <option value="ROAD_ACCIDENT">{dict.categories.ROAD_ACCIDENT}</option>
                    <option value="FLOOD">{dict.categories.FLOOD}</option>
                    <option value="RESCUE">{dict.categories.RESCUE}</option>
                    <option value="ENVIRONMENTAL">{dict.categories.ENVIRONMENTAL}</option>
                    <option value="PUBLIC_SAFETY">{dict.categories.PUBLIC_SAFETY}</option>
                    <option value="OTHER">{dict.categories.OTHER}</option>
                  </select>
                </div>

                <input
                  type="tel"
                  value={sosPhone}
                  onChange={(e) => setSosPhone(e.target.value)}
                  placeholder={dict.landing.sosPhonePlaceholder}
                  className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                />

                <textarea
                  rows={2}
                  value={sosNotes}
                  onChange={(e) => setSosNotes(e.target.value)}
                  placeholder={dict.landing.sosNotesPlaceholder}
                  className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] p-2.5 text-xs"
                />

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={captureSosGps}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold hover:border-[var(--tech-blue)]"
                  >
                    <Compass className="h-3.5 w-3.5 text-[var(--tech-blue)]" />
                    <span>{dict.landing.sosLocationBtn}</span>
                  </button>
                  {sosCoords && (
                    <span className="text-[11px] font-semibold text-[var(--success-green)]">
                      {dict.landing.sosLocationCaptured} {sosCoords.lat},{" "}
                      {sosCoords.lng}
                    </span>
                  )}
                  {sosGeoMsg && (
                    <span className="text-[11px] text-[var(--warning-amber)]">
                      {sosGeoMsg}
                    </span>
                  )}
                </div>

                {sosError && (
                  <p className="text-xs text-[var(--emergency-red)]">{sosError}</p>
                )}

                <button
                  type="button"
                  disabled={sosSubmitting}
                  onClick={handleSendSos}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--tech-blue)] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50"
                >
                  {sosSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ShieldAlert className="h-4 w-4" />
                  )}
                  <span>
                    {sosSubmitting ? dict.landing.sosSending : dict.landing.sosSendBtn}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <QuickImageReportModal
        open={imageModalOpen}
        onClose={() => setImageModalOpen(false)}
      />
    </div>
  );
}
