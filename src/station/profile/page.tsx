"use client";
import React from "react";
import { AppShell } from "@/components/layout/AppShell";
import { ProfileView } from "@/components/settings/SharedViews";

export default function StationProfilePage() {
  return (
    <AppShell title="Station Profile">
      <ProfileView />
    </AppShell>
  );
}
