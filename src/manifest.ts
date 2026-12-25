import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LifeLine AI (লাইফলাইন এআই)",
    short_name: "LifeLine AI",
    description:
      "Every Second Matters. AI-powered emergency reporting, multi-station coordination, and personal wellness companion.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#0B1120",
    theme_color: "#0B1120",
    categories: ["medical", "health", "safety", "utilities"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Report Emergency / SOS",
        short_name: "SOS Report",
        description: "Send instant SOS or report an incident with photo & GPS",
        url: "/report",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "AI Wellness Companion",
        short_name: "Wellness",
        description: "Log hydration, sleep, mood, reminders, and ask AI Coach",
        url: "/wellness",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Track My Reports",
        short_name: "My Reports",
        description: "Track submitted emergency reports and station status",
        url: "/my-reports",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
}
