import { createClient, type Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'

import type { Entry } from './store'

/**
 * Cloud sync with Supabase. The project URL and publishable key come from
 * app/.env.production (they are safe to ship in a web page; each person's
 * rows are protected by row-level security, see supabase/setup.sql).
 * Without them the app simply stays local-only.
 */
const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

const configured = !!URL && !!KEY && !URL.includes('YOUR-PROJECT-REF') && !KEY.includes('YOUR_KEY')
export const supabase = configured ? createClient(URL!, KEY!, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null
export const cloudAvailable = !!supabase
const BUCKET = 'photos'

/** The signed-in session, kept current. */
export function useSession() {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(!supabase)
  useEffect(() => {
    if (!supabase) return
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setReady(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  return { session, ready }
}

/** Sign in with email and password. */
export async function signIn(email: string, password: string) {
  if (!supabase) throw new Error('Cloud sync is not set up')
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
}

/** Create the account. Returns true when Supabase wants the email confirmed first. */
export async function signUp(email: string, password: string): Promise<boolean> {
  if (!supabase) throw new Error('Cloud sync is not set up')
  const redirect = window.location.origin + window.location.pathname
  const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: redirect } })
  if (error) throw error
  return !data.session
}

export async function signOut() {
  await supabase?.auth.signOut()
}

/* ───────── rows ───────── */

type Row = {
  id: string
  user_id?: string
  date_key: string
  created_at: number
  updated_at: number
  name: string
  note: string
  food_id: string
  portion: number
  kcal: number
  has_photo: boolean
  sticker: boolean
  ai: Entry['ai'] | null
  photo_path: string | null
  deleted: boolean
}

const toRow = (e: Entry, userId: string, photoPath: string | null): Row => ({
  id: e.id,
  user_id: userId,
  date_key: e.dateKey,
  created_at: e.createdAt,
  updated_at: e.updatedAt ?? e.createdAt,
  name: e.name,
  note: e.note,
  food_id: e.foodId,
  portion: e.portion,
  kcal: e.kcal,
  has_photo: e.hasPhoto,
  sticker: !!e.sticker,
  ai: e.ai ?? null,
  photo_path: photoPath,
  deleted: false,
})

export const fromRow = (r: Row): Entry => ({
  id: r.id,
  dateKey: r.date_key,
  createdAt: Number(r.created_at),
  updatedAt: Number(r.updated_at),
  name: r.name,
  note: r.note ?? '',
  foodId: r.food_id,
  portion: Number(r.portion),
  kcal: r.kcal,
  hasPhoto: r.has_photo,
  sticker: r.sticker,
  ai: r.ai ?? undefined,
})

export type RemoteEntry = { entry: Entry; deleted: boolean; photoPath: string | null }

export async function pullEntries(): Promise<RemoteEntry[]> {
  if (!supabase) return []
  const { data, error } = await supabase.from('entries').select('*')
  if (error) throw error
  return (data as Row[]).map((r) => ({ entry: fromRow(r), deleted: r.deleted, photoPath: r.photo_path }))
}

/** Uploads one save (and its photo, if any). */
export async function pushEntry(e: Entry, userId: string, photo: Blob | null) {
  if (!supabase) return
  let path: string | null = null
  if (photo) {
    path = `${userId}/${e.id}.${photo.type === 'image/png' ? 'png' : 'jpg'}`
    const { error } = await supabase.storage.from(BUCKET).upload(path, photo, { upsert: true, contentType: photo.type || 'image/jpeg' })
    if (error) throw error
  }
  const row = toRow(e, userId, path)
  if (!photo) delete (row as Partial<Row>).photo_path // keep an existing photo path on updates
  const { error } = await supabase.from('entries').upsert(row)
  if (error) throw error
}

/** Marks a save as removed everywhere (a tombstone, so other devices drop it too). */
export async function pushDelete(id: string, userId: string) {
  if (!supabase) return
  const { error } = await supabase.from('entries').upsert({ id, user_id: userId, deleted: true, updated_at: Date.now(), date_key: '', created_at: 0, name: '', note: '', food_id: 'custom', portion: 1, kcal: 0, has_photo: false, sticker: false })
  if (error) throw error
  // Best effort: the photo itself.
  await supabase.storage.from(BUCKET).remove([`${userId}/${id}.png`, `${userId}/${id}.jpg`])
}

export async function downloadPhoto(path: string): Promise<Blob | null> {
  if (!supabase) return null
  const { data, error } = await supabase.storage.from(BUCKET).download(path)
  return error ? null : data
}

/* ───────── water ───────── */

export async function pullWater(): Promise<{ dateKey: string; glasses: number; updatedAt: number }[]> {
  if (!supabase) return []
  const { data, error } = await supabase.from('water').select('date_key, glasses, updated_at')
  if (error) throw error
  return (data ?? []).map((r) => ({ dateKey: r.date_key as string, glasses: r.glasses as number, updatedAt: Number(r.updated_at) }))
}

export async function pushWater(dateKey: string, glasses: number, updatedAt: number, userId: string) {
  if (!supabase) return
  const { error } = await supabase.from('water').upsert({ user_id: userId, date_key: dateKey, glasses, updated_at: updatedAt })
  if (error) throw error
}

/* ───────── daily checklist ───────── */

export async function pullChecks(): Promise<{ dateKey: string; item: string; done: boolean; updatedAt: number }[]> {
  if (!supabase) return []
  const { data, error } = await supabase.from('checks').select('date_key, item, done, updated_at')
  if (error) throw error
  return (data ?? []).map((r) => ({ dateKey: r.date_key as string, item: r.item as string, done: !!r.done, updatedAt: Number(r.updated_at) }))
}

export async function pushCheck(dateKey: string, item: string, done: boolean, updatedAt: number, userId: string) {
  if (!supabase) return
  const { error } = await supabase.from('checks').upsert({ user_id: userId, date_key: dateKey, item, done, updated_at: updatedAt })
  if (error) throw error
}

/** Live updates: calls `onChange` when this account's rows in `table` change on another device. */
export function subscribe(userId: string, table: 'entries' | 'water' | 'checks', onChange: () => void) {
  if (!supabase) return () => {}
  const channel = supabase
    .channel(`${table}-${userId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table, filter: `user_id=eq.${userId}` }, onChange)
    .subscribe()
  return () => {
    void supabase.removeChannel(channel)
  }
}
