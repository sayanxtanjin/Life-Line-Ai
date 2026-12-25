"use client";
import React from "react";
import { AppShell } from "@/components/layout/AppShell";
import { NotificationsView } from "@/components/settings/SharedViews";

export default function CitizenNotificationsPage() {
  return (
    <AppShell title="Notifications">
      <NotificationsView />
    </AppShell>
  );
}
