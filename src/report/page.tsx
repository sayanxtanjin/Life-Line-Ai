"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  AlertCircle,
  Brain,
  CheckCircle2,
  Compass,
  ImagePlus,
  Loader2,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PublicFooter, PublicHeader } from "@/components/layout/PublicChrome";
import { useApp } from "@/components/providers/AppProviders";
import {
  captureHighAccuracyGps,
  reverseGeocodeClient,
} from "@/lib/location/auto-gps";
import {
  INCIDENT_CATEGORIES,
  type Incident,
  type IncidentCategory,
  type IncidentStationRoute,
} from "@/types/shurokkha";
import { RecipientStatusBadge } from "@/components/ui/Badges";

const LocationPickerMap = dynamic(
  () => import("@/components/maps/LocationPickerMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 items-center justify-center rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] text-xs text-[var(--text-secondary)]">
        Loading interactive map...
      </div>
    ),
  }
);

interface UploadedAttachment {
  id: string;
  filename: string;
  url: string;
  file_size: number;
  upload_token?: string;
}

interface ImageAiAssessment {
  is_emergency_incident: boolean;
  category: IncidentCategory;
  urgency_tier: "NORMAL" | "MEDIUM" | "CRITICAL" | "UNKNOWN";
  severity: string;
  summary: string;
  visible_observations: string[];
  reported_risks: string[];
  recommended_actions: string[];
  isDemoMock?: boolean;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export default function ReportEmergencyPage() {
  const { user, dict, systemStatus, language } = useApp();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<IncidentCategory>("FIRE");
  const [reportLang, setReportLang] = useState<"en" | "bn">(language);
  const [contactPhone, setContactPhone] = useState(user?.phone || "");
  const [isAnonymous, setIsAnonymous] = useState(false);

  // Location state (auto-captures GPS when auto-GPS consent is checked, never overwrites manual edits)
  const [locationConsent, setLocationConsent] = useState(true);
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [locationDescription, setLocationDescription] = useState("");
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const latRef = useRef<number | null>(null);
  const lngRef = useRef<number | null>(null);
  useEffect(() => {
    latRef.current = latitude;
    lngRef.current = longitude;
  }, [latitude, longitude]);

  // Voice recording & transcription state
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [voiceTranscript, setVoiceTranscript] = useState("");
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Image uploads & single-image AI triage
  const [attachments, setAttachments] = useState<UploadedAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [failedFile, setFailedFile] = useState<File | null>(null);
  const [analyzingImage, setAnalyzingImage] = useState(false);
  const [imageAiResult, setImageAiResult] = useState<ImageAiAssessment | null>(null);
  const [imageAiError, setImageAiError] = useState<string | null>(null);

  // Submission & Demo AI simulation option
  const [useDemoAiSim, setUseDemoAiSim] = useState(
    !systemStatus.geminiConfigured && systemStatus.demoMode
  );
  const [idempotencyKey] = useState(
    () => `rep-${crypto.randomUUID()}`
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    incident: Incident;
    routes: IncidentStationRoute[];
    manualQueueReason?: string;
    trackingToken?: string;
  } | null>(null);

  useEffect(() => {
    if (!locationConsent || latRef.current !== null || lngRef.current !== null) {
      return;
    }
    let active = true;
    captureHighAccuracyGps(5000).then(async ({ point }) => {
      if (!active || !point) return;
      if (latRef.current !== null || lngRef.current !== null) return;
      setLatitude(point.latitude);
      setLongitude(point.longitude);
      setGeoStatus(
        `${dict.report.gpsLocked} ${point.latitude}, ${point.longitude}${point.accuracyMeters ? ` (±${point.accuracyMeters}m)` : ""}`
      );
      const addr = await reverseGeocodeClient(
        point.latitude,
        point.longitude,
        reportLang
      );
      if (active && addr) {
        setLocationDescription((prev) => (prev.trim() ? prev : addr));
      }
    });
    return () => {
      active = false;
    };
  }, [locationConsent, reportLang, dict.report.gpsLocked]);

  const handleGetLocation = async () => {
    if (!locationConsent) {
      setGeoStatus("Please check auto-GPS consent before accessing device GPS.");
      return;
    }
    setGeoStatus(dict.report.gpsAcquiring);
    const { point, error } = await captureHighAccuracyGps(10000);
    if (!point) {
      setGeoStatus(
        error
          ? `Location unavailable (${error}). Select manually on map.`
          : dict.report.gpsUnavailable
      );
      return;
    }
    setLatitude(point.latitude);
    setLongitude(point.longitude);
    setGeoStatus(
      `${dict.report.gpsLocked} ${point.latitude}, ${point.longitude}${point.accuracyMeters ? ` (±${point.accuracyMeters}m)` : ""}`
    );
    const addr = await reverseGeocodeClient(
      point.latitude,
      point.longitude,
      reportLang
    );
    if (addr) {
      setLocationDescription((prev) => (prev.trim() ? prev : addr));
    }
  };

  const handleStartVoice = () => {
    setVoiceError(null);
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceError(
        "Voice speech recognition is not supported in this browser. Please type your emergency description manually."
      );
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = reportLang === "bn" ? "bn-BD" : "en-US";
      rec.continuous = true;
      rec.interimResults = true;

      rec.onresult = (event) => {
        let text = "";
        for (let i = 0; i < event.results.length; i++) {
          text += event.results[i][0].transcript + " ";
        }
        setVoiceTranscript(text.trim());
      };
      rec.onerror = (ev) => {
        setVoiceError(`Voice input error: ${ev.error}`);
        stopVoice();
      };
      rec.onend = () => {
        setIsRecording(false);
        if (timerRef.current) clearInterval(timerRef.current);
      };

      rec.start();
      recognitionRef.current = rec;
      setIsRecording(true);
      setRecordSeconds(0);
      timerRef.current = setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      setVoiceError(
        err instanceof Error ? err.message : "Could not start microphone."
      );
    }
  };

  const stopVoice = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setIsRecording(false);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const runSingleImageAi = async (att: UploadedAttachment) => {
    setAnalyzingImage(true);
    setImageAiError(null);
    try {
      const res = await fetch("/api/ai/analyze-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attachment_id: att.id,
          upload_token: att.upload_token,
          category_hint: category,
          original_language: reportLang,
          use_demo_ai_simulation: useDemoAiSim,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setImageAiError(data.error || "Image AI check unavailable.");
      } else {
        if (data.assessment) {
          setImageAiResult({
            ...data.assessment,
            isDemoMock: data.isDemoMock,
          });
          if (
            data.assessment.category &&
            data.assessment.category !== "UNKNOWN"
          ) {
            setCategory(data.assessment.category);
          }
        }
        if (
          data.photo_gps &&
          latRef.current === null &&
          lngRef.current === null
        ) {
          setLatitude(data.photo_gps.latitude);
          setLongitude(data.photo_gps.longitude);
          setGeoStatus(
            `${dict.report.photoExifGpsUsed} ${data.photo_gps.latitude}, ${data.photo_gps.longitude}`
          );
          if (data.photo_gps.address) {
            setLocationDescription((prev) =>
              prev.trim() ? prev : data.photo_gps.address
            );
          }
        }
      }
    } catch {
      setImageAiError("Network error while analyzing image.");
    } finally {
      setAnalyzingImage(false);
    }
  };

  const uploadSingleFile = async (file: File) => {
    setUploadError(null);
    setFailedFile(null);

    const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      setUploadError("Invalid file type. Allowed: JPEG, JPG, PNG, WebP.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError("File exceeds 10 MB limit.");
      return;
    }
    if (attachments.length >= 5) {
      setUploadError("Maximum 5 attachments allowed per report.");
      return;
    }

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/uploads", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.error || "Upload failed");
        setFailedFile(file);
      } else {
        setAttachments((prev) => [...prev, data.attachment]);
        void runSingleImageAi(data.attachment);
      }
    } catch {
      setUploadError("Network error during upload");
      setFailedFile(file);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitError(null);
    setSubmitting(true);

    try {
      let submitLat = latRef.current;
      let submitLng = lngRef.current;
      let submitLocDesc = locationDescription.trim();

      if (locationConsent && submitLat === null && submitLng === null) {
        const { point } = await captureHighAccuracyGps(1800);
        if (point && latRef.current === null && lngRef.current === null) {
          submitLat = point.latitude;
          submitLng = point.longitude;
          setLatitude(submitLat);
          setLongitude(submitLng);
          if (!submitLocDesc) {
            const addr = await reverseGeocodeClient(
              submitLat,
              submitLng,
              reportLang
            );
            if (addr) {
              submitLocDesc = addr;
              setLocationDescription(addr);
            }
          }
        }
      }

      const res = await fetch("/api/incidents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim() || undefined,
          description: description.trim(),
          category,
          original_language: reportLang,
          latitude: submitLat,
          longitude: submitLng,
          location_description: submitLocDesc || null,
          voice_transcript: voiceTranscript.trim() || null,
          contact_phone: contactPhone.trim() || null,
          is_anonymous: isAnonymous,
          idempotency_key: idempotencyKey,
          is_demo: systemStatus.demoMode,
          use_demo_ai_simulation: useDemoAiSim,
          attachment_ids: attachments.map((a) => a.id),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || "Failed to submit incident");
      } else {
        setSubmittedResult({
          incident: data.incident,
          routes: data.routes ?? [],
          manualQueueReason: data.manualQueueReason,
          trackingToken: data.trackingToken,
        });
      }
    } catch {
      setSubmitError(
        "Network failure while submitting report. Your entered text is preserved — please retry."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const refreshPublicStatus = async () => {
    if (!submittedResult?.trackingToken) return;
    const res = await fetch(
      `/api/sos/${submittedResult.incident.id}?token=${encodeURIComponent(submittedResult.trackingToken)}`,
      { cache: "no-store" }
    );
    if (res.ok) {
      const data = await res.json();
      setSubmittedResult((prev) =>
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

  const wrapPage = (pageTitle: string, node: React.ReactNode) => {
    if (user) {
      return <AppShell title={pageTitle}>{node}</AppShell>;
    }
    return (
      <div className="flex min-h-screen flex-col bg-[var(--bg-main)] text-[var(--text-primary)]">
        <PublicHeader />
        <main className="mx-auto w-full max-w-5xl flex-1 p-4 sm:p-6">
          {node}
        </main>
        <PublicFooter />
      </div>
    );
  };

  if (submittedResult) {
    const { incident, routes, manualQueueReason, trackingToken } = submittedResult;
    return wrapPage(
      "Report Confirmation",
      <div className="mx-auto max-w-3xl space-y-6">
          <div className="rounded-2xl border border-[var(--success-green)]/40 bg-[var(--bg-card)] p-6">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-[var(--success-green)]" />
              <div>
                <h2 className="text-xl font-bold">
                  Emergency Report Recorded: {incident.incident_number}
                </h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Overall Status:{" "}
                  <strong className="text-[var(--text-primary)]">
                    {incident.overall_status.replace(/_/g, " ")}
                  </strong>
                  {" • "}AI Analysis:{" "}
                  <strong className="text-[var(--text-primary)]">
                    {incident.ai_analysis_status}
                  </strong>
                  {" • "}Urgency:{" "}
                  <strong className="text-[var(--text-primary)]">
                    {incident.severity === "CRITICAL" || incident.severity === "HIGH"
                      ? dict.report.urgencyCritical
                      : incident.severity === "MEDIUM"
                        ? dict.report.urgencyMedium
                        : incident.severity === "LOW"
                          ? dict.report.urgencyNormal
                          : dict.report.urgencyUnknown}
                  </strong>
                  {incident.ai_is_demo_mock && " (Demo Simulation)"}
                </p>
              </div>
            </div>

            {incident.ai_summary && (
              <div className="mt-4 rounded-xl border border-[var(--tech-blue)]/30 bg-[var(--tech-blue)]/10 p-3.5 text-xs">
                <p className="font-bold text-[var(--tech-blue)]">
                  {dict.report.aiImageCardTitle}
                </p>
                <p className="mt-1 text-[var(--text-primary)]">{incident.ai_summary}</p>
              </div>
            )}

            {incident.ai_error && (
              <div className="mt-4 rounded-xl border border-[var(--warning-amber)]/40 bg-[var(--warning-amber)]/10 p-3 text-xs text-[var(--warning-amber)]">
                <strong>AI Notice:</strong> {incident.ai_error}
              </div>
            )}

            {manualQueueReason && (
              <div className="mt-4 rounded-xl border border-[var(--warning-amber)]/40 bg-[var(--warning-amber)]/10 p-3 text-xs text-[var(--warning-amber)]">
                <strong>Routing Queue Notice:</strong> {manualQueueReason}
              </div>
            )}

            <div className="mt-5">
              <h3 className="text-sm font-bold">
                Station Routing Recipients ({routes.length})
              </h3>
              {routes.length === 0 ? (
                <p className="mt-2 text-xs text-[var(--text-secondary)]">
                  No automatic station matched — queued for administrator manual routing.
                </p>
              ) : (
                <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                  {routes.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold">
                          {r.station?.station_name || r.station_id}
                        </span>
                        <RecipientStatusBadge status={r.recipient_status} />
                      </div>
                      <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                        {r.routing_reason}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              {user ? (
                <>
                  <Link
                    href={`/my-reports/${incident.id}`}
                    className="rounded-lg bg-[var(--tech-blue)] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Track Report Progress →
                  </Link>
                  <Link
                    href="/dashboard"
                    className="rounded-lg border border-[var(--border-color)] px-4 py-2 text-xs font-semibold"
                  >
                    Back to Dashboard
                  </Link>
                </>
              ) : (
                <>
                  {trackingToken && (
                    <button
                      type="button"
                      onClick={refreshPublicStatus}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tech-blue)] px-4 py-2 text-xs font-semibold text-white"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Refresh Live Status
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSubmittedResult(null);
                      setDescription("");
                      setTitle("");
                      setAttachments([]);
                    }}
                    className="rounded-lg border border-[var(--border-color)] px-4 py-2 text-xs font-semibold"
                  >
                    Submit Another Report
                  </button>
                  <Link
                    href="/"
                    className="rounded-lg border border-[var(--border-color)] px-4 py-2 text-xs font-semibold"
                  >
                    Back to Home
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
    );
  }

  return wrapPage(
    dict.report.title,
    <div className="mx-auto max-w-4xl space-y-5">
        {!user && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--success-green)]/40 bg-[var(--success-green)]/10 px-4 py-3 text-xs text-[var(--text-primary)]">
            <div className="flex items-center gap-2 font-semibold text-[var(--success-green)]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{dict.report.noLoginBanner}</span>
            </div>
            <a
              href="#image-upload"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tech-blue)] px-3 py-1.5 font-bold text-white hover:opacity-90"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              <span>{dict.landing.imageReportCta}</span>
            </a>
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
            <h2 className="text-lg font-bold">{dict.report.title}</h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {dict.report.subtitle}
            </p>

            {submitError && (
              <div className="mt-4 flex items-center gap-2 rounded-lg border border-[var(--emergency-red)]/40 bg-[var(--emergency-red)]/10 p-3 text-xs text-[var(--emergency-red)]">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="category" className="mb-1 block text-xs font-semibold">
                  {dict.report.categoryLabel}
                </label>
                <select
                  id="category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as IncidentCategory)}
                  className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
                >
                  {INCIDENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {dict.categories[c]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="report_lang" className="mb-1 block text-xs font-semibold">
                  {dict.report.reportLanguageLabel}
                </label>
                <select
                  id="report_lang"
                  value={reportLang}
                  onChange={(e) => setReportLang(e.target.value as "en" | "bn")}
                  className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
                >
                  <option value="en">English</option>
                  <option value="bn">বাংলা (Bangla)</option>
                </select>
              </div>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="inc_title" className="mb-1 block text-xs font-semibold">
                  {dict.report.headlineLabel}
                </label>
                <input
                  id="inc_title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={dict.report.headlinePlaceholder}
                  className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="contact_phone" className="mb-1 block text-xs font-semibold">
                  {dict.report.phoneLabel}
                </label>
                <input
                  id="contact_phone"
                  type="tel"
                  required
                  minLength={6}
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+880-17XX-XXXXXX"
                  className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-4">
              <label htmlFor="description" className="mb-1 block text-xs font-semibold">
                {dict.report.descriptionLabel}
              </label>
              <textarea
                id="description"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={dict.report.descriptionPlaceholder}
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              />
            </div>

            <label className="mt-3 inline-flex items-center gap-2 text-xs text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
              />
              <span>
                Submit anonymously (hide my name from station/responder summaries; abuse-prevention controls apply)
              </span>
            </label>
          </div>

          {/* Voice Input Section */}
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold">{dict.report.voiceTitle}</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  {dict.report.voiceHint}
                </p>
              </div>
              {!isRecording ? (
                <button
                  type="button"
                  onClick={handleStartVoice}
                  className="inline-flex items-center gap-2 rounded-lg border border-[var(--tech-blue)] bg-[var(--tech-blue)]/10 px-3.5 py-2 text-xs font-semibold text-[var(--tech-blue)]"
                >
                  <Mic className="h-4 w-4" />
                  <span>{dict.report.startRecording}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopVoice}
                  className="inline-flex items-center gap-2 rounded-lg bg-[var(--emergency-red)] px-3.5 py-2 text-xs font-semibold text-white"
                >
                  <MicOff className="h-4 w-4" />
                  <span>
                    {dict.report.stopRecording} ({recordSeconds}s)
                  </span>
                </button>
              )}
            </div>

            {voiceError && (
              <p className="mt-3 rounded-lg border border-[var(--warning-amber)]/40 bg-[var(--warning-amber)]/10 p-2.5 text-xs text-[var(--warning-amber)]">
                {voiceError}
              </p>
            )}

            <div className="mt-3">
              <label htmlFor="voice_transcript" className="mb-1 block text-xs font-semibold">
                {dict.report.voiceTranscriptLabel}
              </label>
              <textarea
                id="voice_transcript"
                rows={2}
                value={voiceTranscript}
                onChange={(e) => setVoiceTranscript(e.target.value)}
                placeholder={dict.report.voiceTranscriptPlaceholder}
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
              />
            </div>
          </div>

          {/* Image Upload & Single-Image AI Assessment Section */}
          <div
            id="image-upload"
            className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6"
          >
            <h3 className="text-sm font-bold">{dict.report.uploadTitle}</h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {dict.report.uploadImageHint}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-[var(--tech-blue)] bg-[var(--tech-blue)]/5 px-4 py-2.5 text-xs font-semibold text-[var(--tech-blue)] hover:bg-[var(--tech-blue)]/10">
                <ImagePlus className="h-4 w-4" />
                <span>{uploading ? dict.report.uploading : dict.report.selectImage}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  disabled={uploading}
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) uploadSingleFile(f);
                    e.target.value = "";
                  }}
                />
              </label>

              {failedFile && (
                <button
                  type="button"
                  onClick={() => uploadSingleFile(failedFile)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--warning-amber)] px-3 py-1.5 text-xs font-semibold text-[var(--warning-amber)]"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Retry Upload
                </button>
              )}
            </div>

            {uploadError && (
              <p className="mt-2 text-xs text-[var(--emergency-red)]">{uploadError}</p>
            )}

            {analyzingImage && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-[var(--tech-blue)]/30 bg-[var(--tech-blue)]/10 p-3 text-xs font-semibold text-[var(--tech-blue)]">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{dict.report.analyzingImage}</span>
              </div>
            )}

            {imageAiError && (
              <p className="mt-3 rounded-lg border border-[var(--warning-amber)]/40 bg-[var(--warning-amber)]/10 p-2.5 text-xs text-[var(--warning-amber)]">
                {imageAiError}
              </p>
            )}

            {imageAiResult && (
              <div className="mt-4 rounded-xl border border-[var(--tech-blue)]/40 bg-[var(--bg-elevated)] p-4 text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold">
                    <Brain className="h-4 w-4 text-[var(--tech-blue)]" />
                    <span>{dict.report.aiImageCardTitle}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        imageAiResult.is_emergency_incident
                          ? "bg-[var(--success-green)]/15 text-[var(--success-green)]"
                          : "bg-[var(--warning-amber)]/15 text-[var(--warning-amber)]"
                      }`}
                    >
                      {imageAiResult.is_emergency_incident
                        ? dict.report.incidentDetected
                        : dict.report.incidentUnclear}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                        imageAiResult.urgency_tier === "CRITICAL"
                          ? "bg-[var(--emergency-red)]/15 text-[var(--emergency-red)]"
                          : imageAiResult.urgency_tier === "MEDIUM"
                            ? "bg-[var(--warning-amber)]/15 text-[var(--warning-amber)]"
                            : imageAiResult.urgency_tier === "NORMAL"
                              ? "bg-[var(--tech-blue)]/15 text-[var(--tech-blue)]"
                              : "bg-[var(--unknown-gray)]/15 text-[var(--text-secondary)]"
                      }`}
                    >
                      {dict.report.aiUrgencyLabel}{" "}
                      {imageAiResult.urgency_tier === "CRITICAL"
                        ? dict.report.urgencyCritical
                        : imageAiResult.urgency_tier === "MEDIUM"
                          ? dict.report.urgencyMedium
                          : imageAiResult.urgency_tier === "NORMAL"
                            ? dict.report.urgencyNormal
                            : dict.report.urgencyUnknown}
                    </span>
                  </div>
                </div>
                <p className="text-[var(--text-primary)]">{imageAiResult.summary}</p>
                {imageAiResult.visible_observations.length > 0 && (
                  <ul className="list-disc pl-4 text-[var(--text-secondary)]">
                    {imageAiResult.visible_observations.map((obs, idx) => (
                      <li key={idx}>{obs}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {attachments.length > 0 && (
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="relative overflow-hidden rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] p-2"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={att.url}
                      alt={att.filename}
                      className="h-28 w-full rounded-lg object-cover"
                    />
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px]">
                      <span className="truncate">{att.filename}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((prev) =>
                            prev.filter((x) => x.id !== att.id)
                          )
                        }
                        aria-label={`Remove ${att.filename}`}
                        className="text-[var(--emergency-red)] hover:opacity-80"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Location Section */}
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6">
            <h3 className="text-sm font-bold">{dict.report.locationLabel}</h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {dict.report.pickOnMap}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={locationConsent}
                  onChange={(e) => setLocationConsent(e.target.checked)}
                />
                <span>{dict.report.gpsConsentText}</span>
              </label>
              <button
                type="button"
                onClick={handleGetLocation}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold hover:border-[var(--tech-blue)]"
              >
                <Compass className="h-3.5 w-3.5 text-[var(--tech-blue)]" />
                <span>{dict.report.useGps}</span>
              </button>
            </div>

            {geoStatus && (
              <p className="mt-2 text-xs text-[var(--tech-blue)]">{geoStatus}</p>
            )}

            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-1">
                <label htmlFor="lat" className="mb-1 block text-xs font-semibold">
                  {dict.report.latitude}
                </label>
                <input
                  id="lat"
                  type="number"
                  step="any"
                  value={latitude ?? ""}
                  onChange={(e) =>
                    setLatitude(e.target.value ? Number(e.target.value) : null)
                  }
                  placeholder="e.g. 23.7335"
                  className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                />
              </div>
              <div className="sm:col-span-1">
                <label htmlFor="lng" className="mb-1 block text-xs font-semibold">
                  {dict.report.longitude}
                </label>
                <input
                  id="lng"
                  type="number"
                  step="any"
                  value={longitude ?? ""}
                  onChange={(e) =>
                    setLongitude(e.target.value ? Number(e.target.value) : null)
                  }
                  placeholder="e.g. 90.4180"
                  className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                />
              </div>
              <div className="sm:col-span-1">
                <label htmlFor="loc_desc" className="mb-1 block text-xs font-semibold">
                  {dict.report.addressLandmark}
                </label>
                <input
                  id="loc_desc"
                  value={locationDescription}
                  onChange={(e) => setLocationDescription(e.target.value)}
                  placeholder="Motijheel, Dhaka"
                  className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="mt-4">
              <LocationPickerMap
                latitude={latitude}
                longitude={longitude}
                onSelect={(lat, lng) => {
                  setLatitude(lat);
                  setLongitude(lng);
                }}
              />
            </div>
          </div>

          {systemStatus.demoMode && !systemStatus.geminiConfigured && (
            <div className="rounded-xl border border-[var(--warning-amber)]/35 bg-[var(--warning-amber)]/10 p-4 text-xs">
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={useDemoAiSim}
                  onChange={(e) => setUseDemoAiSim(e.target.checked)}
                />
                <span>{dict.report.demoAiLabel}</span>
              </label>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting || contactPhone.trim().length < 6}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--emergency-red)] px-6 py-3 text-sm font-bold text-white shadow-lg hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span>{submitting ? dict.report.submitting : dict.report.submitBtn}</span>
            </button>
          </div>
        </form>
      </div>
  );
}
