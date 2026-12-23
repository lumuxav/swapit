const supported = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const extensions = [".jpg", ".jpeg", ".jfif", ".png", ".webp", ".avif"];
export const photoTypes = [...supported, ...extensions].join(",");

async function decode(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file);
    } catch {
      // Some mobile browsers can display an image but cannot create its bitmap.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () =>
        reject(Error("Could not read this photo. Try a different JPG or PNG."));
      img.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Re-encode the image to strip location metadata and keep listing transfers small.
export async function compress(file: File, avatar = false) {
  if (
    (!supported.includes(file.type) &&
      !(
        ["", "application/octet-stream", "image/jpg", "image/pjpeg"].includes(
          file.type,
        ) && extensions.some((ext) => file.name.toLowerCase().endsWith(ext))
      )) ||
    !file.size ||
    file.size > 12 * 1024 * 1024
  )
    throw Error("Choose a JPG, PNG, WebP or AVIF up to 12 MB.");
  const src = await decode(file);
  try {
    const canvas = document.createElement("canvas");
    for (const width of avatar ? [240, 180, 128] : [800, 640, 480, 320]) {
      const scale = Math.min(1, width / Math.max(src.width, src.height));
      canvas.width = Math.max(1, Math.round(src.width * scale));
      canvas.height = Math.max(1, Math.round(src.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw Error("Try a smaller photo.");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
      const jpeg = canvas.toDataURL("image/jpeg", 0.78);
      if (
        jpeg.startsWith("data:image/jpeg;base64,/9j/") &&
        jpeg.length <= (avatar ? 36000 : 120000)
      )
        return jpeg;
    }
    throw Error("Try a smaller photo.");
  } finally {
    if ("close" in src) src.close();
  }
}
