// Generates the app icons (PNG) with no extra dependencies.
// Run: node scripts/make-icons.mjs
import { writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}

function png(size, pixel) {
  const raw = Buffer.alloc((size * 4 + 1) * size)
  const S = 4 // supersampling for smooth edges
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0
      for (let sy = 0; sy < S; sy++)
        for (let sx = 0; sx < S; sx++) {
          const [pr, pg, pb, pa] = pixel((x + (sx + 0.5) / S) / size, (y + (sy + 0.5) / S) / size)
          r += pr * pa; g += pg * pa; b += pb * pa; a += pa
        }
      const o = y * (size * 4 + 1) + 1 + x * 4
      raw[o] = a ? r / a : 0
      raw[o + 1] = a ? g / a : 0
      raw[o + 2] = a ? b / a : 0
      raw[o + 3] = (a / (S * S)) * 255
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8; ihdr[9] = 6
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

// Classic heart curve: (x²+y²-1)³ - x²y³ <= 0
const inHeart = (u, v, scale) => {
  const x = (u - 0.5) / scale
  const y = -(v - 0.53) / scale
  return (x * x + y * y - 1) ** 3 - x * x * y ** 3 <= 0
}

function icon({ heartScale, rounded }) {
  return (u, v) => {
    if (rounded) {
      const r = 0.22
      const dx = Math.max(r - u, u - (1 - r), 0)
      const dy = Math.max(r - v, v - (1 - r), 0)
      if (dx * dx + dy * dy > r * r) return [0, 0, 0, 0]
    }
    if (inHeart(u, v, heartScale)) return [255, 251, 247, 1]
    // soft coral gradient
    const t = (u + v) / 2
    return [244 - 20 * t, 166 - 40 * t, 150 - 30 * t, 1]
  }
}

writeFileSync('public/icons/icon-192.png', png(192, icon({ heartScale: 0.27, rounded: true })))
writeFileSync('public/icons/icon-512.png', png(512, icon({ heartScale: 0.27, rounded: true })))
writeFileSync('public/icons/maskable-512.png', png(512, icon({ heartScale: 0.2, rounded: false })))
writeFileSync('public/icons/apple-touch-icon.png', png(180, icon({ heartScale: 0.25, rounded: false })))
console.log('Icons written to public/icons/')
