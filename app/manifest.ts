import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "SwapIt Uganda",
    short_name: "SwapIt",
    description: "Trade goods close to home in Uganda.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0e5a66",
    icons: [
      ...[192, 512].map((s) => ({
        src: "/swapit-" + s + ".png",
        type: "image/png",
        sizes: s + "x" + s,
      })),
      {
        src: "/swapit-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      { name: "Post item", url: "/post" },
      { name: "My swaps", url: "/swaps" },
    ],
  };
}
