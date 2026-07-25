import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pdf-parse pulls in pdfjs-dist + a native @napi-rs/canvas binary to
  // polyfill DOMMatrix/ImageData for text-position math. Its optional/dynamic
  // require of that native package isn't picked up by static bundling, so it
  // silently goes missing from the deployed serverless function unless these
  // are left external and resolved from node_modules at runtime instead.
  serverExternalPackages: ["pdf-parse", "pdfjs-dist", "@napi-rs/canvas"],
};

export default nextConfig;
