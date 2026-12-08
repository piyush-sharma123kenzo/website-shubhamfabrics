// sharp (libvips) cannot read BMP files, so uncompressed BMPs are decoded here into raw RGB pixels
// and then handed to sharp, which converts them to WebP like every other upload.
//
// Supported: uncompressed (BI_RGB) 8-bit palette, 24-bit and 32-bit BMPs, plus 32-bit BI_BITFIELDS.
// Returns null for BMP variants we do not decode (RLE, 1/4/16-bit, OS/2). Throws for corrupt data.

const MAX_PIXELS = 268_402_689; // same ceiling sharp uses, so a hostile header cannot demand huge memory

export function isBmp(buffer) {
  return buffer.length >= 2 && buffer[0] === 0x42 && buffer[1] === 0x4d; // "BM"
}

export function decodeBmp(buffer) {
  if (buffer.length < 54) throw new Error("BMP header is truncated");
  const pixelOffset = buffer.readUInt32LE(10);
  const dibSize = buffer.readUInt32LE(14);
  if (dibSize < 40 || 14 + dibSize > buffer.length) throw new Error("BMP info header is invalid");

  const width = buffer.readInt32LE(18);
  const rawHeight = buffer.readInt32LE(22);
  const bitsPerPixel = buffer.readUInt16LE(28);
  const compression = buffer.readUInt32LE(30);
  const height = Math.abs(rawHeight);
  const topDown = rawHeight < 0;
  if (width <= 0 || height === 0) throw new Error("BMP has no dimensions");
  if (width * height > MAX_PIXELS) return null;

  const supported = (compression === 0 && [8, 24, 32].includes(bitsPerPixel)) || (compression === 3 && bitsPerPixel === 32);
  if (!supported) return null;

  const stride = Math.floor((width * bitsPerPixel + 31) / 32) * 4;
  if (pixelOffset + stride * height > buffer.length) throw new Error("BMP pixel data is truncated");

  let palette = null;
  if (bitsPerPixel === 8) {
    const count = buffer.readUInt32LE(46) || 256;
    const start = 14 + dibSize;
    if (start + count * 4 > buffer.length) throw new Error("BMP palette is truncated");
    palette = { start, count };
  }

  // Output is 3-channel RGB, top row first.
  const out = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) {
    const srcRow = pixelOffset + (topDown ? y : height - 1 - y) * stride;
    const dstRow = y * width * 3;
    for (let x = 0; x < width; x++) {
      let b, g, r;
      if (bitsPerPixel === 8) {
        const index = buffer[srcRow + x];
        if (index >= palette.count) throw new Error("BMP palette index is out of range");
        const entry = palette.start + index * 4; // palette entries are B, G, R, reserved
        b = buffer[entry];
        g = buffer[entry + 1];
        r = buffer[entry + 2];
      } else if (bitsPerPixel === 24) {
        const p = srcRow + x * 3;
        b = buffer[p];
        g = buffer[p + 1];
        r = buffer[p + 2];
      } else {
        const p = srcRow + x * 4;
        b = buffer[p];
        g = buffer[p + 1];
        r = buffer[p + 2];
      }
      const d = dstRow + x * 3;
      out[d] = r;
      out[d + 1] = g;
      out[d + 2] = b;
    }
  }
  return { data: out, width, height, channels: 3 };
}
