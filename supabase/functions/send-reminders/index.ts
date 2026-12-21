// Sends due reminders as phone notifications. Supabase runs this every 15
// minutes (see supabase/reminders.sql). Calling it more often is harmless:
// each reminder is sent at most once a day (reminder_log).
import webpush from 'npm:web-push@3.6.7'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { DEFAULT_PREFS, type DayData, type Prefs, dueReminders, localNow, mealOfHour } from './plan.ts'

const VAPID_PUBLIC = 'BBEMud03Jh0vPCkbmh7YMuvejXyuPZ3490ckUKNIxH2ZzT-ZVcZwVERjouQuI_1GQ_BSLwh883DZ7KbssGrwkf8'
const APP_URL = 'https://phoebegrace.github.io/healthy-life-tracker/'

Deno.serve(async () => {
  const priv = Deno.env.get('VAPID_PRIVATE_KEY')
  if (!priv) return new Response('VAPID_PRIVATE_KEY is not set', { status: 500 })
  webpush.setVapidDetails(APP_URL, VAPID_PUBLIC, priv)

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data: subs } = await db.from('push_subscriptions').select('user_id, endpoint, p256dh, auth')
  if (!subs?.length) return new Response('no subscriptions')
  const { data: prefRows } = await db.from('reminder_prefs').select('user_id, tz, prefs')
  const prefsOf = new Map((prefRows ?? []).map((r) => [r.user_id as string, r]))

  let sent = 0
  for (const userId of new Set(subs.map((s) => s.user_id as string))) {
    const row = prefsOf.get(userId)
    const tz = (row?.tz as string) || 'Asia/Manila'
    const prefs: Prefs = { ...DEFAULT_PREFS, ...((row?.prefs as Partial<Prefs>) ?? {}) }
    const { dateKey, minutes } = localNow(new Date(), tz)

    const [water, checks, entries, log] = await Promise.all([
      db.from('water').select('glasses').eq('user_id', userId).eq('date_key', dateKey).maybeSingle(),
      db.from('checks').select('item, done').eq('user_id', userId).eq('date_key', dateKey),
      db.from('entries').select('created_at, food_id').eq('user_id', userId).eq('date_key', dateKey).eq('deleted', false),
      db.from('reminder_log').select('reminder').eq('user_id', userId).eq('date_key', dateKey),
    ])
    const hourIn = (ms: number) => Number(new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }).format(new Date(ms)))
    const minutesIn = (ms: number) => localNow(new Date(ms), tz).minutes
    // Only food counts as a meal; notes, sleep, money and work items ride in the same table.
    const META = ['journal-note', 'steps', 'sleep', 'fitness-profile', 'skin-profile', 'skin-scan', 'achievements-seen', 'highlights', 'me-profile', 'weight']
    const isMeta = (id: string) => META.includes(id) || id.startsWith('money-') || id.startsWith('work-')
    const food = (entries.data ?? []).filter((e) => !isMeta(String(e.food_id)))
    const journaled = (entries.data ?? []).some((e) => e.food_id === 'journal-note')
    // Work tasks are kept with a placeholder date, so look them up by kind.
    const { data: taskRows } = await db.from('entries').select('note').eq('user_id', userId).eq('food_id', 'work-task').eq('deleted', false)
    const workDue: string[] = []
    for (const r of taskRows ?? []) {
      try {
        const t = JSON.parse(String(r.note)) as { title: string; done: boolean; due?: string }
        if (!t.done && t.due && t.due <= dateKey) workDue.push(t.title)
      } catch {
        /* skip */
      }
    }
    const mealTimes: DayData['mealTimes'] = {}
    for (const e of food) {
      const ms = Number(e.created_at)
      const meal = mealOfHour(hourIn(ms))
      if (meal === 'snacks') continue
      const m = minutesIn(ms)
      if (mealTimes[meal] == null || m < mealTimes[meal]!) mealTimes[meal] = m
    }
    const day: DayData = {
      glasses: Number(water.data?.glasses ?? 0),
      checks: Object.fromEntries((checks.data ?? []).map((c) => [c.item, !!c.done])),
      mealsLogged: new Set(food.map((e) => mealOfHour(hourIn(Number(e.created_at))))),
      mealTimes,
      journaled,
      workDue,
    }
    const due = dueReminders(prefs, minutes, day, new Set((log.data ?? []).map((l) => l.reminder as string)))

    for (const r of due) {
      // Log first, so two overlapping runs can't both send it.
      const { error } = await db.from('reminder_log').insert({ user_id: userId, date_key: dateKey, reminder: r.id })
      if (error) continue
      const payload = JSON.stringify({ title: r.title, body: r.body, tag: r.id, url: APP_URL })
      for (const s of subs.filter((x) => x.user_id === userId)) {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600 })
          sent++
        } catch (err) {
          const code = (err as { statusCode?: number }).statusCode
          if (code === 404 || code === 410) await db.from('push_subscriptions').delete().eq('endpoint', s.endpoint)
        }
      }
    }
  }
  return new Response(`sent ${sent}`)
})
