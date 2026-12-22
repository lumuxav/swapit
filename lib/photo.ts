// Re-encode the image to strip location metadata and keep listing transfers small.
export async function compress(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 12 * 1024 * 1024
  )
    throw Error("Choose a JPG, PNG or WebP up to 12 MB.");
  const src = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    for (const width of [800, 640, 480, 320]) {
      const scale = Math.min(1, width / Math.max(src.width, src.height));
      canvas.width = Math.max(1, Math.round(src.width * scale));
      canvas.height = Math.max(1, Math.round(src.height * scale));
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
      const jpeg = canvas.toDataURL("image/jpeg", 0.78);
      if (jpeg.length <= 120000) return jpeg;
    }
    throw Error("Try a smaller photo.");
  } finally {
    src.close();
  }
}
