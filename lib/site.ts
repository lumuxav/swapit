export const site = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://swapit-theta.vercel.app"
).replace(/\/+$/, "");
export const indexable =
  process.env.NEXT_PUBLIC_SWAPIT_DEMO !== "1" &&
  process.env.VERCEL_ENV !== "preview";
