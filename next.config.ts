import type { NextConfig } from "next";

const common = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  async headers() {
    return [
      {
        // Everything except the built-in games must never be framed.
        source: "/((?!play/).*)",
        headers: [...common, { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; frame-src 'self' https:; object-src 'none'; base-uri 'self'; form-action 'self'" }],
      },
      {
        source: "/play/:path*",
        headers: [...common, { key: "Content-Security-Policy", value: "sandbox allow-scripts; frame-ancestors 'self'; object-src 'none'; base-uri 'none'" }],
      },
    ];
  },
};

export default nextConfig;
