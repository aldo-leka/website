/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  outputFileTracingIncludes: {
    "/*": ["./messages/*.json"],
  },
  poweredByHeader: false,
  // Title, canonical and language links are in the <head> for everybody. By default Next.js sends them later, in the
  // body, to browsers and to Googlebot, and Google only counts language links it finds in the <head>.
  htmlLimitedBots: /.*/,
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "(?:www\\.)?aldo\\.al" }],
        destination: "https://aldoleka.com/:path*",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        // The drawings come round again and again. A changed drawing gets a new file name.
        source: "/art/wallpaper/:file",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};
export default nextConfig;
