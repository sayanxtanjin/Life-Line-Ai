import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";
import { signSessionToken, verifySessionToken } from "@/lib/auth/crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";

describe("Mobile App Backend & PWA Integration", () => {
  it("generates a valid installable PWA manifest and icon files", () => {
    const m = manifest();
    expect(m.name).toContain("LifeLine AI");
    expect(m.display).toBe("standalone");
    expect(m.icons?.some((i) => i.src === "/icons/icon-192.png")).toBe(true);
    expect(m.icons?.some((i) => i.src === "/icons/icon-512.png")).toBe(true);
    expect((m.shortcuts?.length ?? 0) >= 3).toBe(true);

    expect(existsSync(join(process.cwd(), "public/icons/icon-192.png"))).toBe(true);
    expect(existsSync(join(process.cwd(), "public/icons/icon-512.png"))).toBe(true);
    expect(existsSync(join(process.cwd(), "public/sw.js"))).toBe(true);
    expect(existsSync(join(process.cwd(), "mobile/App.tsx"))).toBe(true);
    expect(existsSync(join(process.cwd(), "mobile/app.json"))).toBe(true);
  });

  it("issues verifiable Bearer session tokens for Expo mobile clients", () => {
    const token = signSessionToken("test-mobile-user-id", 3600);
    const decoded = verifySessionToken(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.userId).toBe("test-mobile-user-id");
    expect(verifySessionToken(`${token}tampered`)).toBeNull();
  });
});
