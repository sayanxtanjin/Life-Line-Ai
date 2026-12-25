"use client";
import React from "react";
import { AppShell } from "@/components/layout/AppShell";
import { SettingsView } from "@/components/settings/SharedViews";

export default function StationSettingsPage() {
  return (
    <AppShell title="Station Settings">
      <SettingsView />
    </AppShell>
  );
}
