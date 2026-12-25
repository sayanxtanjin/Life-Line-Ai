"use client";
import React from "react";
import { AppShell } from "@/components/layout/AppShell";
import { AnalyticsDashboardView } from "@/components/charts/AnalyticsDashboardView";

export default function AdminAnalyticsPage() {
  return (
    <AppShell title="Analytics & Reports">
      <AnalyticsDashboardView />
    </AppShell>
  );
}
