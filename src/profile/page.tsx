"use client";
import React from "react";
import { AppShell } from "@/components/layout/AppShell";
import { ProfileView } from "@/components/settings/SharedViews";

export default function CitizenProfilePage() {
  return (
    <AppShell title="Profile">
      <ProfileView />
    </AppShell>
  );
}
