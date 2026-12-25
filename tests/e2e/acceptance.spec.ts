import { expect, test } from "@playwright/test";

const SAMPLE_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

test.describe("SHUROKKHA Mandatory End-to-End Acceptance Suite", () => {
  test("Landing page, theme modes, Bangla/English toggle, and mobile responsiveness", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({
      latitude: 23.7335,
      longitude: 90.418,
      accuracy: 8,
    });
    await page.goto("/");
    await expect(
      page.getByRole("heading", {
        name: /Every Second Matters\. Every Signal Saves a Life\./i,
      })
    ).toBeVisible();

    // Verify landing incident images load cleanly
    await expect(page.getByAltText("Urban Structural Fire")).toBeVisible();
    await expect(page.getByAltText("Critical Medical Emergency")).toBeVisible();
    await expect(page.getByAltText("Monsoon Flood & Rescue")).toBeVisible();

    // Switch theme to Dark, then Light
    await page.getByRole("button", { name: "Switch theme to Dark" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.getByRole("button", { name: "Switch theme to Light" }).click();
    await expect(page.locator("html")).toHaveClass(/light/);

    // Verify SOS button beside Explore Platform works WITHOUT sign-in
    const sosBtn = page.getByRole("button", { name: /SOS Urgent/i });
    await expect(sosBtn).toBeVisible();
    await sosBtn.click();
    await expect(
      page.getByRole("dialog", { name: /Urgent SOS Emergency Signal/i })
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Call National Helpline \(999\)/i })
    ).toBeVisible();
    await page.getByRole("button", { name: /Send SOS Signal Now/i }).click();
    await expect(page.getByText(/SOS Signal Recorded:/i)).toBeVisible({
      timeout: 15000,
    });
    await page.getByRole("button", { name: /Refresh Live Status/i }).click();
    await page.getByRole("button", { name: "Close" }).click();

    // Switch language to Bangla and verify full translation, then back to English
    await page
      .getByRole("button", { name: /Switch language/i })
      .click();
    await expect(
      page.getByRole("heading", {
        name: /প্রতিটি সেকেন্ড গুরুত্বপূর্ণ/i,
      })
    ).toBeVisible();
    await expect(
      page.getByText("লাইফলাইন এআই যেভাবে প্রতিটি সংকেত সমন্বয় করে")
    ).toBeVisible();
    await expect(
      page.getByText("প্ল্যাটফর্মের মূল সক্ষমতাসমূহ")
    ).toBeVisible();
    await expect(page.getByText("সাধারণ জিজ্ঞাসা")).toBeVisible();
    await page
      .getByRole("button", { name: /Switch language/i })
      .click();

    // Verify mobile viewport overflow check
    await page.setViewportSize({ width: 390, height: 844 });
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(hasHorizontalOverflow).toBe(false);

    // Verify anyone can report an incident directly by image from the landing page without signing in
    // and exact GPS coordinates are automatically captured without manual clicks
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByRole("button", { name: /^Report by Image$/i }).click();
    await expect(
      page.getByText(/Report an Incident by Image/i)
    ).toBeVisible();
    await expect(
      page.getByText(/Exact GPS coordinates locked: 23\.7335, 90\.418/i)
    ).toBeVisible({ timeout: 8000 });
    await page.locator("#quick_image_input").setInputFiles({
      name: "quick-medical-photo.png",
      mimeType: "image/png",
      buffer: Buffer.from(SAMPLE_PNG_BASE64, "base64"),
    });
    await expect(
      page.getByText(/AI Single-Image Incident Assessment/i)
    ).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/AI Urgency Level: CRITICAL/i)).toBeVisible();
    await page.fill("#quick_img_phone", "+8801700555444");
    await page.getByRole("button", { name: /Submit Image Report/i }).click();
    await expect(
      page.getByText(/Emergency Report Recorded:/i)
    ).toBeVisible({ timeout: 15000 });
    await page.getByRole("button", { name: /Refresh Live Status/i }).click();
    await page.getByRole("button", { name: /Close/i }).click();

    // Verify anyone can also submit a full emergency report on /report without signing in or typing a description
    await page.getByRole("link", { name: /Report an Emergency/i }).first().click();
    await expect(page).toHaveURL(/\/report$/);
    await page.fill("#contact_phone", "+8801700999888");
    await page.fill("#lat", "23.7335");
    await page.fill("#lng", "90.4180");
    await page.locator('input[type="file"]').setInputFiles({
      name: "fire-building-report.png",
      mimeType: "image/png",
      buffer: Buffer.from(SAMPLE_PNG_BASE64, "base64"),
    });
    await expect(
      page.getByText("fire-building-report.png", { exact: true })
    ).toBeVisible();
    await expect(
      page.getByText(/AI Single-Image Incident Assessment/i)
    ).toBeVisible({ timeout: 10000 });
    await expect(
      page.getByText(/Emergency Incident Detected/i)
    ).toBeVisible();
    await expect(page.getByText(/AI Urgency Level: CRITICAL/i)).toBeVisible();
    await page.getByRole("button", { name: /Submit Emergency Report/i }).click();
    await expect(
      page.getByText(/Emergency Report Recorded:/i)
    ).toBeVisible({ timeout: 15000 });
    await expect(
      page.getByText(/Demo Fire Service Station/i)
    ).toBeVisible();
    await page.getByRole("button", { name: /Refresh Live Status/i }).click();
  });

  test("TEST A: Fire with two simultaneous recipients (Register -> Report + Image + Location -> Fire & Healthcare independent ack/review/complete -> Admin resolve)", async ({
    browser,
  }) => {
    const citizenCtx = await browser.newContext();
    const citizenPage = await citizenCtx.newPage();

    const uniqueEmail = `cit-${Date.now()}@example.com`;
    await citizenPage.goto("/register");
    await citizenPage.fill("#full_name", "Test Fire Reporter");
    await citizenPage.fill("#reg_email", uniqueEmail);
    await citizenPage.fill("#reg_password", "SecurePass123!");
    await citizenPage.fill("#confirm_password", "SecurePass123!");
    await citizenPage.locator('input[type="checkbox"]').check();
    await citizenPage.getByRole("button", { name: /Create Account/i }).click();

    await expect(citizenPage).toHaveURL(/\/dashboard/);

    // Submit fire report with image & location
    await citizenPage.goto("/report");
    await citizenPage.selectOption("#category", "FIRE");
    await citizenPage.fill("#contact_phone", "+8801700111222");
    await citizenPage.fill(
      "#description",
      "Large warehouse fire near Motijheel with heavy smoke and two workers trapped inside."
    );
    await citizenPage.fill("#lat", "23.7335");
    await citizenPage.fill("#lng", "90.4180");
    await citizenPage.fill("#loc_desc", "Motijheel Warehouse District");

    const fileInput = citizenPage.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: "fire-scene.png",
      mimeType: "image/png",
      buffer: Buffer.from(SAMPLE_PNG_BASE64, "base64"),
    });
    await expect(
      citizenPage.getByText("fire-scene.png", { exact: true })
    ).toBeVisible();

    await citizenPage
      .getByRole("button", { name: /Submit Emergency Report/i })
      .click();

    await expect(
      citizenPage.getByText(/Emergency Report Recorded:/i)
    ).toBeVisible({ timeout: 15000 });

    // Confirm BOTH Fire Service & Healthcare stations received simultaneous routes
    await expect(
      citizenPage.getByText(/Demo Fire Service Station/i)
    ).toBeVisible();
    await expect(
      citizenPage.getByText(/Demo Healthcare Station/i)
    ).toBeVisible();

    await citizenPage.getByRole("link", { name: /Track Report Progress/i }).click();
    await expect(citizenPage).toHaveURL(/\/my-reports\//);
    const incidentUrl = citizenPage.url();
    const incidentId = incidentUrl.split("/my-reports/")[1];

    // Verify dedicated citizen Incidents page (/incidents) in user role sidebar
    await citizenPage.getByRole("link", { name: /^Incidents$/i }).click();
    await expect(citizenPage).toHaveURL(/\/incidents$/);
    await expect(
      citizenPage.getByText(/Large warehouse fire near Motijheel/i)
    ).toBeVisible();
    await citizenPage.goto(incidentUrl);

    // Fire Station Admin acknowledges, reviews, and completes
    const fireCtx = await browser.newContext();
    const firePage = await fireCtx.newPage();
    await firePage.goto("/login");
    await firePage.getByRole("button", { name: "Fire Station Admin" }).click();
    await expect(firePage).toHaveURL(/\/station\/dashboard/);

    await firePage.goto(`/station/incidents/${incidentId}`);
    await firePage.locator("textarea").fill("Fire suppression review completed.");
    await firePage.getByRole("button", { name: "Acknowledge" }).click();
    await expect(firePage.getByText("ACKNOWLEDGED")).toBeVisible();
    await firePage.getByRole("button", { name: /Complete Station Review/i }).click();
    await expect(firePage.getByText("COMPLETED")).toBeVisible();

    // Healthcare Staff independently acknowledges and completes
    const healthCtx = await browser.newContext();
    const healthPage = await healthCtx.newPage();
    await healthPage.goto("/login");
    await healthPage.getByRole("button", { name: "Healthcare Staff" }).click();
    await expect(healthPage).toHaveURL(/\/station\/dashboard/);

    await healthPage.goto(`/station/incidents/${incidentId}`);
    await healthPage.locator("textarea").fill("Smoke inhalation triage readiness confirmed.");
    await healthPage.getByRole("button", { name: "Acknowledge" }).click();
    await expect(healthPage.getByText("ACKNOWLEDGED")).toBeVisible();
    await healthPage.getByRole("button", { name: /Complete Station Review/i }).click();
    await expect(healthPage.getByText("COMPLETED")).toBeVisible();

    // Main Admin inspects both stations and records final resolution
    const adminCtx = await browser.newContext();
    const adminPage = await adminCtx.newPage();
    await adminPage.goto("/login");
    await adminPage.getByRole("button", { name: "Main Admin" }).click();
    await expect(adminPage).toHaveURL(/\/admin\/dashboard/);

    await adminPage.goto(`/admin/incidents/${incidentId}`);
    await expect(adminPage.getByText("REQUIRED STATION REVIEWS COMPLETED").first()).toBeVisible();
    await adminPage.getByRole("button", { name: /Record Final Resolution/i }).click();
    await expect(adminPage.getByText("RESOLVED").first()).toBeVisible();

    // Citizen sees final RESOLVED status
    await citizenPage.reload();
    await expect(citizenPage.getByText("RESOLVED").first()).toBeVisible();

    await citizenCtx.close();
    await fireCtx.close();
    await healthCtx.close();
    await adminCtx.close();
  });

  test("TEST B, C, D, E, F: Medical, Road Accident, Delivery Failure + Retry, No Station Manual Queue, and Strict Access Control", async ({
    browser,
  }) => {
    const citizenCtx = await browser.newContext();
    const citizenPage = await citizenCtx.newPage();
    await citizenPage.goto("/login");
    await citizenPage.getByRole("button", { name: "Citizen" }).click();
    await expect(citizenPage).toHaveURL(/\/dashboard/);

    // Verify report submission succeeds even with empty Incident Description (description is optional)
    const noDescRes = await citizenPage.request.post("/api/incidents", {
      data: {
        category: "MEDICAL",
        contact_phone: "+8801700100001",
        latitude: 23.748,
        longitude: 90.374,
        use_demo_ai_simulation: true,
      },
    });
    expect(noDescRes.status()).toBe(201);

    // Verify callback phone is required on report submission
    const missingPhoneRes = await citizenPage.request.post("/api/incidents", {
      data: {
        category: "MEDICAL",
        description: "Missing phone test submission with valid length.",
      },
    });
    expect(missingPhoneRes.status()).toBe(400);

    // TEST B: Medical Emergency -> Healthcare only
    const medRes = await citizenPage.request.post("/api/incidents", {
      data: {
        category: "MEDICAL",
        contact_phone: "+8801700100001",
        description: "Severe chest pain and dizziness near Dhanmondi Lake.",
        latitude: 23.748,
        longitude: 90.374,
        location_description: "Dhanmondi Lake",
        use_demo_ai_simulation: true,
      },
    });
    expect(medRes.status()).toBe(201);
    const medData = await medRes.json();
    expect(medData.routes.length).toBe(1);
    expect(medData.routes[0].station.station_type).toBe("HEALTHCARE");

    // TEST C: Road Accident with entrapment hazard -> Healthcare + Fire Service
    const rtaRes = await citizenPage.request.post("/api/incidents", {
      data: {
        category: "ROAD_ACCIDENT",
        contact_phone: "+8801700100001",
        description: "Two car crash at intersection, driver trapped and fuel leak.",
        latitude: 23.75,
        longitude: 90.39,
        location_description: "Farmgate",
        use_demo_ai_simulation: true,
      },
    });
    expect(rtaRes.status()).toBe(201);
    const rtaData = await rtaRes.json();
    const rtaTypes = rtaData.routes.map((r: { station: { station_type: string } }) => r.station.station_type);
    expect(rtaTypes).toContain("HEALTHCARE");
    expect(rtaTypes).toContain("FIRE_SERVICE");

    // TEST E: Missing coordinates -> No eligible station -> PENDING_MANUAL_ROUTING
    const noLocRes = await citizenPage.request.post("/api/incidents", {
      data: {
        category: "FIRE",
        contact_phone: "+8801700100001",
        description: "Smoke visible from a distant roof without GPS coordinates.",
        latitude: null,
        longitude: null,
        use_demo_ai_simulation: true,
      },
    });
    expect(noLocRes.status()).toBe(201);
    const noLocData = await noLocRes.json();
    expect(noLocData.routes.length).toBe(0);
    expect(noLocData.incident.overall_status).toBe("PENDING_MANUAL_ROUTING");

    // Admin Context for TEST D (delivery failure + retry) & TEST E (manual route) & TEST F (access control)
    const adminCtx = await browser.newContext();
    const adminPage = await adminCtx.newPage();
    await adminPage.goto("/login");
    await adminPage.getByRole("button", { name: "Main Admin" }).click();
    await expect(adminPage).toHaveURL(/\/admin\/dashboard/);

    // Manual route the no-location incident
    const manualRouteRes = await adminPage.request.post(
      `/api/incidents/${noLocData.incident.id}/route`,
      {
        data: {
          station_ids: ["11111111-1111-4111-8111-111111111101"],
          routing_reason: "Admin manually verified location and routed to Fire Service",
        },
      }
    );
    expect(manualRouteRes.ok()).toBe(true);
    const manualData = await manualRouteRes.json();
    expect(manualData.routes.length).toBe(1);

    // TEST D: Simulate fault on Fire station, submit Fire incident -> Healthcare succeeds, Fire fails -> Clear fault & retry -> succeeds
    await adminPage.request.patch(
      "/api/admin/stations/11111111-1111-4111-8111-111111111101",
      {
        data: { contact_information: { simulate_delivery_failure: true } },
      }
    );

    const faultIncRes = await citizenPage.request.post("/api/incidents", {
      data: {
        category: "FIRE",
        contact_phone: "+8801700100001",
        description: "Electrical fire reported in commercial shop near Motijheel.",
        latitude: 23.7335,
        longitude: 90.418,
        use_demo_ai_simulation: true,
      },
    });
    const faultIncData = await faultIncRes.json();
    const fireRoute = faultIncData.routes.find(
      (r: { station: { station_type: string } }) => r.station.station_type === "FIRE_SERVICE"
    );
    const healthRoute = faultIncData.routes.find(
      (r: { station: { station_type: string } }) => r.station.station_type === "HEALTHCARE"
    );
    expect(fireRoute.recipient_status).toBe("FAILED");
    expect(healthRoute.recipient_status).toBe("DELIVERED");

    // Disable fault & retry failed delivery
    await adminPage.request.patch(
      "/api/admin/stations/11111111-1111-4111-8111-111111111101",
      {
        data: { contact_information: { simulate_delivery_failure: false } },
      }
    );
    const retryRes = await adminPage.request.post(
      `/api/admin/routing/${fireRoute.id}/retry`
    );
    expect(retryRes.ok()).toBe(true);
    const retryData = await retryRes.json();
    expect(retryData.route.recipient_status).toBe("DELIVERED");

    // TEST F: Access Control checks
    // 1. Citizen cannot access admin endpoints or other citizens' incidents
    const citizenAdminCall = await citizenPage.request.get("/api/admin/users");
    expect(citizenAdminCall.status()).toBe(403);

    // 2. Station A (Fire) cannot view or modify Medical-only incident (medData.incident.id)
    const fireCtx = await browser.newContext();
    const firePage = await fireCtx.newPage();
    await firePage.goto("/login");
    await firePage.getByRole("button", { name: "Fire Station Admin" }).click();
    await expect(firePage).toHaveURL(/\/station\/dashboard/);

    const fireReadMed = await firePage.request.get(
      `/api/incidents/${medData.incident.id}`
    );
    expect(fireReadMed.status()).toBe(403);

    const fireAckHealthRoute = await firePage.request.post(
      `/api/station/routes/${medData.routes[0].id}/acknowledge`,
      { data: { note: "Unauthorized cross-station attempt" } }
    );
    expect(fireAckHealthRoute.status()).toBe(403);

    // 3. Responder cannot manage routing rules
    const respCtx = await browser.newContext();
    const respPage = await respCtx.newPage();
    await respPage.goto("/login");
    await respPage.getByRole("button", { name: "Responder" }).click();
    await expect(respPage).toHaveURL(/\/responder\/dashboard/);

    const respRulesCall = await respPage.request.post("/api/admin/routing-rules", {
      data: {
        rule_name: "Unauthorized Rule",
        incident_category: "FIRE",
        station_type: "FIRE_SERVICE",
      },
    });
    expect(respRulesCall.status()).toBe(403);

    // Verify Admin Map & Analytics render cleanly
    await adminPage.goto("/admin/map");
    await expect(adminPage.locator(".leaflet-container")).toBeVisible();
    await adminPage.goto("/admin/analytics");
    await expect(adminPage.getByRole("button", { name: /Export CSV/i })).toBeVisible();
    await expect(adminPage.getByRole("button", { name: /Export PDF/i })).toBeVisible();

    await citizenCtx.close();
    await adminCtx.close();
    await fireCtx.close();
    await respCtx.close();
  });

  test("TEST G: Personal AI Wellness Companion (Wellness Home, Hydration, Sleep, Mood Delete, Breathing, AI Coach Routine -> Reminder, Reminders Snooze/Pause, Insights)", async ({
    browser,
  }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();

    await page.goto("/login");
    await page.getByRole("button", { name: "Citizen" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // 1. Wellness Home & 1-tap water log
    await page.getByRole("link", { name: /Wellness Home/i }).click();
    await expect(page).toHaveURL(/\/wellness$/);
    await expect(page.getByText(/Welcome back,/i)).toBeVisible();
    await page.getByRole("button", { name: /Log Water \(\+250ml\)/i }).click();
    await expect(page.getByText(/Logged 250 ml water\./i)).toBeVisible();

    // 2. My Health: log mood & delete sensitive mood entry + sleep
    await page.getByRole("link", { name: /My Health/i }).click();
    await expect(page).toHaveURL(/\/wellness\/health/);
    await page.getByRole("button", { name: /Save Sleep Log/i }).click();
    await expect(page.getByText(/Sleep entry saved\./i)).toBeVisible();
    await page.getByRole("button", { name: /Save Private Check-In/i }).click();
    await expect(page.getByText(/Private mood check-in saved\./i)).toBeVisible();
    await page.getByRole("button", { name: "Delete sensitive mood entry" }).first().click();

    // 3. AI Coach: Routine generator -> Save as Reminder
    await page.getByRole("link", { name: /AI Coach/i }).click();
    await expect(page).toHaveURL(/\/wellness\/coach/);
    await page.getByRole("button", { name: /Daily Routine Generator/i }).click();
    await page.getByRole("button", { name: /Ask Coach/i }).click();
    await expect(page.getByText(/AI Understanding:/i).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(page.getByText(/Safety Note:/i).first()).toBeVisible();
    await page.getByRole("button", { name: /Save as Reminder/i }).first().click();
    await expect(page.getByText(/Saved suggestion to your Reminders\./i)).toBeVisible();

    // 4. Reminders: Snooze & Pause + Progress & Insights
    await page.getByRole("link", { name: /Reminders/i }).first().click();
    await expect(page).toHaveURL(/\/wellness\/reminders/);
    await page.getByRole("button", { name: /15m/i }).first().click();
    await page.getByRole("link", { name: /Progress & Insights/i }).click();
    await expect(page).toHaveURL(/\/wellness\/insights/);
    await expect(page.getByText(/7-Day Habit Logging Consistency/i)).toBeVisible();

    await ctx.close();
  });
});
