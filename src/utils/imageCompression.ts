/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const MAX_CHUNK_CHARS = 200_000;
export const MAX_LABEL_CHUNKS = 12; // ~2.4 MB max encoded compressed label
export const MAX_AD_CHUNKS = 12; // ~2.4 MB max encoded compressed attached ad
export const MAX_PRODUCT_CHUNKS = 8; // ~1.6 MB max encoded compressed product photo
export const MAX_THUMB_CHARS = 30_000; // stays below blueprint 32,000 limit
const MAX_INPUT_FILE_BYTES = 20 * 1024 * 1024; // 20 MB raw file safety cap

export interface CompressedImageResult {
  dataUrl: string;
  thumbDataUrl: string;
  mimeType: string;
  naturalWidth: number;
  naturalHeight: number;
  originalWidth: number;
  originalHeight: number;
  byteEstimate: number;
}

export function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(
        new Error(
          'No se pudo leer esta imagen. Usa un archivo PNG, JPG, WebP o SVG válido.'
        )
      );
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.readAsDataURL(file);
  });
}

function hasTransparency(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
  try {
    const sampleW = Math.min(width, 200);
    const sampleH = Math.min(height, 200);
    const data = ctx.getImageData(0, 0, sampleW, sampleH).data;
    for (let i = 3; i < data.length; i += 16) {
      if (data[i] < 245) return true;
    }
  } catch {
    return false;
  }
  return false;
}

function renderScaledCanvas(
  img: HTMLImageElement,
  origW: number,
  origH: number,
  maxDimension: number
): { canvas: HTMLCanvasElement; w: number; h: number } {
  const scale = Math.min(1, maxDimension / Math.max(origW, origH));
  const w = Math.max(1, Math.round(origW * scale));
  const h = Math.max(1, Math.round(origH * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('El navegador no pudo procesar la imagen.');
  ctx.drawImage(img, 0, 0, w, h);
  return { canvas, w, h };
}

function generateThumbnailDataUrl(img: HTMLImageElement, origW: number, origH: number): string {
  const { canvas } = renderScaledCanvas(img, origW, origH, 160);
  let thumb = canvas.toDataURL('image/webp', 0.72);
  if (thumb.length > MAX_THUMB_CHARS) {
    thumb = canvas.toDataURL('image/jpeg', 0.68);
  }
  if (thumb.length > MAX_THUMB_CHARS) {
    const tiny = renderScaledCanvas(img, origW, origH, 96).canvas;
    thumb = tiny.toDataURL('image/jpeg', 0.6);
  }
  return thumb.length <= MAX_THUMB_CHARS ? thumb : '';
}

function compressDataUrlToFit(
  img: HTMLImageElement,
  origW: number,
  origH: number,
  maxDimension: number,
  maxChunks: number
): { dataUrl: string; mimeType: string; w: number; h: number } {
  const maxAllowedChars = maxChunks * MAX_CHUNK_CHARS;
  const dimensions = [maxDimension, Math.round(maxDimension * 0.8), Math.round(maxDimension * 0.6), 900];
  const qualities = [0.88, 0.8, 0.72, 0.62];

  // Check if transparent on small canvas first
  const probe = renderScaledCanvas(img, origW, origH, 180);
  const probeCtx = probe.canvas.getContext('2d');
  const keepAlpha = probeCtx ? hasTransparency(probeCtx, probe.w, probe.h) : false;

  for (const dim of dimensions) {
    const { canvas, w, h } = renderScaledCanvas(img, origW, origH, dim);
    if (keepAlpha) {
      // WebP supports transparency at much smaller size than PNG
      for (const q of qualities) {
        const webpUrl = canvas.toDataURL('image/webp', q);
        if (webpUrl.startsWith('data:image/webp') && webpUrl.length <= maxAllowedChars) {
          return { dataUrl: webpUrl, mimeType: 'image/webp', w, h };
        }
      }
      const pngUrl = canvas.toDataURL('image/png');
      if (pngUrl.length <= maxAllowedChars) {
        return { dataUrl: pngUrl, mimeType: 'image/png', w, h };
      }
    } else {
      for (const q of qualities) {
        const webpUrl = canvas.toDataURL('image/webp', q);
        if (webpUrl.startsWith('data:image/webp') && webpUrl.length <= maxAllowedChars) {
          return { dataUrl: webpUrl, mimeType: 'image/webp', w, h };
        }
      }
      for (const q of qualities) {
        const jpgUrl = canvas.toDataURL('image/jpeg', q);
        if (jpgUrl.length <= maxAllowedChars) {
          return { dataUrl: jpgUrl, mimeType: 'image/jpeg', w, h };
        }
      }
    }
  }

  throw new Error(
    'La imagen sigue siendo demasiado pesada incluso comprimida. Prueba con una versión más ligera (JPG/WebP).'
  );
}

export async function compressImageFile(
  file: File,
  kind: 'label' | 'product' | 'ad'
): Promise<CompressedImageResult> {
  if (file.size > MAX_INPUT_FILE_BYTES) {
    throw new Error('El archivo supera el máximo permitido de 20 MB.');
  }

  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.heic') || lowerName.endsWith('.heif') || file.type === 'image/heic') {
    throw new Error('El formato HEIC no es compatible en este navegador. Conviértela a JPG o PNG.');
  }
  if (lowerName.endsWith('.pdf') || file.type === 'application/pdf') {
    throw new Error('No se admiten archivos PDF directamente. Exporta tu etiqueta como PNG o JPG.');
  }
  if (file.type && !file.type.startsWith('image/')) {
    throw new Error('Selecciona un archivo de imagen válido (PNG, JPG, WebP o SVG).');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadHtmlImage(rawDataUrl);
  const origW = img.naturalWidth || 1200;
  const origH = img.naturalHeight || 600;

  if (origW < 1 || origH < 1) {
    throw new Error('La imagen no tiene dimensiones válidas.');
  }

  const maxDim = kind === 'product' ? 1000 : 1600;
  const maxChunks =
    kind === 'label' ? MAX_LABEL_CHUNKS : kind === 'ad' ? MAX_AD_CHUNKS : MAX_PRODUCT_CHUNKS;

  const { dataUrl, mimeType, w, h } = compressDataUrlToFit(img, origW, origH, maxDim, maxChunks);
  const thumbDataUrl = generateThumbnailDataUrl(img, origW, origH);

  return {
    dataUrl,
    thumbDataUrl,
    mimeType,
    naturalWidth: w,
    naturalHeight: h,
    originalWidth: origW,
    originalHeight: origH,
    byteEstimate: Math.round((dataUrl.length * 3) / 4),
  };
}

export async function compressDataUrl(
  src: string,
  kind: 'label' | 'product' | 'ad'
): Promise<CompressedImageResult> {
  const img = await loadHtmlImage(src);
  const origW = img.naturalWidth || 1200;
  const origH = img.naturalHeight || 600;
  const maxDim = kind === 'product' ? 1000 : 1600;
  const maxChunks =
    kind === 'label' ? MAX_LABEL_CHUNKS : kind === 'ad' ? MAX_AD_CHUNKS : MAX_PRODUCT_CHUNKS;
  const { dataUrl, mimeType, w, h } = compressDataUrlToFit(img, origW, origH, maxDim, maxChunks);
  const thumbDataUrl = generateThumbnailDataUrl(img, origW, origH);

  return {
    dataUrl,
    thumbDataUrl,
    mimeType,
    naturalWidth: w,
    naturalHeight: h,
    originalWidth: origW,
    originalHeight: origH,
    byteEstimate: Math.round((dataUrl.length * 3) / 4),
  };
}

export function splitIntoChunks(dataUrl: string, chunkSize = MAX_CHUNK_CHARS): string[] {
  if (!dataUrl) return [];
  const chunks: string[] = [];
  for (let i = 0; i < dataUrl.length; i += chunkSize) {
    chunks.push(dataUrl.slice(i, i + chunkSize));
  }
  return chunks;
}

export function inferMimeType(dataUrl: string): string {
  const match = /^data:([^;,]+)[;,]/.exec(dataUrl);
  return (match?.[1] || 'image/webp').slice(0, 60);
}
