/**
 * Turns a food photo into a sticker: the background is removed on the device
 * (no upload), the result is trimmed to the food, and a thick white outline is
 * drawn around its shape, like a die-cut sticker.
 *
 * The cut-out model (~40 MB) downloads the first time and is cached by the
 * browser after that.
 */

let warm: Promise<unknown> | null = null
const load = () => import('@imgly/background-removal')

/** Starts downloading the cut-out model early so the first snap is quicker. */
export function preloadCutout() {
  if (!warm) warm = load().then((m) => m.preload({ model: 'isnet_quint8' })).catch(() => null)
  return warm
}

export async function makeSticker(photo: Blob, onProgress?: (pct: number) => void): Promise<Blob | null> {
  try {
    const { removeBackground } = await load()
    const parts = new Map<string, [number, number]>()
    const cut = await removeBackground(photo, {
      model: 'isnet_quint8',
      output: { format: 'image/png' },
      progress: (key, current, total) => {
        if (!onProgress || !key.startsWith('fetch') || !total) return
        parts.set(key, [current, total])
        let c = 0, t = 0
        for (const [a, b] of parts.values()) { c += a; t += b }
        onProgress(Math.round((c / t) * 100))
      },
    })
    return await outline(cut)
  } catch (err) {
    console.warn('Cut-out failed, keeping the square photo', err)
    return null
  }
}

async function outline(cut: Blob): Promise<Blob | null> {
  const bmp = await createImageBitmap(cut)
  const src = document.createElement('canvas')
  src.width = bmp.width
  src.height = bmp.height
  const sctx = src.getContext('2d', { willReadFrequently: true })!
  sctx.drawImage(bmp, 0, 0)
  bmp.close()

  // Drop small stray islands, keep the main food shapes.
  const img = sctx.getImageData(0, 0, src.width, src.height)
  keepMainShapes(img)
  sctx.putImageData(img, 0, 0)

  // Trim to the food: the box around pixels that are clearly kept.
  const { data, width, height } = img
  let x0 = width, y0 = height, x1 = -1, y1 = -1, kept = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 40) {
        kept++
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
    }
  }
  // Nothing (or almost nothing) was found: no sticker, keep the photo.
  if (x1 < 0 || kept < width * height * 0.02) return null

  const w = x1 - x0 + 1
  const h = y1 - y0 + 1
  const edge = Math.max(8, Math.round(Math.max(w, h) * 0.035)) // white border thickness
  const pad = edge + 6
  const out = document.createElement('canvas')
  out.width = w + pad * 2
  out.height = h + pad * 2
  const ctx = out.getContext('2d')!

  // White silhouette: the food's shape, stamped in a ring to thicken it.
  const sil = document.createElement('canvas')
  sil.width = w
  sil.height = h
  const silCtx = sil.getContext('2d')!
  silCtx.drawImage(src, x0, y0, w, h, 0, 0, w, h)
  silCtx.globalCompositeOperation = 'source-in'
  silCtx.fillStyle = '#ffffff'
  silCtx.fillRect(0, 0, w, h)

  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.16)'
  ctx.shadowBlur = edge * 1.2
  ctx.shadowOffsetY = edge * 0.35
  for (let a = 0; a < 360; a += 15) {
    const r = (a * Math.PI) / 180
    ctx.drawImage(sil, pad + Math.cos(r) * edge, pad + Math.sin(r) * edge)
  }
  ctx.restore()
  // Fill any pinholes in the border, then lay the food on top.
  for (let a = 0; a < 360; a += 30) {
    const r = (a * Math.PI) / 180
    ctx.drawImage(sil, pad + Math.cos(r) * edge * 0.5, pad + Math.sin(r) * edge * 0.5)
  }
  ctx.drawImage(src, x0, y0, w, h, pad, pad, w, h)

  return new Promise((resolve) => out.toBlob((b) => resolve(b), 'image/png'))
}

/** Keeps the biggest shape and any shape at least 15% of its size (a second dish); clears the rest. */
function keepMainShapes(img: ImageData) {
  const { data, width, height } = img
  const n = width * height
  const label = new Int32Array(n)
  const sizes: number[] = [0]
  const stack: number[] = []
  for (let start = 0; start < n; start++) {
    if (label[start] || data[start * 4 + 3] <= 40) continue
    const id = sizes.length
    let size = 0
    label[start] = id
    stack.push(start)
    while (stack.length) {
      const p = stack.pop()!
      size++
      const x = p % width
      const neighbours = [p - width, p + width, x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1]
      for (const q of neighbours) {
        if (q >= 0 && q < n && !label[q] && data[q * 4 + 3] > 40) {
          label[q] = id
          stack.push(q)
        }
      }
    }
    sizes.push(size)
  }
  let biggest = 0
  for (const s of sizes) if (s > biggest) biggest = s
  // Only clear pixels of small islands; soft edge pixels (unlabelled) stay for smooth outlines.
  for (let p = 0; p < n; p++) {
    const id = label[p]
    if (id && sizes[id] < biggest * 0.15) data[p * 4 + 3] = 0
  }
}
