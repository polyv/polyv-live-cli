/**
 * @fileoverview QR code encoder and PNG renderer without dependencies
 *
 * Byte mode, error correction level M, versions 1 to 10 (up to 213 bytes), which covers
 * every link this CLI prints. The layout follows ISO/IEC 18004.
 */

import { deflateSync } from 'zlib';

/** [total codewords, error-correction codewords, blocks] of each version at level M */
const BLOCKS: Readonly<Record<number, readonly [number, number, number]>> = {
  1: [26, 10, 1],
  2: [44, 16, 1],
  3: [70, 26, 1],
  4: [100, 36, 2],
  5: [134, 48, 2],
  6: [172, 64, 4],
  7: [196, 72, 4],
  8: [242, 88, 4],
  9: [292, 110, 5],
  10: [346, 130, 5],
};
const MAX_VERSION = 10;

/** Pixels per module and modules of quiet zone in the rendered image */
const SCALE = 8;
const MARGIN = 4;

// Galois field GF(256) with the QR primitive polynomial 0x11D
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
{
  let value = 1;
  for (let i = 0; i < 255; i += 1) {
    EXP[i] = value;
    LOG[value] = i;
    value <<= 1;
    if (value & 0x100) {
      value ^= 0x11d;
    }
  }
  for (let i = 255; i < 512; i += 1) {
    EXP[i] = EXP[i - 255] ?? 0;
  }
}

function gfMultiply(a: number, b: number): number {
  if (a === 0 || b === 0) {
    return 0;
  }
  return EXP[(LOG[a] ?? 0) + (LOG[b] ?? 0)] ?? 0;
}

/** Error-correction codewords of one block: the remainder of the data over the generator polynomial */
function reedSolomonRemainder(data: readonly number[], degree: number): number[] {
  const divisor = new Array<number>(degree).fill(0);
  divisor[degree - 1] = 1;
  for (let i = 0; i < degree; i += 1) {
    for (let j = 0; j < degree; j += 1) {
      divisor[j] = gfMultiply(divisor[j] ?? 0, EXP[i] ?? 0) ^ (divisor[j + 1] ?? 0);
    }
  }

  const remainder = new Array<number>(degree).fill(0);
  for (const byte of data) {
    const factor = byte ^ (remainder[0] ?? 0);
    remainder.shift();
    remainder.push(0);
    for (let i = 0; i < degree; i += 1) {
      remainder[i] = (remainder[i] ?? 0) ^ gfMultiply(divisor[i] ?? 0, factor);
    }
  }
  return remainder;
}

function selectVersion(byteLength: number): number {
  for (let version = 1; version <= MAX_VERSION; version += 1) {
    const [total, correction] = BLOCKS[version] ?? [0, 0, 0];
    const countBits = version < 10 ? 8 : 16;
    if (byteLength * 8 <= (total - correction) * 8 - 4 - countBits) {
      return version;
    }
  }
  return 0;
}

/** Data codewords with error correction, interleaved in the order the symbol carries them */
function buildCodewords(bytes: readonly number[], version: number): number[] {
  const [total, correction, blockCount] = BLOCKS[version] ?? [0, 0, 0];
  const dataTotal = total - correction;
  const bits: number[] = [];
  const push = (value: number, length: number): void => {
    for (let i = length - 1; i >= 0; i -= 1) {
      bits.push((value >>> i) & 1);
    }
  };

  push(4, 4);
  push(bytes.length, version < 10 ? 8 : 16);
  for (const byte of bytes) {
    push(byte, 8);
  }
  push(0, Math.min(4, dataTotal * 8 - bits.length));
  if (bits.length % 8 !== 0) {
    push(0, 8 - (bits.length % 8));
  }

  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let value = 0;
    for (let j = 0; j < 8; j += 1) {
      value = (value << 1) | (bits[i + j] ?? 0);
    }
    data.push(value);
  }
  for (let pad = 0xec; data.length < dataTotal; pad ^= 0xec ^ 0x11) {
    data.push(pad);
  }

  // The short blocks come first, the blocks with one more codeword last
  const correctionPerBlock = correction / blockCount;
  const shortLength = Math.floor(dataTotal / blockCount);
  const longBlocks = dataTotal - shortLength * blockCount;
  const dataBlocks: number[][] = [];
  const correctionBlocks: number[][] = [];
  let offset = 0;
  for (let block = 0; block < blockCount; block += 1) {
    const length = shortLength + (block >= blockCount - longBlocks ? 1 : 0);
    const slice = data.slice(offset, offset + length);
    offset += length;
    dataBlocks.push(slice);
    correctionBlocks.push(reedSolomonRemainder(slice, correctionPerBlock));
  }

  const codewords: number[] = [];
  for (let i = 0; i <= shortLength; i += 1) {
    for (const block of dataBlocks) {
      if (i < block.length) {
        codewords.push(block[i] ?? 0);
      }
    }
  }
  for (let i = 0; i < correctionPerBlock; i += 1) {
    for (const block of correctionBlocks) {
      codewords.push(block[i] ?? 0);
    }
  }
  return codewords;
}

function alignmentPositions(version: number, size: number): number[] {
  if (version === 1) {
    return [6];
  }
  const count = Math.floor(version / 7) + 2;
  const step = Math.floor((version * 4 + count * 2 + 1) / (count * 2 - 2)) * 2;
  const positions = new Array<number>(count).fill(6);
  positions[count - 1] = size - 7;
  for (let i = count - 2; i >= 1; i -= 1) {
    positions[i] = (positions[i + 1] ?? 0) - step;
  }
  return positions;
}

function bch(value: number, degree: number, polynomial: number): number {
  let remainder = value;
  for (let i = 0; i < degree; i += 1) {
    remainder = (remainder << 1) ^ ((remainder >>> (degree - 1)) * polynomial);
  }
  return remainder & ((1 << degree) - 1);
}

const MASKS: ReadonlyArray<(x: number, y: number) => boolean> = [
  (x, y) => (x + y) % 2 === 0,
  (_x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

interface Placed {
  size: number;
  modules: Uint8Array[];
  isFunction: Uint8Array[];
}

/** Function patterns and the raw data bits, before any mask is applied */
function place(version: number, codewords: readonly number[]): Placed {
  const size = version * 4 + 17;
  const modules = Array.from({ length: size }, () => new Uint8Array(size));
  const isFunction = Array.from({ length: size }, () => new Uint8Array(size));
  const set = (x: number, y: number, dark: boolean): void => {
    const row = modules[y];
    const flags = isFunction[y];
    if (row && flags) {
      row[x] = dark ? 1 : 0;
      flags[x] = 1;
    }
  };

  for (let i = 0; i < size; i += 1) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  const finder = (cx: number, cy: number): void => {
    for (let dy = -4; dy <= 4; dy += 1) {
      for (let dx = -4; dx <= 4; dx += 1) {
        const distance = Math.max(Math.abs(dx), Math.abs(dy));
        const x = cx + dx;
        const y = cy + dy;
        if (x >= 0 && x < size && y >= 0 && y < size) {
          set(x, y, distance !== 2 && distance !== 4);
        }
      }
    }
  };
  finder(3, 3);
  finder(size - 4, 3);
  finder(3, size - 4);

  const positions = alignmentPositions(version, size);
  const last = positions[positions.length - 1] ?? 0;
  for (const y of positions) {
    for (const x of positions) {
      const corner = (x === 6 && y === 6) || (x === 6 && y === last) || (y === 6 && x === last);
      if (corner) {
        continue;
      }
      for (let dy = -2; dy <= 2; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    }
  }

  // (8,6) and (6,8) belong to the timing patterns, not to the format information
  for (let i = 0; i < 8; i += 1) {
    if (i !== 6) {
      set(8, i, false);
      set(i, 8, false);
    }
    set(8, size - 1 - i, false);
    set(size - 1 - i, 8, false);
  }
  set(8, 8, false);

  if (version >= 7) {
    const bits = (version << 12) | bch(version, 12, 0x1f25);
    for (let i = 0; i < 18; i += 1) {
      const bit = ((bits >>> i) & 1) === 1;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      set(a, b, bit);
      set(b, a, bit);
    }
  }

  let bitIndex = 0;
  const totalBits = codewords.length * 8;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) {
      right = 5;
    }
    for (let vert = 0; vert < size; vert += 1) {
      for (let j = 0; j < 2; j += 1) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        const row = modules[y];
        const flags = isFunction[y];
        if (row && flags && !flags[x] && bitIndex < totalBits) {
          row[x] = ((codewords[Math.floor(bitIndex / 8)] ?? 0) >>> (7 - (bitIndex & 7))) & 1;
          bitIndex += 1;
        }
      }
    }
  }
  return { size, modules, isFunction };
}

function applyMask(placed: Placed, mask: number): Uint8Array[] {
  const { size, modules, isFunction } = placed;
  const masked = modules.map((row) => Uint8Array.from(row));
  const maskAt = MASKS[mask] ?? (() => false);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const row = masked[y];
      if (row && !isFunction[y]?.[x] && maskAt(x, y)) {
        row[x] = (row[x] ?? 0) ^ 1;
      }
    }
  }

  // Level M is 0b000; the 15 bits are XORed with 0x5412 so that no mask reads as all zeros
  const bits = ((mask << 10) | bch(mask, 10, 0x537)) ^ 0x5412;
  const set = (x: number, y: number, bit: number): void => {
    const row = masked[y];
    if (row) {
      row[x] = (bits >>> bit) & 1;
    }
  };
  for (let i = 0; i <= 5; i += 1) {
    set(8, i, i);
  }
  set(8, 7, 6);
  set(8, 8, 7);
  set(7, 8, 8);
  for (let i = 9; i < 15; i += 1) {
    set(14 - i, 8, i);
  }
  for (let i = 0; i < 8; i += 1) {
    set(size - 1 - i, 8, i);
  }
  for (let i = 8; i < 15; i += 1) {
    set(8, size - 15 + i, i);
  }
  set(8, size - 8, 0);
  const darkRow = masked[size - 8];
  if (darkRow) {
    darkRow[8] = 1;
  }
  return masked;
}

const FINDER_LIKE = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];

/** Penalty score of ISO/IEC 18004 Annex E; the encoder keeps the mask with the lowest score */
function penaltyScore(modules: readonly Uint8Array[]): number {
  const size = modules.length;
  let score = 0;

  const lines = [...modules];
  for (let x = 0; x < size; x += 1) {
    lines.push(Uint8Array.from(modules, (row) => row[x] ?? 0));
  }
  for (const line of lines) {
    let run = 1;
    for (let i = 1; i <= size; i += 1) {
      if (i < size && line[i] === line[i - 1]) {
        run += 1;
      } else {
        if (run >= 5) {
          score += 3 + (run - 5);
        }
        run = 1;
      }
    }
    // a finder-like pattern with four light modules on both sides; the border counts as light
    const padded = new Uint8Array(size + 8);
    padded.set(line, 4);
    for (let i = 0; i + FINDER_LIKE.length <= padded.length; i += 1) {
      if (FINDER_LIKE.every((value, j) => padded[i + j] === value)) {
        score += 40;
      }
    }
  }

  for (let y = 0; y + 1 < size; y += 1) {
    for (let x = 0; x + 1 < size; x += 1) {
      const color = modules[y]?.[x];
      if (color === modules[y]?.[x + 1] && color === modules[y + 1]?.[x] && color === modules[y + 1]?.[x + 1]) {
        score += 3;
      }
    }
  }

  let dark = 0;
  for (const row of modules) {
    for (const value of row) {
      dark += value;
    }
  }
  const total = size * size;
  score += 10 * Math.floor(Math.abs(dark * 20 - total * 10) / total);
  return score;
}

export interface QrCode {
  /** Symbol version, 1 to 10 */
  version: number;
  /** Mask pattern the encoder kept, 0 to 7 */
  mask: number;
  /** Dark modules, by row and then by column */
  modules: boolean[][];
}

/** Most bytes that fit in the largest supported symbol */
export const QR_CODE_MAX_BYTES: number = (() => {
  const [total, correction] = BLOCKS[MAX_VERSION] ?? [0, 0, 0];
  return total - correction - 3;
})();

/**
 * Encodes `text` as a QR code symbol.
 * @throws When the UTF-8 bytes of `text` do not fit into version 10
 */
export function encodeQrCode(text: string): QrCode {
  const bytes = Array.from(Buffer.from(text, 'utf8'));
  const version = selectVersion(bytes.length);
  if (version === 0) {
    throw new RangeError(`Text is too long for a QR code: ${bytes.length} bytes, at most ${QR_CODE_MAX_BYTES}`);
  }
  const placed = place(version, buildCodewords(bytes, version));
  let mask = 0;
  let best = Infinity;
  for (let candidate = 0; candidate < 8; candidate += 1) {
    const score = penaltyScore(applyMask(placed, candidate));
    if (score < best) {
      best = score;
      mask = candidate;
    }
  }
  return {
    version,
    mask,
    modules: applyMask(placed, mask).map((row) => Array.from(row, (value) => value === 1)),
  };
}

const CRC_TABLE = new Int32Array(256);
for (let n = 0; n < 256; n += 1) {
  let value = n;
  for (let k = 0; k < 8; k += 1) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  CRC_TABLE[n] = value;
}

function crc32(bytes: Uint8Array): number {
  let crc = -1;
  for (const byte of bytes) {
    crc = (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
  }
  return (crc ^ -1) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

/** Renders the modules as a grayscale PNG with a four-module quiet zone */
export function renderQrCodePng(modules: readonly (readonly boolean[])[]): Buffer {
  const size = modules.length;
  const pixels = (size + MARGIN * 2) * SCALE;
  const stride = pixels + 1;
  const raw = Buffer.alloc(stride * pixels);
  for (let y = 0; y < pixels; y += 1) {
    const row = Math.floor(y / SCALE) - MARGIN;
    for (let x = 0; x < pixels; x += 1) {
      const column = Math.floor(x / SCALE) - MARGIN;
      const dark = row >= 0 && row < size && column >= 0 && column < size && modules[row]?.[column] === true;
      raw[y * stride + 1 + x] = dark ? 0 : 255;
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(pixels, 0);
  header.writeUInt32BE(pixels, 4);
  header[8] = 8;
  header[9] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}
