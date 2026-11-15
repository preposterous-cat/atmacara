import type { NextConfig } from "next";

/**
 * Supabase Storage serves public assets from
 * `<project>.supabase.co/storage/v1/object/public/...`. Allow next/image to
 * optimize those URLs without weakening the allow-list for every host.
 */
function getSupabaseImagePatterns(): NonNullable<
  NonNullable<NextConfig["images"]>["remotePatterns"]
> {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  let hostname: string | null = null;

  try {
    hostname = rawUrl ? new URL(rawUrl).hostname : null;
  } catch {
    hostname = null;
  }

  return [
    {
      protocol: "https",
      hostname: hostname ?? "**.supabase.co",
      pathname: "/storage/v1/object/public/**",
    },
  ];
}

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
    // Event banner / virtual background uploads go through a Server Action.
    // The 1 MB default is too small for 3 MB images plus multipart overhead.
    serverActions: {
      bodySizeLimit: "6mb",
    },
  },
  images: {
    remotePatterns: getSupabaseImagePatterns(),
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
