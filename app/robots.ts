import type { MetadataRoute } from "next";
import { site, indexable } from "@/lib/site";
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      disallow: indexable
        ? [
            "/api/",
            "/admin",
            "/swaps",
            "/post",
            "/alerts",
            "/account",
            "/matches",
            "/saved",
            "/groups",
            "/member/",
            "/login",
            "/signup",
          ]
        : ["/"],
    },
    sitemap: site + "/sitemap.xml",
  };
}
