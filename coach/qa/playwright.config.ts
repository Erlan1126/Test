// Sately release gate. Runs the real app screens (coach/app/www) in a phone-sized browser with a fake
// iPhone bridge (harness/cap-shim.js), against the real server (coach/server) on a throwaway local
// Postgres, with stand-ins for the AI and the App Store. No production data, no real AI, no real money.
import { defineConfig, devices } from "@playwright/test";

// The phones run on New York time (timezoneId below). The test helpers that work out "today" run in
// Node, so Node must use the same zone, or between midnight and 5 AM UTC they ask for the wrong day.
process.env.TZ = "America/New_York";

const PORT = Number(process.env.QA_SERVER_PORT || 3100);
// Phone sizes that matter: the smallest still sold (SE), the standard one, and the biggest.
export const PHONES = {
  se: { viewport: { width: 375, height: 667 } },
  std: { viewport: { width: 393, height: 852 } },
  max: { viewport: { width: 440, height: 956 } },
} as const;
const phone = (size: keyof typeof PHONES, colorScheme: "light" | "dark") => ({
  ...devices["iPhone 15"], browserName: "chromium" as const, ...PHONES[size], colorScheme,
  deviceScaleFactor: 2, locale: "en-US", timezoneId: "America/New_York",
});

export default defineConfig({
  testDir: "e2e",
  outputDir: "test-results",
  snapshotPathTemplate: "{testDir}/__screens__/{projectName}/{arg}{ext}",
  timeout: 60_000,
  // threshold: how different one pixel's colour must be to count. The default 0.2 called a flat grey-blue sky and the real
  // blue one the same (they need < 0.08 by day, < 0.05 at night), so the lost sky passed for 3 days (L72).
  expect: { timeout: 10_000, toHaveScreenshot: { threshold: 0.03, maxDiffPixelRatio: 0.01, animations: "disabled", caret: "hide" } },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  retries: 0, // a flaky check is a bug in the app or the gate: fix it, never retry it away
  reporter: [["list"], ["html", { open: "never", outputFolder: "report" }], ["json", { outputFile: "results/results.json" }]],
  use: { trace: "retain-on-failure", screenshot: "only-on-failure", baseURL: "http://localhost:5173" },
  projects: [
    { name: "journeys", testMatch: /journeys|offline|paywall|sately5|sately6|zoom|launch/, use: phone("std", "light") },
    { name: "bot", testMatch: /monkey/, use: phone("std", "light") },
    // Edge cases on the smallest phone: big text, hostile input, double taps on slow networks, errors.
    { name: "sweep", testMatch: /sweep/, use: phone("se", "light") },
    // App Store screenshots, 6.9" (1320 x 2868), on demand (QA_STORE_SHOTS=1). Writes coach/store/screenshots.
    ...(process.env.QA_STORE_SHOTS ? [{ name: "store-shots", testMatch: /store-shots/, use: { ...phone("max", "light"), deviceScaleFactor: 3 } }] : []),
    // Pictures for his OK (L60), on demand (QA_PICTURES=1, on a Mac): real WebKit and the Apple system fonts,
    // so glass, blur and SF type look like the iPhone. Linux Chromium draws them flatter ("feels cheap", Dec 16).
    ...(process.env.QA_PICTURES ? (["light", "dark"] as const).map((c) => ({
      name: `pictures-${c}`, testMatch: /pictures/, use: { ...phone("std", c), browserName: "webkit" as const, deviceScaleFactor: 3 },
    })) : []),
    ...(["se", "std", "max"] as const).flatMap((s) => (["light", "dark"] as const).map((c) => ({
      name: `screens-${s}-${c}`, testMatch: /screens/, use: phone(s, c),
    }))),
  ],
  webServer: [
    { command: "node harness/stubs.mjs", url: "http://127.0.0.1:4010/health", reuseExistingServer: !process.env.CI || !!process.env.QA_REUSE },
    { command: "node harness/server.mjs", url: `http://127.0.0.1:${PORT}/privacy`, timeout: 240_000, reuseExistingServer: !process.env.CI || !!process.env.QA_REUSE },
  ],
});
