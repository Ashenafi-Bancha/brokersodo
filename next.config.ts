import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const dockerBuild = process.env.DOCKER_BUILD === "1";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Rendered pages cached in memory (default 50 MB). The container has 512Mi in all.
  cacheMaxMemorySize: 32 * 1024 * 1024,
  // Large server-only SDKs are loaded from node_modules at run time instead of bundled:
  // it keeps the build under the build server's memory limit.
  serverExternalPackages: ["@anthropic-ai/sdk", "@aws-sdk/client-s3", "@aws-sdk/s3-request-presigner"],
  // Docker image: small self-contained server. Lint and types are checked before pushing.
  ...(dockerBuild ? { output: "standalone" as const, eslint: { ignoreDuringBuilds: true }, typescript: { ignoreBuildErrors: true } } : {}),
  // Files read at runtime by the per-listing Open Graph image route.
  outputFileTracingIncludes: {
    "/**/opengraph-image*": [
      "./node_modules/@fontsource/montserrat/files/montserrat-latin-900-italic.woff",
      "./node_modules/@fontsource/inter/files/inter-latin-700-normal.woff",
      "./public/brand/logo-horizontal.png",
      "./public/placeholders/**",
    ],
  },
  images: {
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    deviceSizes: [360, 480, 640, 768, 1024, 1280, 1600],
  },
  experimental: {
    webpackMemoryOptimizations: true,
    // Docker builds run on small build servers: one worker keeps peak memory low.
    ...(dockerBuild ? { cpus: 1, webpackBuildWorker: false } : {}),
    serverActions: {
      bodySizeLimit: "12mb",
      allowedOrigins: ["brokersodo.com", "www.brokersodo.com", "*.app.aletcloud.com"],
    },
    optimizePackageImports: ["lucide-react", "framer-motion", "recharts"],
  },
  webpack(config, { dev }) {
    // Docker builds start fresh every time, so webpack's cache only costs memory there.
    if (dockerBuild && !dev) config.cache = false;
    return config;
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default withNextIntl(nextConfig);
