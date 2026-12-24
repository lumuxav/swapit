import type { Metadata } from "next";
import { site, indexable } from "@/lib/site";
import { rpc, connect } from "@/lib/neon";
import { browseArgs, type Listing } from "@/lib/types";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  if (indexable && /^[0-9a-f-]{36}$/.test(id)) {
    try {
      const [item] = await rpc<Listing[]>(
        "sw_browse",
        { ...browseArgs, p_id: id },
        connect(),
      );
      if (item) {
        const title = item.title + " · SwapIt Uganda",
          description =
            "Looking for " + item.wants + " near " + item.area + ".",
          url = site + "/item/" + id;
        return {
          title,
          description,
          alternates: { canonical: url },
          openGraph: {
            title,
            description,
            url,
            images: [site + "/swapit-share.png"],
          },
        };
      }
    } catch {}
  }
  return { robots: { index: false } };
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
