import { del, get, set } from 'idb-keyval'
import { useCallback, useEffect, useRef, useState } from 'react'

/** One food save. Photos live apart from entries, as Blobs keyed `photo:<id>`. */
export type Entry = {
  id: string
  dateKey: string // YYYY-MM-DD
  createdAt: number // ms; sort key and shown time
  name: string
  note: string
  foodId: string
  /** Kept only so older saves still load; never shown. */
  emoji?: string
  portion: number
  kcal: number
  hasPhoto: boolean
}

const ENTRIES_KEY = 'hlt:entries:v1'
const photoKey = (id: string) => `photo:${id}`

export const keyOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const dateOf = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Shrinks a camera photo to at most `max` px on its long side, as JPEG, so storage stays small. */
export async function shrinkPhoto(file: Blob, max = 900): Promise<Blob> {
  const bmp = await createImageBitmap(file).catch(() => null)
  if (!bmp) return file
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const w = Math.round(bmp.width * scale)
  const h = Math.round(bmp.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, w, h)
  bmp.close()
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b ?? file), 'image/jpeg', 0.84))
}

/** Saves persist in IndexedDB on this device, so a refresh or app restart keeps them. */
export function useEntries() {
  const [entries, setEntries] = useState<Entry[]>([])
  const [photos, setPhotos] = useState<Record<string, string>>({})
  const [ready, setReady] = useState(false)
  const urls = useRef<Record<string, string>>({})

  useEffect(() => {
    let alive = true
    ;(async () => {
      const list = ((await get<Entry[]>(ENTRIES_KEY)) ?? []).sort((a, b) => b.createdAt - a.createdAt)
      const map: Record<string, string> = {}
      await Promise.all(
        list
          .filter((e) => e.hasPhoto)
          .map(async (e) => {
            const blob = await get<Blob>(photoKey(e.id))
            if (blob) map[e.id] = URL.createObjectURL(blob)
          }),
      )
      if (!alive) return
      urls.current = map
      setPhotos(map)
      setEntries(list)
      setReady(true)
    })()
    return () => {
      alive = false
    }
  }, [])

  const persist = useCallback((next: Entry[]) => {
    setEntries(next)
    void set(ENTRIES_KEY, next)
  }, [])

  const add = useCallback(
    async (entry: Entry, photo: Blob | null) => {
      if (photo) {
        await set(photoKey(entry.id), photo)
        const url = URL.createObjectURL(photo)
        urls.current = { ...urls.current, [entry.id]: url }
        setPhotos(urls.current)
      }
      setEntries((prev) => {
        const next = [entry, ...prev].sort((a, b) => b.createdAt - a.createdAt)
        void set(ENTRIES_KEY, next)
        return next
      })
    },
    [],
  )

  const remove = useCallback(
    (id: string) => {
      persist(entries.filter((e) => e.id !== id))
      void del(photoKey(id))
      const url = urls.current[id]
      if (url) {
        URL.revokeObjectURL(url)
        const { [id]: _gone, ...rest } = urls.current
        urls.current = rest
        setPhotos(rest)
      }
    },
    [entries, persist],
  )

  return { entries, photos, ready, add, remove }
}
