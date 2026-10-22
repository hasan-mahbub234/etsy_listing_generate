/**
 * Next.js configuration.
 * - Makes sure the /prompts folder (system_prompt.txt, examples.json) is shipped
 *   with the API function on Vercel.
 * - Optionally restricts which websites may embed the tool in an iframe
 *   (set EMBED_ALLOWED_DOMAINS, e.g. "https://*.systeme.io https://mycourse.com").
 */
const embedDomains = (process.env.EMBED_ALLOWED_DOMAINS || "").trim();

const nextConfig = {
  reactStrictMode: true,
  // Build output folder. Normally ".next". Test builds can use another folder
  // (NEXT_DIST_DIR=.next-test) so they never disturb a running "npm run dev".
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Development only (npm run dev): allow opening the tool from other devices on your
  // home/office network, e.g. http://192.168.0.102:3000 on your phone. Has no effect on Vercel.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.16.*.*"],
  poweredByHeader: false,
  outputFileTracingIncludes: {
    "/api/generate": ["./prompts/**/*"],
  },
  async headers() {
    const securityHeaders = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    ];
    if (embedDomains) {
      securityHeaders.push({
        key: "Content-Security-Policy",
        value: `frame-ancestors 'self' ${embedDomains}`,
      });
    }
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
