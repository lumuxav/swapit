/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_SWAPIT_DEMO:
      process.env.VERCEL_ENV !== "production" &&
      (process.env.SWAPIT_LOCAL_DEMO === "1" ||
        (process.env.VERCEL_ENV === "preview" &&
          process.env.SWAPIT_PREVIEW_LIVE !== "1"))
        ? "1"
        : "0",
  },
};
export default nextConfig;
