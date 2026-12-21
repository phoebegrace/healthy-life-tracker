import { del, get, set } from 'idb-keyval'
import { useCallback, useEffect, useRef, useState } from 'react'

import { downloadPhoto, pullChecks, pullEntries, pullWater, pushCheck, pushDelete, pushEntry, pushWater, subscribe } from './sync'

/** One food save. Photos live apart from entries, as Blobs keyed `photo:<id>`. */
export type Entry = {
  id: string
  dateKey: string // YYYY-MM-DD
  createdAt: number // ms; sort key and shown time
  /** Last change, for syncing between devices. */
  updatedAt?: number
  name: string
  note: string
  foodId: string
  /** Kept only so older saves still load; never shown. */
  emoji?: string
  portion: number
  kcal: number
  hasPhoto: boolean
  /** The stored photo is a cut-out sticker (transparent PNG with its own white edge). */
  sticker?: boolean
  /** What Claude read from the photo, if it was read. */
  ai?: { cuisine: string; tags: string[]; recommendation: string; dishes: { name: string; kcal: number }[] }
}

const ENTRIES_KEY = 'hlt:entries:v1'
const TOMBSTONES_KEY = 'hlt:tombstones:v1'
const photoKey = (id: string) => `photo:${id}`

export const keyOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const dateOf = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Shrinks a camera photo to at most `max` px on its long side, as JPEG, so storage stays small. */
export async function shrinkPhoto(file: Blob, max = 900, type: 'image/jpeg' | 'image/png' = 'image/jpeg'): Promise<Blob> {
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
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b ?? file), type, 0.84))
}

export type SyncState = { status: 'off' | 'syncing' | 'ok' | 'error'; at?: number; message?: string }

/** Re-runs `fn` when the app comes back to the front and when another device changes data. */
function useSyncTriggers(userId: string | null, table: 'entries' | 'water' | 'checks', fn: () => void) {
  const fnRef = useRef(fn)
  fnRef.current = fn
  useEffect(() => {
    if (!userId) return
    fnRef.current()
    let t: ReturnType<typeof setTimeout> | undefined
    const soon = () => {
      clearTimeout(t)
      t = setTimeout(() => fnRef.current(), 400)
    }
    const onVisible = () => document.visibilityState === 'visible' && soon()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', soon)
    const stop = subscribe(userId, table, soon)
    return () => {
      clearTimeout(t)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', soon)
      stop()
    }
  }, [userId, table])
}

/**
 * Saves live in IndexedDB on this device first, so the app works offline.
 * When signed in (`userId`), every change is also sent to the cloud, and a
 * full two-way sync runs on sign-in, on return to the app and on live updates.
 */
export function useEntries(userId: string | null = null) {
  const [entries, setEntries] = useState<Entry[]>([])
  const [photos, setPhotos] = useState<Record<string, string>>({})
  const [ready, setReady] = useState(false)
  const [sync, setSync] = useState<SyncState>({ status: 'off' })
  const urls = useRef<Record<string, string>>({})
  const current = useRef<Entry[]>([])
  const running = useRef<Promise<void> | null>(null)

  const commit = useCallback((next: Entry[]) => {
    next = [...next].sort((a, b) => b.createdAt - a.createdAt)
    current.current = next
    setEntries(next)
    void set(ENTRIES_KEY, next)
  }, [])

  const showPhoto = useCallback((id: string, blob: Blob | null) => {
    const old = urls.current[id]
    if (old) URL.revokeObjectURL(old)
    const next = { ...urls.current }
    if (blob) next[id] = URL.createObjectURL(blob)
    else delete next[id]
    urls.current = next
    setPhotos(next)
  }, [])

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
      current.current = list
      setPhotos(map)
      setEntries(list)
      setReady(true)
    })()
    return () => {
      alive = false
    }
  }, [])

  /** Two-way sync: newer side wins per save; deletions travel as tombstones. */
  const syncNow = useCallback(async () => {
    if (!userId || !ready) return
    if (running.current) return running.current
    const job = (async () => {
      setSync((s) => ({ ...s, status: 'syncing' }))
      try {
        const tombstones = (await get<string[]>(TOMBSTONES_KEY)) ?? []
        for (const id of tombstones) await pushDelete(id, userId)
        await set(TOMBSTONES_KEY, [])

        const remote = await pullEntries()
        const remoteById = new Map(remote.map((r) => [r.entry.id, r]))
        let list = [...current.current]
        const localById = new Map(list.map((e) => [e.id, e]))

        // Cloud → this device
        for (const r of remote) {
          const local = localById.get(r.entry.id)
          if (r.deleted) {
            if (local) {
              list = list.filter((e) => e.id !== r.entry.id)
              void del(photoKey(r.entry.id))
              showPhoto(r.entry.id, null)
            }
            continue
          }
          if (!local || (r.entry.updatedAt ?? 0) > (local.updatedAt ?? local.createdAt)) {
            list = local ? list.map((e) => (e.id === r.entry.id ? r.entry : e)) : [...list, r.entry]
          }
          // Fetch the picture whenever this phone doesn't have it yet (also retries one that failed to download before).
          if (r.photoPath && r.entry.hasPhoto && !urls.current[r.entry.id]) {
            const blob = await downloadPhoto(r.photoPath).catch(() => null)
            if (blob) {
              await set(photoKey(r.entry.id), blob)
              showPhoto(r.entry.id, blob)
            }
          }
        }
        commit(list)

        // This device → cloud
        for (const e of list) {
          const r = remoteById.get(e.id)
          const needsRow = !r || (e.updatedAt ?? e.createdAt) > (r.entry.updatedAt ?? 0)
          const needsPhoto = e.hasPhoto && (!r || !r.photoPath)
          if (needsRow || needsPhoto) {
            const blob = needsPhoto ? ((await get<Blob>(photoKey(e.id))) ?? null) : null
            await pushEntry(e, userId, blob)
          }
        }
        setSync({ status: 'ok', at: Date.now() })
      } catch (err) {
        setSync({ status: 'error', at: Date.now(), message: err instanceof Error ? err.message : 'Sync failed' })
      } finally {
        running.current = null
      }
    })()
    running.current = job
    return job
  }, [userId, ready, commit, showPhoto])

  useSyncTriggers(ready ? userId : null, 'entries', () => void syncNow())
  useEffect(() => {
    if (!userId) setSync({ status: 'off' })
  }, [userId])

  const add = useCallback(
    async (entry: Entry, photo: Blob | null) => {
      const e = { ...entry, updatedAt: entry.updatedAt ?? Date.now() }
      if (photo) {
        await set(photoKey(e.id), photo)
        showPhoto(e.id, photo)
      }
      commit([e, ...current.current])
      if (userId) void pushEntry(e, userId, photo).catch(() => setSync({ status: 'error', at: Date.now(), message: 'Will retry' }))
    },
    [commit, showPhoto, userId],
  )

  const remove = useCallback(
    (id: string) => {
      commit(current.current.filter((e) => e.id !== id))
      void del(photoKey(id))
      showPhoto(id, null)
      if (userId) {
        void pushDelete(id, userId).catch(async () => set(TOMBSTONES_KEY, [...((await get<string[]>(TOMBSTONES_KEY)) ?? []), id]))
      } else {
        void get<string[]>(TOMBSTONES_KEY).then((t) => set(TOMBSTONES_KEY, [...(t ?? []), id]))
      }
    },
    [commit, showPhoto, userId],
  )

  const update = useCallback(
    (id: string, patch: Partial<Entry>) => {
      const next = current.current.map((e) => (e.id === id ? { ...e, ...patch, updatedAt: Date.now() } : e))
      commit(next)
      const changed = next.find((e) => e.id === id)
      if (userId && changed) void pushEntry(changed, userId, null).catch(() => {})
    },
    [commit, userId],
  )

  return { entries, photos, ready, add, remove, update, sync, syncNow }
}

const WATER_KEY = 'hlt:water:v1'
const WATER_AT_KEY = 'hlt:water-at:v1'
export const WATER_GOAL = 8 // glasses (~250 ml each, about 2 litres)

/** Glasses of water per day, saved on this device and synced when signed in (newest change wins). */
export function useWater(userId: string | null = null) {
  const [water, setWater] = useState<Record<string, number>>({})
  const current = useRef<Record<string, number>>({})
  const at = useRef<Record<string, number>>({})
  const [ready, setReady] = useState(false)

  useEffect(() => {
    void Promise.all([get<Record<string, number>>(WATER_KEY), get<Record<string, number>>(WATER_AT_KEY)]).then(([w, a]) => {
      current.current = w ?? {}
      at.current = a ?? {}
      setWater(current.current)
      setReady(true)
    })
  }, [])

  const save = useCallback(() => {
    setWater({ ...current.current })
    void set(WATER_KEY, current.current)
    void set(WATER_AT_KEY, at.current)
  }, [])

  const syncNow = useCallback(async () => {
    if (!userId || !ready) return
    try {
      const remote = await pullWater()
      const remoteAt: Record<string, number> = {}
      for (const r of remote) {
        remoteAt[r.dateKey] = r.updatedAt
        if (!at.current[r.dateKey] || r.updatedAt > at.current[r.dateKey]) {
          current.current[r.dateKey] = r.glasses
          at.current[r.dateKey] = r.updatedAt
        }
      }
      save()
      for (const [k, n] of Object.entries(current.current)) {
        const t = at.current[k] ?? 0
        if (!(k in remoteAt) || t > remoteAt[k]) await pushWater(k, n, t || Date.now(), userId)
      }
    } catch {
      /* next sync retries */
    }
  }, [userId, ready, save])

  useSyncTriggers(ready ? userId : null, 'water', () => void syncNow())

  const change = useCallback(
    (dateKey: string, delta: number) => {
      const n = Math.max(0, Math.min(20, Math.round(((current.current[dateKey] ?? 0) + delta) * 2) / 2))
      current.current = { ...current.current, [dateKey]: n }
      at.current = { ...at.current, [dateKey]: Date.now() }
      save()
      if (userId) void pushWater(dateKey, n, at.current[dateKey], userId).catch(() => {})
    },
    [save, userId],
  )
  return { water, change }
}

/* ───────── daily checklist ───────── */

/** Things to tick off once a day. Add more here. */
export const CHECK_ITEMS = [
  { id: 'probiotics', label: 'Probiotics', hint: 'Once a day', done: 'Taken today' },
  { id: 'bath', label: 'Bath', hint: 'Once a day', done: 'Done today' },
] as const
export type CheckId = (typeof CHECK_ITEMS)[number]['id']

/** A daily tick shown as a row (Checklist on Today, and the Habits tab). */
export type CheckItem = { id: string; label: string; hint: string; done: string }

/** Teeth: one tick per main meal, saved as brush-breakfast, brush-lunch and brush-dinner. */
export const BRUSH_MEALS = ['breakfast', 'lunch', 'dinner'] as const
export type BrushMeal = (typeof BRUSH_MEALS)[number]
export const brushId = (meal: BrushMeal) => `brush-${meal}`

/** A written journal entry for a day is saved as a special entry (synced like food, never counted as food). */
export const JOURNAL_NOTE = 'journal-note'
export const isNote = (e: Entry) => e.foodId === JOURNAL_NOTE
export const noteId = (dateKey: string) => `note-${dateKey}`
/** Extra journal fields, stored on the note entry. */
export type JournalExtras = { highlight?: string; grateful?: string; sleep?: number; energy?: number }
export const extrasOf = (e?: Entry): JournalExtras => ((e?.ai as unknown as { journal?: JournalExtras } | undefined)?.journal ?? {})

/** Steps from Apple Health (sent in by an iPhone Shortcut), one entry per day; the count is in `portion`. */
export const STEPS = 'steps'
export const SLEEP = 'sleep'
export const stepsId = (dateKey: string) => `steps-${dateKey}`
/** The fitness survey answers, one entry; the answers are JSON in `note`. */
export const FITNESS_PROFILE = 'fitness-profile'
export const SKIN_PROFILE = 'skin-profile'
export const SKIN_SCAN = 'skin-scan'
/** Entries that are not food: journal notes, steps, fitness profile. */
export const isMeta = (e: Entry) => e.foodId === JOURNAL_NOTE || e.foodId === STEPS || e.foodId === SLEEP || e.foodId === FITNESS_PROFILE || e.foodId === SKIN_PROFILE || e.foodId === SKIN_SCAN || e.foodId.startsWith('money-') || e.foodId === 'achievements-seen' || e.foodId === 'highlights' || e.foodId === 'skin-shelf' || e.foodId === 'me-profile' || e.foodId === 'weight' || e.foodId.startsWith('work-')

/** Habits tab: daily ticks for faith and fitness. Add more here. */
export const SPIRITUAL_ITEMS: CheckItem[] = []
export const FITNESS_ITEMS: CheckItem[] = [{ id: 'workout', label: 'Workout', hint: 'Move your body', done: 'Worked out today' }]
/** Simbang Gabi: the nine dawn Masses, December 16 to 24. */
export const SIMBANG_GABI = 'simbang-gabi'
/** When the dawn Mass starts (used in AI tips). */
export const SIMBANG_TIME = '4:30 AM'

const CHECKS_KEY = 'hlt:checks:v1'
const CHECKS_AT_KEY = 'hlt:checks-at:v1'
const ck = (dateKey: string, item: string) => `${dateKey}|${item}`

/** Ticks per day and item, kept on the device and synced like water (newest change wins). */
export function useChecks(userId: string | null = null) {
  const [checks, setChecks] = useState<Record<string, boolean>>({})
  const current = useRef<Record<string, boolean>>({})
  const at = useRef<Record<string, number>>({})
  const [ready, setReady] = useState(false)

  useEffect(() => {
    void Promise.all([get<Record<string, boolean>>(CHECKS_KEY), get<Record<string, number>>(CHECKS_AT_KEY)]).then(([c, a]) => {
      current.current = c ?? {}
      at.current = a ?? {}
      setChecks(current.current)
      setReady(true)
    })
  }, [])

  const save = useCallback(() => {
    setChecks({ ...current.current })
    void set(CHECKS_KEY, current.current)
    void set(CHECKS_AT_KEY, at.current)
  }, [])

  const syncNow = useCallback(async () => {
    if (!userId || !ready) return
    try {
      const remote = await pullChecks()
      const remoteAt: Record<string, number> = {}
      for (const r of remote) {
        const k = ck(r.dateKey, r.item)
        remoteAt[k] = r.updatedAt
        if (!at.current[k] || r.updatedAt > at.current[k]) {
          current.current[k] = r.done
          at.current[k] = r.updatedAt
        }
      }
      save()
      for (const [k, done] of Object.entries(current.current)) {
        const t = at.current[k] ?? 0
        const [dateKey, item] = k.split('|')
        if (!(k in remoteAt) || t > remoteAt[k]) await pushCheck(dateKey, item, done, t || Date.now(), userId)
      }
    } catch {
      /* next sync retries */
    }
  }, [userId, ready, save])

  useSyncTriggers(ready ? userId : null, 'checks', () => void syncNow())

  const isDone = useCallback((dateKey: string, item: string) => !!checks[ck(dateKey, item)], [checks])

  const toggle = useCallback(
    (dateKey: string, item: string) => {
      const k = ck(dateKey, item)
      const done = !current.current[k]
      current.current = { ...current.current, [k]: done }
      at.current = { ...at.current, [k]: Date.now() }
      save()
      if (userId) void pushCheck(dateKey, item, done, at.current[k], userId).catch(() => {})
    },
    [save, userId],
  )

  /** Days in a row the item was ticked, ending on `dateKey` (or the day before, if not ticked yet). */
  const streak = useCallback(
    (dateKey: string, item: string) => {
      const d = dateOf(dateKey)
      if (!checks[ck(dateKey, item)]) d.setDate(d.getDate() - 1)
      let n = 0
      while (checks[ck(keyOf(d), item)]) {
        n++
        d.setDate(d.getDate() - 1)
      }
      return n
    },
    [checks],
  )

  /** Whether any check of an item starting with `prefix` was ever ticked (e.g. "skin-"). */
  const everDone = useCallback((prefix: string) => Object.entries(checks).some(([k, v]) => v && k.split('|').slice(1).join('|').startsWith(prefix)), [checks])
  return { isDone, toggle, streak, everDone }
}
