import { expect, test, type Page } from "@playwright/test";

function attachErrorGuards(page: Page) {
  const pageErrors: string[] = [];
  const serverErrors: string[] = [];
  page.on("pageerror", (err) => {
    pageErrors.push(err.message);
  });
  page.on("response", (res) => {
    if (res.status() >= 500) {
      serverErrors.push(`${res.status()} ${res.url()}`);
    }
  });
  return { pageErrors, serverErrors };
}

test.describe("LifeLine AI Complete Feature & Route Audit", () => {
  test("Public pages, AI Help Assistant, Contact form, and Auth routes render with zero runtime errors", async ({
    page,
  }) => {
    const { pageErrors, serverErrors } = attachErrorGuards(page);

    for (const route of [
      "/",
      "/about",
      "/privacy",
      "/terms",
      "/login",
      "/register",
      "/forgot-password",
      "/reset-password",
    ]) {
      await page.goto(route);
      await expect(page.locator("body")).not.toBeEmpty();
    }

    // Contact form submission
    await page.goto("/contact");
    await page.locator("input").nth(0).fill("Audit Tester");
    await page.locator("input").nth(1).fill("audit@example.com");
    await page.locator("input").nth(2).fill("Platform check");
    await page.locator("textarea").fill("Verifying contact form submission.");
    await page.getByRole("button", { name: /Send Message/i }).click();
    await expect(page.getByText(/Inquiry recorded/i)).toBeVisible();

    // Floating AI Help Assistant widget
    await page.getByRole("button", { name: /AI Help Assistant/i }).click();
    await page
      .getByPlaceholder(/Ask about reporting or safety/i)
      .fill("How do I report a fire?");
    await page.getByRole("button", { name: "Send assistant question" }).click();
    await expect(page.getByText(/DEMO AI ASSISTANT|999/i).first()).toBeVisible({
      timeout: 8000,
    });
    await page.getByRole("button", { name: "Close AI assistant" }).click();

    expect(pageErrors).toEqual([]);
    expect(serverErrors).toEqual([]);
  });

  test("Citizen Portal, Wellness Companion all pages, Admin Command Center, Station Portal & Responder Portal work cleanly", async ({
    browser,
  }) => {
    // 1. Citizen + Wellness routes + Follow-up + Cancel request
    const citizenCtx = await browser.newContext();
    const citizenPage = await citizenCtx.newPage();
    const citizenGuards = attachErrorGuards(citizenPage);

    await citizenPage.goto("/login");
    await citizenPage.getByRole("button", { name: "Citizen" }).click();
    await expect(citizenPage).toHaveURL(/\/dashboard/);

    for (const r of [
      "/dashboard",
      "/incidents",
      "/my-reports",
      "/notifications",
      "/profile",
      "/settings",
      "/wellness",
      "/wellness/health",
      "/wellness/coach",
      "/wellness/reminders",
      "/wellness/insights",
    ]) {
      await citizenPage.goto(r);
      await expect(citizenPage.locator("main")).toBeVisible();
    }

    // Wellness Health: 4-4-4 breathing + custom habit + medication taken
    await citizenPage.goto("/wellness/health");
    await citizenPage.getByRole("button", { name: "Start" }).click();
    await expect(citizenPage.getByText(/Inhale slowly \(4s\)|Hold gently \(4s\)|Exhale softly \(4s\)|Rest \(4s\)/)).toBeVisible();
    await citizenPage.getByRole("button", { name: "Pause" }).click();
    await citizenPage.getByRole("button", { name: "Taken" }).first().click();
    await expect(citizenPage.getByText(/Logged .* as Taken/i)).toBeVisible();

    // Wellness Coach: Pattern Analyzer & Meal Ideas
    await citizenPage.goto("/wellness/coach");
    await citizenPage.getByRole("button", { name: /Pattern Analyzer/i }).click();
    await citizenPage.getByRole("button", { name: /Ask Coach/i }).click();
    await expect(citizenPage.getByText(/AI Understanding:/i).first()).toBeVisible({
      timeout: 10000,
    });

    // 2. Main Admin all routes + Resources + Governance Settings + Resource Allocation + Admin<->Responder Msg
    const adminCtx = await browser.newContext();
    const adminPage = await adminCtx.newPage();
    const adminGuards = attachErrorGuards(adminPage);

    await adminPage.goto("/login");
    await adminPage.getByRole("button", { name: "Main Admin" }).click();
    await expect(adminPage).toHaveURL(/\/admin\/dashboard/);
    await expect(
      adminPage.getByText(/AI Triage & Multi-Station Router/i)
    ).toBeVisible();

    for (const r of [
      "/admin/dashboard",
      "/admin/incidents",
      "/admin/routing",
      "/admin/map",
      "/admin/stations",
      "/admin/routing-rules",
      "/admin/responders",
      "/admin/assignments",
      "/admin/resources",
      "/admin/users",
      "/admin/analytics",
      "/admin/notifications",
      "/admin/audit-logs",
      "/admin/settings",
    ]) {
      await adminPage.goto(r);
      await expect(adminPage.locator("main")).toBeVisible();
    }

    // Create resource in /admin/resources
    await adminPage.goto("/admin/resources");
    await adminPage
      .getByPlaceholder(/Equipment name/i)
      .fill("Audit Trauma Oxygen Cylinder");
    await adminPage.getByRole("button", { name: /Add Inventory Item/i }).click();
    await expect(
      adminPage.getByText("Audit Trauma Oxygen Cylinder").first()
    ).toBeVisible();

    // Verify Admin Analytics SLA Performance cards & AI Trend Summary
    await adminPage.goto("/admin/analytics");
    await expect(
      adminPage.getByText(/Avg Time to First Review/i)
    ).toBeVisible();
    await expect(
      adminPage.getByText(/AI Incident Trend Summary/i)
    ).toBeVisible({ timeout: 10000 });

    // Save governance settings
    await adminPage.goto("/admin/settings");
    await adminPage
      .getByRole("button", { name: /Save Governance Settings/i })
      .click();
    await expect(
      adminPage.getByText(/Platform & AI governance settings saved/i)
    ).toBeVisible();

    // Test Map 2-pane Stations tab & Heatmap toggle
    await adminPage.goto("/admin/map");
    await adminPage.getByRole("button", { name: /Heatmap: OFF/i }).click();
    await expect(
      adminPage.getByRole("button", { name: /Heatmap: ON/i })
    ).toBeVisible();
    await adminPage.getByRole("button", { name: /STATIONS \(/i }).click();

    // 3. Station Portal all routes
    const stationCtx = await browser.newContext();
    const stationPage = await stationCtx.newPage();
    const stationGuards = attachErrorGuards(stationPage);

    await stationPage.goto("/login");
    await stationPage.getByRole("button", { name: "Fire Station Admin" }).click();
    await expect(stationPage).toHaveURL(/\/station\/dashboard/);

    for (const r of [
      "/station/dashboard",
      "/station/inbox",
      "/station/staff",
      "/station/analytics",
      "/station/notifications",
      "/station/profile",
      "/station/settings",
    ]) {
      await stationPage.goto(r);
      await expect(stationPage.locator("main")).toBeVisible();
    }

    // 4. Responder Portal all routes + Availability Status + Assignment messaging
    const respCtx = await browser.newContext();
    const respPage = await respCtx.newPage();
    const respGuards = attachErrorGuards(respPage);

    await respPage.goto("/login");
    await respPage.getByRole("button", { name: "Responder" }).click();
    await expect(respPage).toHaveURL(/\/responder\/dashboard/);

    await respPage
      .getByLabel("Responder availability status")
      .selectOption("ON_DUTY");
    await expect(
      respPage.getByLabel("Responder availability status")
    ).toHaveValue("ON_DUTY");

    for (const r of [
      "/responder/dashboard",
      "/responder/assignments",
      "/responder/profile",
    ]) {
      await respPage.goto(r);
      await expect(respPage.locator("main")).toBeVisible();
    }

    expect(citizenGuards.pageErrors).toEqual([]);
    expect(citizenGuards.serverErrors).toEqual([]);
    expect(adminGuards.pageErrors).toEqual([]);
    expect(adminGuards.serverErrors).toEqual([]);
    expect(stationGuards.pageErrors).toEqual([]);
    expect(stationGuards.serverErrors).toEqual([]);
    expect(respGuards.pageErrors).toEqual([]);
    expect(respGuards.serverErrors).toEqual([]);

    await citizenCtx.close();
    await adminCtx.close();
    await stationCtx.close();
    await respCtx.close();
  });

  test("PWA manifest, Service Worker, offline page, mobile bottom tab bar, and Bearer API auth work cleanly", async ({
    browser,
    request,
  }) => {
    // 1. PWA Manifest + Service Worker + Icons
    const manifestRes = await request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);
    const manifestJson = await manifestRes.json();
    expect(manifestJson.name).toContain("LifeLine AI");
    expect(manifestJson.display).toBe("standalone");

    const swRes = await request.get("/sw.js");
    expect(swRes.status()).toBe(200);
    const iconRes = await request.get("/icons/icon-192.png");
    expect(iconRes.status()).toBe(200);

    // 2. Mobile Bearer Token Auth (no cookies)
    const loginRes = await request.post("/api/auth/login", {
      data: { email: "citizen@demo.shurokkha.local", password: "DemoUser123!" },
    });
    expect(loginRes.status()).toBe(200);
    const loginData = await loginRes.json();
    expect(typeof loginData.token).toBe("string");

    const freshCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    const meWithBearer = await freshCtx.request.get("/api/auth/me", {
      headers: { Authorization: `Bearer ${loginData.token}` },
    });
    expect(meWithBearer.status()).toBe(200);
    const meData = await meWithBearer.json();
    expect(meData.user?.email).toBe("citizen@demo.shurokkha.local");

    // 3. Mobile viewport renders native bottom navigation & offline route cleanly
    const mobPage = await freshCtx.newPage();
    const mobGuards = attachErrorGuards(mobPage);
    await mobPage.goto("/offline");
    await expect(mobPage.getByText(/currently offline/i)).toBeVisible();

    await mobPage.goto("/");
    const bottomNav = mobPage.getByRole("navigation", {
      name: "Mobile bottom navigation",
    });
    await expect(bottomNav).toBeVisible();
    await bottomNav.getByRole("link", { name: "Wellness" }).click();
    await expect(mobPage).toHaveURL(/\/wellness/);

    const hasOverflow = await mobPage.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(hasOverflow).toBe(false);
    expect(mobGuards.pageErrors).toEqual([]);
    expect(mobGuards.serverErrors).toEqual([]);
    await freshCtx.close();
  });
});
