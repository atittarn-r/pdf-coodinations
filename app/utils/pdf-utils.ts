// Utility constants and functions

export const PT_TO_MM = 25.4 / 72; // Point to millimeter conversion

export const STORAGE_KEY = 'pdf-coordinate-viewer-points';
export const PDF_CACHE_KEY = 'pdf-coordinate-viewer-pdf-cache';
export const CHUNK_SIZE = 0x8000; // Prevent exceeding call stack when converting large PDFs

export const clamp = (v: number, min: number, max: number): number => 
  Math.max(min, Math.min(max, v));

export const bytesToBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
    binary += String.fromCharCode.apply(
      null,
      Array.from(bytes.subarray(i, i + CHUNK_SIZE))
    );
  }
  return btoa(binary);
};

export const base64ToBytes = (base64: string): Uint8Array => {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};
