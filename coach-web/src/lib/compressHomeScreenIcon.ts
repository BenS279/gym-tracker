const MAX_ICON_CHARS = 120_000;
const MAX_DIMENSION = 180;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read image."));
    img.src = src;
  });
}

async function resizeIconDataUrl(dataUrl: string): Promise<string> {
  const img = await loadImage(dataUrl);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height, 1));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL("image/png");
}

export async function compressHomeScreenIconDataUrl(
  dataUrl: string | null
): Promise<string | null> {
  if (!dataUrl?.trim()) return null;
  try {
    const resized = await resizeIconDataUrl(dataUrl);
    if (resized.length <= MAX_ICON_CHARS) return resized;
    return resized.slice(0, MAX_ICON_CHARS);
  } catch {
    return null;
  }
}

export async function compressHomeScreenIconFile(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const dataUrl = await resizeIconDataUrl(objectUrl);
    if (dataUrl.length > MAX_ICON_CHARS) {
      throw new Error("Icon is too large after compression. Use a smaller image.");
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
