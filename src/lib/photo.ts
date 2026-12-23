// Profile photo intake: validate, downscale, and compress to a small data URL
// that lives inside the existing localStorage-backed profile state.
// A 256px JPEG at q0.82 is typically <10 KB, well within localStorage budgets,
// and travels with the existing JSON backup format as a plain string field.
export const PHOTO_MAX_BYTES = 10 * 1024 * 1024
export const PHOTO_MAX_EDGE = 256
const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp']

export type PhotoError = 'type' | 'size' | 'decode'

export function photoErrorText(error: PhotoError): string {
  if (error === 'type') return 'Choose a PNG, JPEG or WebP image.'
  if (error === 'size') return 'Image must be 10 MB or smaller.'
  return 'That image could not be read. Try a different file.'
}

export async function processPhoto(file: File): Promise<{ ok: true; data: string } | { ok: false; error: PhotoError }> {
  if (!ACCEPTED.includes(file.type)) return { ok: false, error: 'type' }
  if (file.size > PHOTO_MAX_BYTES) return { ok: false, error: 'size' }
  try {
    const bitmap = await createImageBitmap(file)
    const side = Math.min(bitmap.width, bitmap.height)
    if (!side) { bitmap.close(); return { ok: false, error: 'decode' } }
    // Center-crop to a square, then scale so the square is PHOTO_MAX_EDGE px.
    const scale = PHOTO_MAX_EDGE / side
    const canvas = document.createElement('canvas')
    canvas.width = PHOTO_MAX_EDGE
    canvas.height = PHOTO_MAX_EDGE
    const ctx = canvas.getContext('2d')
    if (!ctx) { bitmap.close(); return { ok: false, error: 'decode' } }
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, PHOTO_MAX_EDGE, PHOTO_MAX_EDGE)
    ctx.drawImage(
      bitmap,
      (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side,
      0, 0, PHOTO_MAX_EDGE, PHOTO_MAX_EDGE,
    )
    bitmap.close()
    const data = canvas.toDataURL('image/jpeg', 0.82)
    if (!data.startsWith('data:image/jpeg')) return { ok: false, error: 'decode' }
    return { ok: true, data }
  } catch {
    return { ok: false, error: 'decode' }
  }
}
