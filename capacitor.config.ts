import type { CapacitorConfig } from "@capacitor/cli";

/**
 * AUTO-UPDATES: once your site is online (e.g. on Vercel), set the address below
 * (or run with CAP_SERVER_URL=https://your-site.vercel.app). The Android app then opens
 * your live site, so every time you publish a change it appears in the app and the website
 * without building a new APK. Leave it empty to bundle the site inside the APK (works offline,
 * but every change needs a new APK).
 */
const LIVE_SITE_URL = process.env.CAP_SERVER_URL || ""; // 👉 e.g. "https://arewawear.vercel.app"

const config: CapacitorConfig = {
  appId: "com.arewawear.app",   // change to your own reverse-domain id before publishing
  appName: "ArewaWear",
  webDir: "out",
  backgroundColor: "#ffffff",
  android: { allowMixedContent: false },
  ...(LIVE_SITE_URL ? { server: { url: LIVE_SITE_URL, cleartext: false } } : {}),
};

export default config;
