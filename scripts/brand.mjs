// Export the approved vectors for the web and Expo. Run from the repository root.
import { readFile, mkdir } from "node:fs/promises";
import sharp from "sharp";
const icon = await readFile("app/icon.svg", "utf8");
const logo = await readFile("public/swapit-logo.svg", "utf8");
const teal = "#0E5A66";
const arrows = icon.match(/<path [^>]+\/>/g)?.join("");
if (!arrows || !logo.includes(arrows.split("/>")[0]))
  throw Error("Check both SwapIt SVG sources");
const canvas = (content, width = 240, height = 240) =>
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
  width +
  " " +
  height +
  '" width="' +
  width +
  '" height="' +
  height +
  '">' +
  content +
  "</svg>";
const tile = '<rect width="240" height="240" fill="' + teal + '"/>';
const exportPNG = async (svg, width, file, opaque = false) => {
  let image = sharp(Buffer.from(svg), { density: 288 }).resize({ width });
  if (opaque) image = image.flatten({ background: teal });
  return image.png({ compressionLevel: 9 }).toFile(file);
};
await mkdir("mobile/assets", { recursive: true });
for (const size of [192, 512])
  await exportPNG(icon, size, "public/swapit-" + size + ".png");
await exportPNG(canvas(tile + arrows), 180, "public/swapit-apple.png", true);
await exportPNG(
  canvas(
    tile + '<g transform="translate(18 18) scale(.85)">' + arrows + "</g>",
  ),
  512,
  "public/swapit-maskable.png",
  true,
);
await exportPNG(canvas(tile + arrows), 1024, "mobile/assets/icon.png", true);
await exportPNG(
  canvas('<g transform="translate(36 36) scale(.7)">' + arrows + "</g>"),
  1024,
  "mobile/assets/adaptive.png",
);
await exportPNG(logo, 442, "mobile/assets/logo.png");
const share = canvas(
  `
<rect width="1200" height="630" fill="#E4F5EF"/>
<path d="M-95 234Q43 -47 440 -64M810 702Q1230 655 1300 319" fill="none" stroke="#C3E9DD" stroke-width="145"/>
<path d="M940 526Q1020 495 1063 429L1062 464M1063 429L1028 437" stroke="#F2A33A" stroke-width="13" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
<g transform="translate(158 195)">${logo.replace(/^<svg[^>]*>/, "").replace("</svg>", "")}</g>`,
  1200,
  630,
);
await exportPNG(share, 1200, "public/swapit-share.png", true);
