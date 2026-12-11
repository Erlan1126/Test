import type { NextConfig } from "next";

const config: NextConfig = {
  async redirects() {
    return [{ source: "/phone", destination: "/phone/index.html", permanent: false }];
  },
  async headers() {
    return [{
      source: "/(.*)",
      headers: [
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "same-origin" },
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        { key: "Permissions-Policy", value: "microphone=(), camera=()" },
      ],
    }];
  },
};
export default config;
