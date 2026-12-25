"use client";
import React from "react";
import { AppShell } from "@/components/layout/AppShell";
import { AnalyticsDashboardView } from "@/components/charts/AnalyticsDashboardView";

export default function StationAnalyticsPage() {
  return (
    <AppShell title="Station Analytics">
      <AnalyticsDashboardView title="Station Operational Analytics" />
    </AppShell>
  );
}
