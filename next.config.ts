import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const CSP = [
  "default-src 'self'",
  // Next.js injects inline hydration scripts; Razorpay checkout.js loaded dynamically.
  //
  // cdn.razorpay.com is here because checkout.js itself pulls
  // /static/cx/razorpay-risk-detection/bundle.js from it. Without that host the
  // browser blocked the script on every page carrying checkout — /upgrade,
  // /settings and /pricing/corporate — so Razorpay's own fraud and risk
  // detection has never run on this site. Confirmed against production before
  // changing anything: the violation fires there too.
  //
  // One named host belonging to a vendor whose checkout we already trust, and
  // whose iframe is already in frame-src. Leaving it blocked was not the safer
  // option: it silently disabled the payment provider's fraud checks.
  //
  // lumberjack.razorpay.com is deliberately NOT added to connect-src. That one
  // is Razorpay's analytics, not fraud protection — no user benefit that would
  // justify sending data to a third party from a privacy-first app.
  // www.googletagmanager.com serves the GA4 gtag.js loader. It is only ever
  // requested after the visitor grants consent (see components/analytics), but
  // the CSP has to permit it up front or the browser blocks the script SILENTLY
  // — GA would look installed and simply never report.
  "script-src 'self' 'unsafe-inline' https://checkout.razorpay.com https://cdn.razorpay.com https://www.googletagmanager.com https://accounts.google.com/gsi/client",
  // Tailwind + Next.js inject inline styles
  "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
  // Supabase REST + realtime WebSocket (browser-side auth/subscribe calls)
  // GA4 posts measurement hits to google-analytics.com and the regional
  // *.analytics.google.com endpoints; googletagmanager.com is also contacted for
  // config. Advertising hosts are deliberately NOT here — the tag runs with
  // ad_storage denied and google signals off, matching the privacy policy's
  // "no ad-tech" line, and the same reasoning that keeps lumberjack.razorpay.com
  // out of this list.
  "connect-src 'self' https://tile.googleapis.com https://*.supabase.co wss://*.supabase.co https://accounts.google.com/gsi/ https://www.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self'",
  "media-src 'self' blob:",
  // Razorpay checkout opens an iframe · #169 Google's own sign-in button draws in an
  // accounts.google.com/gsi/ iframe (script + style + connect above, the same path only)
  "frame-src https://api.razorpay.com https://checkout.razorpay.com https://accounts.google.com/gsi/",
  // Belt-and-suspenders with X-Frame-Options: DENY
  "frame-ancestors 'none'",
  // PWA service worker
  "worker-src 'self' blob:",
]
  .join("; ")
  .trim();

// #281 Connect calls: the calling service's signalling hosts, allowed ONLY on
// the session page (headers() below). Found in the 22 Dec 2026 end-to-end
// test: without them the call never got past "Connecting…". Measured list:
// token exchange (*.skype.com), conversation + push (*.communication.microsoft.com,
// *.teams.microsoft.com), our resource (*.communication.azure.com).
// ⛔ *.events.data.microsoft.com is deliberately NOT here: that is the
// service's usage telemetry, the call works without it, and the same
// reasoning keeps lumberjack.razorpay.com out (see above).
// Sound and picture travel over WebRTC, which this list does not govern.
const CALL_HOSTS = [
  "https://*.communication.azure.com", "wss://*.communication.azure.com",
  "https://*.skype.com", "wss://*.skype.com",
  "https://*.communication.microsoft.com", "wss://*.communication.microsoft.com",
  "https://*.teams.microsoft.com", "wss://*.teams.microsoft.com",
].join(" ");
const CALL_PAGE_CSP = CSP.replace("connect-src 'self'", `connect-src 'self' ${CALL_HOSTS}`);

const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: CSP,
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(self), geolocation=()",
  },
  {
    // Vercel injects this at the edge automatically, but enforcing it in-repo
    // means the guarantee doesn't silently disappear on a different host.
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,

  /**
   * ⚠️ THE FFMPEG BINARY HAS TO BE TRACED IN BY HAND.
   *
   * `@ffmpeg-installer/ffmpeg` resolves a platform-specific binary at runtime,
   * so Next's bundler cannot see it: the package is included, the executable is
   * not, and the social video route fails in production with ENOENT while
   * working perfectly in `next dev`. ⇒ Named explicitly here.
   *
   * 🔑 It is only needed by the one route that encodes video. Tracing it into
   * every function would add ~70MB to each of them.
   */
  /**
   * ⚠️ ffmpeg resolves its platform binary with a dynamic require that
   * Turbopack cannot follow — the build fails with "server relative imports are
   * not implemented". Opting it out means Node requires it at runtime, which is
   * what it was written for.
   */
  /**
   * 🔴 AND THE SAME CLASS OF PROBLEM AGAIN, MEASURED IN PRODUCTION 19 Oct.
   *
   * `playwright-core` reads `browsers.json` — a DATA file sitting beside its
   * code — at require time. The bundler followed the JavaScript, shipped
   * `coreBundle.js`, and left the json behind, so the function failed with
   * "Cannot find module .../playwright-core/browsers.json" while working
   * perfectly on a Mac.
   *
   * ⚠️ IT FAILED WHERE IT COULD BE SEEN, which was the whole point of
   * building the diagnostic before anything depended on it
   * ⇒ /api/admin/social/shaping-check.
   *
   * ⛔ `@sparticuz/chromium` is here for the same reason twice over: it
   * unpacks a compressed Chromium from files the bundler also cannot see,
   * AND resolves their path at runtime.
   */
  serverExternalPackages: [
    "@ffmpeg-installer/ffmpeg",
    "playwright-core",
    "@sparticuz/chromium",
  ],

  outputFileTracingIncludes: {
    "/api/admin/social/animation/[id]": ["./node_modules/@ffmpeg-installer/**/*"],
    /**
     * 🔴 AND THE APPROVAL ROUTE, WHICH NOW ENCODES TOO — added 19 Oct after
     * it failed in production and nowhere else.
     *
     * Approving a post renders and stores its media ⇒ ensureCard, and for a
     * short video that means ffmpeg. The binary was traced into the ANIMATION
     * route only, because that was the only route that had ever needed it.
     *
     * ⛔ THIS IS THE THIRD TIME THIS EXACT SHAPE HAS BITTEN, and the comment
     * above `serverExternalPackages` describes the first two: a package whose
     * EXECUTABLE or DATA FILE the bundler cannot see, working perfectly in
     * `next dev` and failing with ENOENT in production. ⚠️ Adding a call to
     * ffmpeg or Chromium from a NEW route is not a code change — it is a
     * deployment change, and nothing in the type system says so.
     */
    "/api/admin/social/posts/[id]": ["./node_modules/@ffmpeg-installer/**/*"],
    /**
     * ⚠️ NAMED PER ROUTE, not globally. Chromium is ~67MB: tracing it into
     * every function would add that to each of them, which is the reason the
     * ffmpeg entry above is scoped the same way.
     */
    "/api/admin/social/shaping-check": [
      "./node_modules/playwright-core/**/*",
      "./node_modules/@sparticuz/chromium/**/*",
    ],
  },

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      // #281: the Connect session page alone may use the camera and reach
      // the calling service. Listed AFTER the site-wide entry: for the same
      // header key, the later match wins (Next.js headers() rule).
      {
        source: "/connect/session/:id",
        headers: [
          { key: "Content-Security-Policy", value: CALL_PAGE_CSP },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=()" },
        ],
      },
      // #281 app (owner 22 Dec, option B): the in-app call page — same rules.
      {
        source: "/embed/call/:id",
        headers: [
          { key: "Content-Security-Policy", value: CALL_PAGE_CSP },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=()" },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
      // #309 family calls (website + in-app) — the same rules. Missing until
      // the 24 Dec 2026 test: every family audio/video call failed to connect.
      {
        source: "/connect/family/call/:id",
        headers: [
          { key: "Content-Security-Policy", value: CALL_PAGE_CSP },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=()" },
        ],
      },
      {
        source: "/embed/family/call/:id",
        headers: [
          { key: "Content-Security-Policy", value: CALL_PAGE_CSP },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=()" },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
    ];
  },

  async redirects() {
    return [
      // /reflect and /grow were the same screen — app/reflect/page.tsx was a
      // component whose entire body was redirect("/grow") (UX-24).
      //
      // The route file is gone, but the redirect is NOT. Deleting it outright
      // would 404 anyone still holding the link, and a redirect is exactly the
      // thing you leave behind when a URL moves. Here it is also cheaper: it
      // resolves at the edge instead of booting a React page to call
      // redirect(), and 308 tells a browser or crawler it is permanent, which
      // rendering a component never did.
      { source: "/reflect", destination: "/grow", permanent: true },

      // /open/* is the App Links / Universal Links path (public/.well-known):
      // with the app installed, the phone opens the app and this never runs.
      // Without it, the same link must still land somewhere real — it 404'd
      // (found 26 Oct 2026). Temporary, not permanent: a cached 308 would
      // outlive any page we later build here.
      { source: "/open", destination: "/", permanent: false },
      { source: "/open/:path*", destination: "/:path*", permanent: false },

      // #361 step 32 (owner 01 Jan 2027): the notice was renamed "What's new at Imotara" — the old address
      // (in any link already shared, or an older app) keeps working.
      { source: "/whats-changing", destination: "/whats-new", permanent: true },

      // #361 (plan 31 Dec: "/upgrade becomes /tokens, the old link redirects"): only while the tokens switch is
      // "on" when this deploy was built (Day 0 = set the switch + redeploy). Temporary, so switching back off
      // and redeploying brings /upgrade back at once — no browser keeps a cached 308. "#credits" links keep
      // their fragment (the browser carries it across the redirect).
      ...((process.env.IMOTARA_TOKENS ?? "").trim().toLowerCase() === "on"
        ? [{ source: "/upgrade", destination: "/tokens", permanent: false }]
        : []),
    ];
  },
};

// P2-10 (code_review_audit_2026_08_14 finding F2): env-gated exactly like
// GEMINI_API_KEY/ALERT_GMAIL_* elsewhere — withSentryConfig is safe to apply
// unconditionally (it only instruments build output; instrumentation-client.ts
// and instrumentation.ts are what actually decide whether Sentry.init() ever
// runs, gated on SENTRY_DSN/NEXT_PUBLIC_SENTRY_DSN). Source-map upload is
// explicitly skipped without a real SENTRY_AUTH_TOKEN so the build never
// depends on Sentry credentials existing.
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: true,
  // Routes browser-side event submission through this app's own domain
  // instead of directly to Sentry's ingest endpoint — avoids needing to add
  // sentry.io to the strict CSP connect-src above, and avoids ad-blockers
  // that specifically target Sentry's default domain.
  tunnelRoute: "/monitoring",
  widenClientFileUpload: true,
});
