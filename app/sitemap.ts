import type { MetadataRoute } from "next";
import { site, indexable } from "@/lib/site";
import { rpc, connect } from "@/lib/neon";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!indexable) return [];
  const pages = [{ url: site + "/" }, { url: site + "/privacy" }];
  try {
    const db = connect();
    const items = await rpc<string[]>("sw_sitemap", {}, db);
    for (const id of items) pages.push({ url: site + "/item/" + id });
  } catch {}
  return pages;
}
