import { File, FileMode } from "expo-file-system";

/**
 * Phones write where a video was recorded, and on which device, inside the
 * file. Nothing else needs those boxes, so they are erased before uploading.
 *
 * An MP4 is a tree of boxes: a 4-byte size, a 4-byte type and the content.
 * Erased boxes keep their size and become empty `free` space, because the
 * rest of the file refers to the video data by its position.
 */

const CONTAINERS: ReadonlySet<string> = new Set(["moov", "trak"]);
/** User data, metadata, and extensions such as XMP. */
const PERSONAL: ReadonlySet<string> = new Set(["udta", "meta", "uuid"]);

const FREE = new Uint8Array([0x66, 0x72, 0x65, 0x65]);
const HEADER_BYTES = 8;
const LONG_HEADER_BYTES = 16;
const ERASE_CHUNK_BYTES = 64 * 1024;

type ByteFile = {
  offset: number | null;
  readBytes: (length: number) => Uint8Array;
  writeBytes: (bytes: Uint8Array) => void;
};

type Box = { type: string; start: number; contentStart: number; end: number };

function readBox(file: ByteFile, start: number, limit: number): Box {
  file.offset = start;

  const bytes = file.readBytes(Math.min(LONG_HEADER_BYTES, limit - start));

  if (bytes.length < HEADER_BYTES) {
    throw new Error("The video file is damaged.");
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const type = String.fromCharCode(...bytes.subarray(4, HEADER_BYTES));

  let size = view.getUint32(0);
  let headerBytes = HEADER_BYTES;

  if (size === 0) {
    // The last box runs to the end.
    size = limit - start;
  } else if (size === 1 && bytes.length === LONG_HEADER_BYTES) {
    size = view.getUint32(8) * 2 ** 32 + view.getUint32(12);
    headerBytes = LONG_HEADER_BYTES;
  }

  if (size < headerBytes || start + size > limit) {
    throw new Error("The video file is damaged.");
  }

  return { type, start, contentStart: start + headerBytes, end: start + size };
}

function eraseBox(file: ByteFile, box: Box): void {
  file.offset = box.start + 4;
  file.writeBytes(FREE);

  file.offset = box.contentStart;

  for (let left = box.end - box.contentStart; left > 0; left -= ERASE_CHUNK_BYTES) {
    file.writeBytes(new Uint8Array(Math.min(left, ERASE_CHUNK_BYTES)));
  }
}

function eraseWithin(file: ByteFile, start: number, end: number): void {
  let offset = start;

  // Some writers close a container with fewer bytes than a box needs.
  while (offset + HEADER_BYTES <= end) {
    const box = readBox(file, offset, end);

    if (PERSONAL.has(box.type)) {
      eraseBox(file, box);
    } else if (CONTAINERS.has(box.type)) {
      eraseWithin(file, box.contentStart, box.end);
    }

    offset = box.end;
  }
}

/**
 * Erases the location and device of a video, in the app's own copy of it.
 * Throws if the file cannot be read as MP4: then it must not be uploaded.
 */
export function eraseVideoMetadata(uri: string): void {
  const file = new File(uri);
  const handle = file.open(FileMode.ReadWrite);

  try {
    eraseWithin(handle, 0, file.size);
  } finally {
    handle.close();
  }
}
