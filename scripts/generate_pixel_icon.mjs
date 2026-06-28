import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const rootDir = dirname(dirname(fileURLToPath(import.meta.url)));
const outDir = join(rootDir, 'public');
mkdirSync(outDir, { recursive: true });

const size = 24;
const clear = [0, 0, 0, 0];
const bgBase = [4, 4, 4, 255];
const bgPanel = [16, 16, 16, 255];
const bgInk = [0, 0, 0, 255];
const bgStar = [52, 52, 52, 255];
const lens = [72, 72, 72, 255];
const frame = [204, 204, 204, 255];
const bright = [246, 246, 246, 255];
const mid = [138, 138, 138, 255];

function makeLayer(fill = clear) {
  return Array.from({ length: size }, () =>
    Array.from({ length: size }, () => [...fill]),
  );
}

function drawRect(layer, x, y, width, height, color) {
  for (let yy = y; yy < y + height; yy += 1) {
    for (let xx = x; xx < x + width; xx += 1) {
      if (xx >= 0 && xx < size && yy >= 0 && yy < size) {
        layer[yy][xx] = [...color];
      }
    }
  }
}

function drawPixel(layer, x, y, color) {
  drawRect(layer, x, y, 1, 1, color);
}

function buildBackground() {
  const layer = makeLayer(bgBase);
  drawRect(layer, 1, 1, 22, 22, bgPanel);
  drawRect(layer, 2, 2, 20, 20, bgInk);
  drawRect(layer, 3, 18, 18, 1, [12, 12, 12, 255]);
  drawRect(layer, 4, 19, 16, 1, [20, 20, 20, 255]);
  drawPixel(layer, 5, 5, bgStar);
  drawPixel(layer, 18, 4, bgStar);
  drawPixel(layer, 20, 15, bgStar);
  drawPixel(layer, 4, 16, bgStar);
  return layer;
}

function buildForeground() {
  const layer = makeLayer(clear);

  drawPixel(layer, 12, 2, bright);
  drawPixel(layer, 12, 3, bright);
  drawRect(layer, 10, 4, 5, 1, bright);
  drawPixel(layer, 12, 5, bright);
  drawPixel(layer, 12, 6, bright);
  drawPixel(layer, 7, 4, mid);
  drawPixel(layer, 17, 6, mid);

  drawRect(layer, 4, 9, 6, 1, frame);
  drawRect(layer, 14, 9, 6, 1, frame);
  drawRect(layer, 3, 10, 1, 4, frame);
  drawRect(layer, 10, 10, 1, 4, frame);
  drawRect(layer, 13, 10, 1, 4, frame);
  drawRect(layer, 20, 10, 1, 4, frame);
  drawRect(layer, 4, 14, 6, 1, frame);
  drawRect(layer, 14, 14, 6, 1, frame);
  drawRect(layer, 11, 11, 2, 1, frame);
  drawPixel(layer, 2, 11, mid);
  drawPixel(layer, 21, 11, mid);

  drawRect(layer, 5, 10, 4, 1, lens);
  drawRect(layer, 4, 11, 6, 2, lens);
  drawRect(layer, 15, 10, 4, 1, lens);
  drawRect(layer, 14, 11, 6, 2, lens);
  drawPixel(layer, 6, 11, bright);
  drawPixel(layer, 16, 11, bright);

  drawPixel(layer, 12, 16, mid);
  drawRect(layer, 11, 17, 3, 1, frame);
  drawRect(layer, 10, 18, 5, 1, frame);
  drawPixel(layer, 12, 19, bright);
  drawPixel(layer, 12, 20, frame);
  drawPixel(layer, 11, 21, mid);
  drawPixel(layer, 13, 21, mid);

  return layer;
}

function composite(background, foreground) {
  const out = makeLayer();
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      out[y][x] = foreground[y][x][3] > 0 ? foreground[y][x] : background[y][x];
    }
  }
  return out;
}

function rgba(layer) {
  const pixels = Buffer.alloc(size * size * 4);
  let offset = 0;
  for (const row of layer) {
    for (const pixel of row) {
      pixels[offset] = pixel[0];
      pixels[offset + 1] = pixel[1];
      pixels[offset + 2] = pixel[2];
      pixels[offset + 3] = pixel[3];
      offset += 4;
    }
  }
  return pixels;
}

const crcTable = Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  return value >>> 0;
});

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data = Buffer.alloc(0)) {
  const typeBuffer = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, checksum]);
}

function encodePng(layer) {
  const scanlineLength = size * 4 + 1;
  const raw = Buffer.alloc(scanlineLength * size);
  const pixels = rgba(layer);
  for (let y = 0; y < size; y += 1) {
    const rawOffset = y * scanlineLength;
    raw[rawOffset] = 0;
    pixels.copy(raw, rawOffset + 1, y * size * 4, (y + 1) * size * 4);
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 6;
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND'),
  ]);
}

function toHex(pixel) {
  return `#${pixel
    .slice(0, 3)
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')}`;
}

function svg(background, foreground) {
  const rects = [];
  for (const layer of [background, foreground]) {
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const pixel = layer[y][x];
        if (pixel[3] > 0) {
          rects.push(`  <rect x="${x}" y="${y}" width="1" height="1" fill="${toHex(pixel)}" />`);
        }
      }
    }
  }

  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" shape-rendering="crispEdges">',
    ...rects,
    '</svg>',
    '',
  ].join('\n');
}

const background = buildBackground();
const foreground = buildForeground();
const icon = composite(background, foreground);

writeFileSync(join(outDir, 'stargazer_pixel_background_24.png'), encodePng(background));
writeFileSync(join(outDir, 'stargazer_pixel_foreground_24.png'), encodePng(foreground));
writeFileSync(join(outDir, 'stargazer_pixel_icon_24.png'), encodePng(icon));
writeFileSync(join(outDir, 'stargazer_pixel_icon.svg'), svg(background, foreground));
