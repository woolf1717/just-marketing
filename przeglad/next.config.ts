import type { NextConfig } from "next";

// Aplikacja leży w podkatalogu repozytorium i nie korzysta z plików spoza niego.
const nextConfig: NextConfig = { turbopack: { root: process.cwd() } };

export default nextConfig;
