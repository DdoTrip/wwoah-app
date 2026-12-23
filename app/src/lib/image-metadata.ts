export type SupportedImage = {
  bytes: Uint8Array<ArrayBuffer>;
  extension: "jpg" | "png";
  contentType: "image/jpeg" | "image/png";
};

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Ancillary PNG chunks that may carry personal data (EXIF, text, timestamps). */
const PNG_METADATA_CHUNKS: ReadonlySet<string> = new Set(["eXIf", "tEXt", "iTXt", "zTXt", "tIME"]);

function concat(parts: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const output = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;

  for (const part of parts) {
    output.set(part, offset);
    offset += part.length;
  }

  return output;
}

/** Returns the offset of the first marker after entropy-coded scan data. */
function findScanEnd(bytes: Uint8Array, start: number): number {
  let offset = start;

  while (offset + 1 < bytes.length) {
    const next = bytes[offset + 1];
    const isStuffedByte = next === 0x00;
    const isRestartMarker = next >= 0xd0 && next <= 0xd7;

    if (bytes[offset] === 0xff && next !== 0xff && !isStuffedByte && !isRestartMarker) {
      return offset;
    }

    offset += 1;
  }

  return bytes.length;
}

/**
 * Drops APP1 (EXIF/XMP, including GPS), APP13 (IPTC) and comment segments,
 * plus anything after the end-of-image marker (for example embedded previews
 * with their own EXIF). ICC colour profiles (APP2) are preserved.
 */
function stripJpeg(bytes: Uint8Array): Uint8Array<ArrayBuffer> | null {
  const parts: Uint8Array[] = [bytes.subarray(0, 2)];
  let offset = 2;

  while (offset + 2 <= bytes.length) {
    if (bytes[offset] !== 0xff) {
      return null;
    }

    const marker = bytes[offset + 1];

    if (marker === 0xd9) {
      parts.push(bytes.subarray(offset, offset + 2));
      return concat(parts);
    }

    if (offset + 4 > bytes.length) {
      return null;
    }

    const length = (bytes[offset + 2] << 8) | bytes[offset + 3];
    const segmentEnd = offset + 2 + length;

    if (length < 2 || segmentEnd > bytes.length) {
      return null;
    }

    const end = marker === 0xda ? findScanEnd(bytes, segmentEnd) : segmentEnd;

    if (marker !== 0xe1 && marker !== 0xed && marker !== 0xfe) {
      parts.push(bytes.subarray(offset, end));
    }

    offset = end;
  }

  return null;
}

function stripPng(bytes: Uint8Array): Uint8Array<ArrayBuffer> | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const parts: Uint8Array[] = [bytes.subarray(0, PNG_SIGNATURE.length)];
  let offset = PNG_SIGNATURE.length;

  while (offset + 12 <= bytes.length) {
    const end = offset + 12 + view.getUint32(offset);

    if (end > bytes.length) {
      return null;
    }

    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8));

    if (!PNG_METADATA_CHUNKS.has(type)) {
      parts.push(bytes.subarray(offset, end));
    }

    if (type === "IEND") {
      return concat(parts);
    }

    offset = end;
  }

  return null;
}

/**
 * Detects the real format from its bytes and removes personal metadata.
 * Returns null for unsupported or malformed images.
 */
export function sanitizeImage(bytes: Uint8Array): SupportedImage | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    const clean = stripJpeg(bytes);
    return clean && { bytes: clean, extension: "jpg", contentType: "image/jpeg" };
  }

  if (PNG_SIGNATURE.every((value, index) => bytes[index] === value)) {
    const clean = stripPng(bytes);
    return clean && { bytes: clean, extension: "png", contentType: "image/png" };
  }

  return null;
}
