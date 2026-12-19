import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))

/** Compact duration label: 45 → "45 min", 60 → "1 hr", 90 → "1 hr 30 min". */
export const fmtDuration = (minutes: number): string => {
  const m = Math.max(0, Math.round(minutes))
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const rest = m % 60
  return rest ? `${h} hr ${rest} min` : `${h} hr`
}

/** Extract an 11-char YouTube video id from common URL shapes; null when unsupported. */
export const youtubeVideoId = (raw: string): string | null => {
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    return null
  }
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, '')
  let id = ''
  if (host === 'youtu.be') id = url.pathname.split('/')[1] || ''
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (url.pathname === '/watch') id = url.searchParams.get('v') || ''
    else {
      const parts = url.pathname.split('/').filter(Boolean)
      if (['embed', 'shorts', 'live', 'v'].includes(parts[0])) id = parts[1] || ''
    }
  } else return null
  return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null
}
