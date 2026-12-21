import { useCallback, useEffect, useState } from 'react'

import { supabase } from './sync'

/** What to remind and when. Mirrors supabase/functions/send-reminders/plan.ts. */
export type ReminderPrefs = {
  water: { on: boolean; start: string; end: string; every: number }
  probiotics: { on: boolean; time: string }
  bath: { on: boolean; time: string }
  meals: { on: boolean; breakfast: string; lunch: string; dinner: string }
  toothbrush: { on: boolean; after: number }
  skinAm: { on: boolean; time: string }
  skinPm: { on: boolean; time: string }
  workout: { on: boolean; time: string }
  journal: { on: boolean; time: string }
  /** Work tasks due today that are still open. */
  work: { on: boolean; time: string }
}

export const DEFAULT_REMINDERS: ReminderPrefs = {
  water: { on: true, start: '09:00', end: '21:00', every: 120 },
  probiotics: { on: true, time: '08:00' },
  bath: { on: true, time: '21:00' },
  meals: { on: true, breakfast: '10:00', lunch: '13:30', dinner: '19:30' },
  toothbrush: { on: true, after: 20 },
  skinAm: { on: true, time: '07:30' },
  skinPm: { on: true, time: '21:30' },
  workout: { on: true, time: '17:00' },
  journal: { on: true, time: '22:00' },
  work: { on: true, time: '13:00' },
}

const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

export type PushState = 'unsupported' | 'needs-home-screen' | 'off' | 'on' | 'blocked'

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent)

function keyBytes(b64: string) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

async function currentSubscription() {
  const reg = await navigator.serviceWorker.getRegistration()
  return reg ? reg.pushManager.getSubscription() : null
}

/** Notifications for this device plus the reminder settings saved to the account. */
export function useReminders(userId: string | null) {
  const [push, setPush] = useState<PushState>('off')
  const [prefs, setPrefs] = useState<ReminderPrefs>(DEFAULT_REMINDERS)

  useEffect(() => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      setPush(isIOS() && !isStandalone() ? 'needs-home-screen' : 'unsupported')
      return
    }
    if (Notification.permission === 'denied') return setPush('blocked')
    void currentSubscription().then((s) => setPush(s && Notification.permission === 'granted' ? 'on' : 'off'))
  }, [])

  // Load saved reminder settings for this account.
  useEffect(() => {
    if (!userId || !supabase) return
    void supabase
      .from('reminder_prefs')
      .select('prefs')
      .eq('user_id', userId)
      .maybeSingle()
      .then(({ data }) => {
        const p = data?.prefs as Partial<ReminderPrefs> | undefined
        if (p) setPrefs({ ...DEFAULT_REMINDERS, ...p })
      })
  }, [userId])

  const savePrefs = useCallback(
    async (next: ReminderPrefs) => {
      setPrefs(next)
      if (!userId || !supabase) return
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
      const { error } = await supabase.from('reminder_prefs').upsert({ user_id: userId, tz, prefs: next, updated_at: new Date().toISOString() })
      if (error) throw error
    },
    [userId],
  )

  /** Asks permission and registers this phone for notifications. Must run from a tap. */
  const enable = useCallback(async () => {
    if (!userId || !supabase) throw new Error('Sign in first')
    if (!VAPID) throw new Error('Notifications aren’t set up in this build')
    const permission = await Notification.requestPermission()
    if (permission !== 'granted') {
      setPush(permission === 'denied' ? 'blocked' : 'off')
      throw new Error(permission === 'denied' ? 'Notifications are blocked. Turn them on in iPhone Settings → Notifications → Life Journal.' : 'Notifications weren’t allowed')
    }
    const reg = await navigator.serviceWorker.ready
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID) }))
    const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } }
    const { error } = await supabase.from('push_subscriptions').upsert({ endpoint: json.endpoint, user_id: userId, p256dh: json.keys.p256dh, auth: json.keys.auth })
    if (error) throw error
    await savePrefs(prefs) // also stores the time zone
    setPush('on')
  }, [userId, prefs, savePrefs])

  const disable = useCallback(async () => {
    const sub = await currentSubscription()
    if (sub) {
      await supabase?.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
      await sub.unsubscribe()
    }
    setPush('off')
  }, [])

  return { push, prefs, savePrefs, enable, disable }
}
