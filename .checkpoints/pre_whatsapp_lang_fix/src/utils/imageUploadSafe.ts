/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Safe Image Compression, Duplicate Upload Prevention & Replacement Fallback
 */

export interface SafeImageProcessResult {
  ok: boolean;
  dataUrl?: string;
  deduplicated?: boolean;
  error?: string;
}

const processedImageCache = new Map<string, string>();

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:image/')) {
        resolve(reader.result);
      } else {
        reject(new Error('Selected file is not a valid image.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Unable to decode selected image file.'));
    img.src = src;
  });
}

export async function compressAndDedupeImageFile(
  file: File,
  maxDimension = 960,
  quality = 0.78
): Promise<SafeImageProcessResult> {
  try {
    if (!file || !file.type.startsWith('image/')) {
      return { ok: false, error: 'Please choose a valid PNG, JPG, or WebP image file.' };
    }
    if (file.size > 15 * 1024 * 1024) {
      return { ok: false, error: 'Image is larger than 15 MB. Please select a smaller file.' };
    }

    const fingerprint = `${file.name}::${file.size}::${file.lastModified}`;
    const cached = processedImageCache.get(fingerprint);
    if (cached) {
      return { ok: true, dataUrl: cached, deduplicated: true };
    }

    const rawDataUrl = await readFileAsDataUrl(file);
    const img = await loadImageElement(rawDataUrl);

    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) {
      return { ok: false, error: 'Image dimensions are invalid; existing image preserved.' };
    }

    let targetW = width;
    let targetH = height;
    if (width > maxDimension || height > maxDimension) {
      const ratio = Math.min(maxDimension / width, maxDimension / height);
      targetW = Math.max(1, Math.round(width * ratio));
      targetH = Math.max(1, Math.round(height * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      processedImageCache.set(fingerprint, rawDataUrl);
      return { ok: true, dataUrl: rawDataUrl, deduplicated: false };
    }

    ctx.drawImage(img, 0, 0, targetW, targetH);
    let compressed = canvas.toDataURL('image/webp', quality);
    if (!compressed.startsWith('data:image/webp')) {
      compressed = canvas.toDataURL('image/jpeg', quality);
    }

    const finalUrl = compressed.length < rawDataUrl.length ? compressed : rawDataUrl;
    processedImageCache.set(fingerprint, finalUrl);
    return { ok: true, dataUrl: finalUrl, deduplicated: false };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || 'Image processing failed; previous image preserved.'
    };
  }
}
