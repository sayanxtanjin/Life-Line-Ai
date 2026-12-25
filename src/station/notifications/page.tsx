"use client";
import React from "react";
import { AppShell } from "@/components/layout/AppShell";
import { NotificationsView } from "@/components/settings/SharedViews";

export default function StationNotificationsPage() {
  return (
    <AppShell title="Station Notifications">
      <NotificationsView />
    </AppShell>
  );
}
