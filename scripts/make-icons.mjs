// Bold home-screen icons for 90 Days. Draws a lime disc and a thick "90".
import { deflateSync } from 'node:zlib'
import { writeFileSync } from 'node:fs'

function crc32(buf) {
  let c = ~0
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
  }
  return ~c >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
function png(size, paint) {
  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = paint(x, y, size)
      const o = y * (size * 4 + 1) + 1 + x * 4
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ])
}

function inRing(nx, ny, cx, cy, rx, ry, t) {
  const dx = (nx - cx) / rx, dy = (ny - cy) / ry
  const d = Math.sqrt(dx * dx + dy * dy)
  return d <= 1 && d >= 1 - t
}
function inRect(nx, ny, x0, y0, x1, y1) {
  return nx >= x0 && nx <= x1 && ny >= y0 && ny <= y1
}

function paint(x, y, size) {
  const nx = (x + 0.5) / size
  const ny = (y + 0.5) / size
  let r = 25, g = 61, b = 53
  const dx = nx - 0.5, dy = ny - 0.5
  if (dx * dx + dy * dy < 0.38 * 0.38) { r = 196; g = 234; b = 164 }

  // Thick "9"
  const nine =
    inRing(nx, ny, 0.34, 0.40, 0.11, 0.13, 0.38) ||
    inRect(nx, ny, 0.42, 0.40, 0.47, 0.68) ||
    inRect(nx, ny, 0.30, 0.62, 0.47, 0.68)
  // Thick "0"
  const zero = inRing(nx, ny, 0.66, 0.50, 0.12, 0.20, 0.34)
  if (dx * dx + dy * dy < 0.36 * 0.36 && (nine || zero)) { r = 25; g = 61; b = 53 }
  return [r, g, b, 255]
}

for (const [name, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) {
  writeFileSync(new URL(`../public/${name}`, import.meta.url), png(size, paint))
}
console.log('icons written')
