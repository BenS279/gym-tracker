const MAX_LOGO_CHARS = 120_000;
const MAX_DIMENSION = 192;
const JPEG_QUALITY = 0.82;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read image."));
    img.src = src;
  });
}

async function resizeDataUrl(dataUrl: string): Promise<string> {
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
  return canvas.toDataURL("image/jpeg", JPEG_QUALITY);
}

/** Shrink coach logos so saves stay fast and under API limits. */
export async function compressLogoDataUrl(dataUrl: string | null): Promise<string | null> {
  if (!dataUrl?.trim()) return null;
  if (dataUrl.length <= MAX_LOGO_CHARS) return dataUrl;
  try {
    const resized = await resizeDataUrl(dataUrl);
    if (resized.length <= MAX_LOGO_CHARS) return resized;
    return resized.slice(0, MAX_LOGO_CHARS);
  } catch {
    return null;
  }
}

export async function compressLogoFile(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const dataUrl = await resizeDataUrl(objectUrl);
    if (dataUrl.length > MAX_LOGO_CHARS) {
      throw new Error("Logo is too large after compression. Use a smaller image.");
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
