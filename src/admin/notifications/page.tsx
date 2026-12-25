"use client";
import React from "react";
import { AppShell } from "@/components/layout/AppShell";
import { NotificationsView } from "@/components/settings/SharedViews";

export default function AdminNotificationsPage() {
  return (
    <AppShell title="Command Center Notifications">
      <NotificationsView />
    </AppShell>
  );
}
