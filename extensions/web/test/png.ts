/** PNG fixtures for the identity tests: one writes pixels into a PNG, one reads them back. */
import { crc32, deflateSync } from 'node:zlib'
import { PNG } from 'pngjs'

export type Rgba = [number, number, number, number]

export const red: Rgba = [255, 0, 0, 255]
export const blue: Rgba = [0, 0, 255, 255]

/** A PNG of `width` by `height`, each pixel painted by `paint`. */
export function makePng(width: number, height: number, paint: (x: number, y: number) => Rgba) {
  const png = new PNG({ width, height })
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) png.data.set(paint(x, y), (y * width + x) * 4)
  return PNG.sync.write(png)
}

/** The dimensions and pixels of a PNG: `at(x, y)` gives one pixel as [r, g, b, a]. */
export function inspectPng(bytes: Buffer) {
  const png = PNG.sync.read(bytes)
  return {
    width: png.width,
    height: png.height,
    at(x: number, y: number): Rgba {
      const i = (y * png.width + x) * 4
      return [png.data[i], png.data[i + 1], png.data[i + 2], png.data[i + 3]]
    },
  }
}

/** One PNG chunk: its length, its type, its bytes and its CRC. */
export function pngChunk(type: string, bytes: Buffer) {
  const head = Buffer.alloc(8)
  head.writeUInt32BE(bytes.length, 0)
  head.write(type, 4, 'latin1')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), bytes])), 0)
  return Buffer.concat([head, bytes, crc])
}

/** A 16×16 RGBA PNG whose IDAT chunk holds `idat`. */
function pngWithIdat(idat: Buffer) {
  const head = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(16, 0)
  ihdr.writeUInt32BE(16, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  return Buffer.concat([
    head,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

/**
 * A PNG that passes the chunk check and whose deflate data holds a valid image, but whose zlib checksum is wrong: the
 * image data is not valid zlib data, though a decoder that ignores the error still reads the pixels.
 */
export function undecodablePng() {
  const row = Buffer.alloc(1 + 16 * 4) // filter 0 and transparent pixels
  const idat = deflateSync(Buffer.concat(Array.from({ length: 16 }, () => row)))
  idat[idat.length - 1] ^= 0xff // corrupt the zlib checksum
  return pngWithIdat(idat)
}

/** A PNG whose zlib data is valid but whose scanlines use an invalid filter type, so a decoder rejects it. */
export function badScanlinePng() {
  const row = Buffer.alloc(1 + 16 * 4)
  row[0] = 9 // filter type 9 is no PNG filter
  return pngWithIdat(deflateSync(Buffer.concat(Array.from({ length: 16 }, () => row))))
}
