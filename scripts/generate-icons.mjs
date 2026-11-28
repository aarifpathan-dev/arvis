import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
mkdirSync(root, { recursive: true });

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc ^= buffer[i];
    for (let bit = 0; bit < 8; bit += 1) {
      const mask = -(crc & 1);
      crc = (crc >>> 1) ^ (0xedb88320 & mask);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, checksum]);
}

function mix(base, color, amount) {
  return [
    base[0] + (color[0] - base[0]) * amount,
    base[1] + (color[1] - base[1]) * amount,
    base[2] + (color[2] - base[2]) * amount,
  ];
}

function createIcon(size, contentScale, file) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const center = (size - 1) / 2;
  const half = size / 2;
  const rings = [
    { radius: 0.86, width: 0.012, color: [0, 240, 255] },
    { radius: 0.74, width: 0.006, color: [0, 190, 210] },
    { radius: 0.6, width: 0.02, color: [0, 240, 255] },
    { radius: 0.45, width: 0.01, color: [255, 170, 0] },
    { radius: 0.28, width: 0.014, color: [0, 240, 255] },
  ];

  for (let y = 0; y < size; y += 1) {
    const row = y * (size * 4 + 1);
    raw[row] = 0;
    for (let x = 0; x < size; x += 1) {
      const dx = x - center;
      const dy = y - center;
      const n = Math.hypot(dx, dy) / contentScale / half;
      const angle = Math.atan2(dy, dx);
      let color = [5 + (1 - Math.min(n, 1)) * 8, 10 + (1 - Math.min(n, 1)) * 16, 18 + (1 - Math.min(n, 1)) * 20];

      for (const ring of rings) {
        const dist = Math.abs(n - ring.radius);
        if (dist < ring.width) color = mix(color, ring.color, 1 - dist / ring.width);
        else if (dist < ring.width + 0.035) color = mix(color, ring.color, (1 - (dist - ring.width) / 0.035) * 0.45);
      }

      const tick = Math.abs(((angle + Math.PI) / (Math.PI * 2)) * 12);
      const tickFrac = Math.abs(tick - Math.round(tick));
      if (Math.abs(n - 0.86) < 0.04 && tickFrac < 0.045) color = [0, 240, 255];

      if (n < 0.16) {
        const glow = 1 - n / 0.16;
        color = [255 * glow, 190 * glow + 40, 70 * glow];
        if (n > 0.11) color = mix(color, [0, 240, 255], (n - 0.11) / 0.05);
      } else if (n > 0.16 && n < 0.34) {
        const spoke = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3, Math.PI * 2]
          .map((target) => Math.abs(((angle + Math.PI / 2) % (Math.PI * 2)) - target))
          .reduce((min, value) => Math.min(min, value), 1);
        if (spoke < 0.09) color = mix(color, [190, 255, 255], 1 - spoke / 0.09);
      }

      const index = row + 1 + x * 4;
      raw[index] = Math.max(0, Math.min(255, Math.round(color[0])));
      raw[index + 1] = Math.max(0, Math.min(255, Math.round(color[1])));
      raw[index + 2] = Math.max(0, Math.min(255, Math.round(color[2])));
      raw[index + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  writeFileSync(file, png);
}

createIcon(192, 1, join(root, 'icon-192.png'));
createIcon(512, 1, join(root, 'icon-512.png'));
createIcon(180, 1, join(root, 'apple-touch-icon.png'));
createIcon(512, 0.68, join(root, 'icon-maskable-512.png'));
console.log('icons written');
