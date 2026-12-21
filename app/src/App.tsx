import { X, Briefcase, ChevronLeft, UtensilsCrossed, Wallet, Home, ListChecks, Plus, Settings, Flower2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { HabitsView } from '@/components/app/habits-view'
import { StepsSetupSheet, SurveySheet } from '@/components/app/fitness'
import { SkinSurveySheet, SkinToday, SkinView } from '@/components/app/skin-view'
import { LogSleepSheet } from '@/components/app/sleep'
import { sessionEntry, sessionsOf } from '@/lib/sleep'
import { SKIN_SHELF, STARTER_SHELF, concernItem, shelfText, type Shelf, type SkinReading } from '@/lib/skincare'
import type { SkinProfile } from '@/lib/skincare'
import { JournalView } from '@/components/app/journal-view'
import { MonthGrid } from '@/components/app/month-grid'
import { AddSheet, DetailSheet, MealSheet, SettingsSheet, type AiState, type Draft, type PhotoState } from '@/components/app/sheets'
import { TodayView } from '@/components/app/today-view'
import { Section, haptic } from '@/components/app/ios'
import { BottomSheet } from '@/components/motion/bottom-sheet'
import { Toaster, toast } from '@/components/motion/animated-toast-stack'
import { ChatSheet } from '@/components/app/chat-sheet'
import { foodById } from '@/lib/foods'
import { MEALS, MEAL_TIME, groupByMeal, mealOf, type MealId } from '@/lib/meals'
import { readReceipt, dailyHighlights, analyzeMoney, readStatement, readSkin, aiErrorMessage, canRead, readFood, type FoodReading } from '@/lib/ai'
import { useReminders } from '@/lib/reminders'
import { makeSticker, preloadCutout } from '@/lib/cutout'
import { flySticker, revealOnScroll } from '@/lib/motion'
import { cloudAvailable, signIn, signOut, signUp, useSession } from '@/lib/sync'
import { extrasOf, SIMBANG_GABI, FITNESS_PROFILE, SKIN_PROFILE, SKIN_SCAN, JOURNAL_NOTE, STEPS, dateOf, isMeta, isNote, keyOf, noteId, shrinkPhoto, stepsId, useChecks, useEntries, useWater, type Entry, type JournalExtras } from '@/lib/store'
import { SURVEY, type FitnessProfile } from '@/lib/workouts'
import { MoneyAutomateSheet, MoneyView, type MoneyActions } from '@/components/app/money-view'
import { AchievementsCard, UnlockPopup } from '@/components/app/achievements'
import { statementId, type StatementReading, MONEY_ANALYSIS, moneySummary, type MoneyAnalysis, MONEY_BUDGET, goalEntry, accountEntry, billEntry, findAccount, guessCategory, mainAccount, moneyOf, txEntry } from '@/lib/money'
import { HabitsMini, HomeView, type HomeStats } from '@/components/app/home-view'
import { ReceiptSheet, type ReceiptSave } from '@/components/app/receipt-sheet'
import { MeCard } from '@/components/app/me-card'
import { clear as idbClear, del as idbDel, get as idbGet, set as idbSet } from 'idb-keyval'
import { nudgesFor } from '@/lib/nudges'
import { useUsdRate } from '@/lib/fx'
import { setCardStatements, setUsdRate } from '@/lib/money'
import { WorkToday, WorkView, type WorkActions } from '@/components/app/work-view'
import { clientEntry, folderEntry, logoEntry, newWorkId, projectEntry, taskEntry, workOf, type Client, type Project } from '@/lib/work'
import { ME_PROFILE, WEIGHT, isWorkDay, meSummary, weightEntry, workHours, type Me } from '@/lib/me'
import { catOf, type ReceiptReading } from '@/lib/money'
import { WeeklyRecap } from '@/components/app/weekly-recap'
import { ChecklistCard } from '@/components/app/checklist-card'
import { AREAS, HIGHLIGHTS, areaPrompt, areaSummaries, daySummary, type Area, type Highlights } from '@/lib/highlights'
import { monthForecast, totals, billStatus as billStatusFn } from '@/lib/money'
import { CHECK_ITEMS, FITNESS_ITEMS, WATER_GOAL, type CheckItem } from '@/lib/store'
import { GUIDE_KCAL } from '@/lib/foods'
import { fmtMins } from '@/lib/sleep'
import { fineItem, ACHIEVEMENTS, ACHIEVEMENTS_SEEN, levelName, pointsSummary, unlocked, type Achievement, type Ctx } from '@/lib/achievements'
import { Glyph } from '@/components/app/glyph'

type View = 'home' | 'today' | 'journal' | 'habits' | 'skin' | 'money' | 'work' | 'achievements'

const TABS: { id: View; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'today', label: 'Food', icon: UtensilsCrossed },
  { id: 'journal', label: 'Habits', icon: ListChecks },
  { id: 'skin', label: 'Skin', icon: Flower2 },
  { id: 'money', label: 'Money', icon: Wallet },
  { id: 'work', label: 'Work', icon: Briefcase },
]

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

export default function App() {
  const { session } = useSession()
  // Each account's data stays its own: if a different account signs in on this device,
  // the copy saved here is cleared first, so it never gets uploaded into the wrong account.
  const [userId, setUserId] = useState<string | null>(null)
  useEffect(() => {
    const id = session?.user.id ?? null
    if (!id) {
      setUserId(null)
      return
    }
    let alive = true
    void (async () => {
      const owner = await idbGet<string>('hlt:owner')
      if (owner && owner !== id) {
        await idbClear()
        await idbSet('hlt:owner', id)
        location.reload()
        return
      }
      if (!owner) await idbSet('hlt:owner', id)
      if (alive) setUserId(id)
    })()
    return () => {
      alive = false
    }
  }, [session?.user.id])
  const { entries: allEntries, photos, ready, add, remove, update, sync, syncNow } = useEntries(userId)
  // Remember the tab you're on, so a refresh keeps you there.
  const [view, setView] = useState<View>(() => {
    try {
      const v = localStorage.getItem('view') as View | null
      return v && ['home', 'today', 'journal', 'habits', 'skin', 'money', 'work', 'achievements'].includes(v) ? v : 'home'
    } catch {
      return 'home'
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem('view', view)
    } catch {
      /* private mode */
    }
  }, [view])
  // Journal notes, steps and the fitness survey ride along with food saves but never count as food.
  const entries = useMemo(() => allEntries.filter((e) => !isMeta(e)), [allEntries])
  const { notes, steps, profileEntry, skinEntry } = useMemo(() => {
    const notes: Record<string, Entry> = {}
    const steps: Record<string, number> = {}
    let profileEntry: Entry | undefined
    let skinEntry: Entry | undefined
    for (const e of allEntries) {
      if (isNote(e)) notes[e.dateKey] = e
      else if (e.foodId === STEPS) steps[e.dateKey] = e.portion
      else if (e.foodId === FITNESS_PROFILE && (!profileEntry || (e.updatedAt ?? 0) > (profileEntry.updatedAt ?? 0))) profileEntry = e
      else if (e.foodId === SKIN_PROFILE && (!skinEntry || (e.updatedAt ?? 0) > (skinEntry.updatedAt ?? 0))) skinEntry = e
    }
    return { notes, steps, profileEntry, skinEntry }
  }, [allEntries])
  const profile = useMemo<FitnessProfile | null>(() => {
    try {
      return profileEntry ? (JSON.parse(profileEntry.note) as FitnessProfile) : null
    } catch {
      return null
    }
  }, [profileEntry])
  const skinProfile = useMemo<SkinProfile | null>(() => {
    try {
      return skinEntry ? (JSON.parse(skinEntry.note) as SkinProfile) : null
    } catch {
      return null
    }
  }, [skinEntry])
  const [skinSurveyOpen, setSkinSurveyOpen] = useState(false)
  const sleep = useMemo(() => sessionsOf(allEntries), [allEntries])
  // Sleep hours picked in the Journal ("Sleep last night"), in minutes per day.
  const journalSleep = useMemo(() => {
    const m: Record<string, number> = {}
    for (const [k, n] of Object.entries(notes)) {
      const h = extrasOf(n).sleep
      if (h) m[k] = h * 60
    }
    return m
  }, [notes])
  const sleepByDay = useMemo(() => {
    const m: Record<string, number> = {}
    for (const s of sleep) m[s.dateKey] = (m[s.dateKey] ?? 0) + s.mins
    // A day without a timed night sleep uses the Journal hours.
    for (const [k, mins] of Object.entries(journalSleep)) if (!sleep.some((s) => s.dateKey === k && !s.nap)) m[k] = (m[k] ?? 0) + mins
    return m
  }, [sleep, journalSleep])
  const [logSleepOpen, setLogSleepOpen] = useState(false)
  const stepsSyncedAt = useMemo(() => {
    let t = 0
    for (const e of allEntries) if (e.foodId === STEPS) t = Math.max(t, Number(e.note) || e.updatedAt || 0)
    return t || null
  }, [allEntries])
  const addSleep = (start: number, end: number, nap?: boolean) => {
    const e = sessionEntry(start, end, nap)
    void add(e, null)
    setLogSleepOpen(false)
    toast.success(`${e.name === 'Nap' ? 'Nap' : 'Sleep'} saved`, { description: `${Math.floor(e.portion / 60)}h ${e.portion % 60}m` })
  }
  const saveSkin = (p: SkinProfile) => {
    saveMeta(SKIN_PROFILE, '0000-01-01', SKIN_PROFILE, { note: JSON.stringify(p), name: 'Skin survey' })
    setSkinSurveyOpen(false)
    toast.success('Skin survey saved', { description: 'Your routine is tailored now.' })
  }
  /** Saves a non-food entry: updates it if it exists, else adds it. */
  const saveMeta = (id: string, dateKey: string, foodId: string, patch: Partial<Entry>) => {
    if (allEntries.some((e) => e.id === id)) update(id, patch)
    else {
      const day = dateOf(dateKey)
      day.setHours(23, 0, 0, 0)
      void add({ id, dateKey, createdAt: day.getTime(), name: '', note: '', foodId, portion: 0, kcal: 0, hasPhoto: false, ...patch }, null)
    }
  }
  const { me, weights } = useMemo(() => {
    let meEntry: Entry | undefined
    const w: { dateKey: string; kg: number }[] = []
    for (const e of allEntries) {
      if (e.foodId === ME_PROFILE && (!meEntry || (e.updatedAt ?? 0) > (meEntry.updatedAt ?? 0))) meEntry = e
      else if (e.foodId === WEIGHT && e.portion > 0) w.push({ dateKey: e.dateKey, kg: e.portion })
    }
    let me: Me | null = null
    try {
      me = meEntry ? (JSON.parse(meEntry.note) as Me) : null
    } catch {
      me = null
    }
    return { me, weights: w.sort((a, b) => a.dateKey.localeCompare(b.dateKey)) }
  }, [allEntries])
  const latestKg = weights.length ? weights[weights.length - 1].kg : null
  /** What the AI knows about you: the Me card plus your workout goals. */
  const aboutMe = [meSummary(me, latestKg), profile?.goals?.length ? `wellness goals: ${profile.goals.map((g) => SURVEY.goals.find((x) => x.v === g)?.label.toLowerCase() ?? g).join(', ')}` : ''].filter(Boolean).join('; ')
  const saveMe = (m: Me) => {
    saveMeta(ME_PROFILE, '0000-01-01', ME_PROFILE, { note: JSON.stringify(m), name: 'Me' })
    toast.success('Saved', { description: 'AI will use your details for tips.' })
  }
  const logWeight = (kg: number) => {
    const e = weightEntry(kg)
    if (allEntries.some((x) => x.id === e.id)) update(e.id, { portion: kg })
    else void add(e, null)
  }
  const work = useMemo(() => workOf(allEntries), [allEntries])
  const upsert = (e: Entry) => {
    if (allEntries.some((x) => x.id === e.id)) update(e.id, { note: e.note, name: e.name })
    else void add(e, null)
  }
  /** Saves a new logo photo and drops the old one. */
  const swapLogo = (old: string | undefined, blob: Blob | null | undefined) => {
    if (!blob) return old
    const id = newWorkId('wl')
    void add(logoEntry(id), blob)
    if (old) remove(old)
    return id
  }
  const workActions: WorkActions = {
    saveFolder: (f, logo) => upsert(folderEntry({ ...f, logo: swapLogo(f.logo, logo) })),
    deleteFolder: (f) => remove(f.id),
    saveClient: (c, logo) => upsert(clientEntry({ ...c, logo: swapLogo(c.logo, logo) })),
    deleteClient: (c: Client) => {
      for (const p of work.projects.filter((x) => x.client === c.id)) {
        work.tasks.filter((t) => t.project === p.id).forEach((t) => remove(t.id))
        if (p.logo) remove(p.logo)
        remove(p.id)
      }
      if (c.logo) remove(c.logo)
      remove(c.id)
      toast(`Deleted ${c.name}`)
    },
    saveProject: (p, logo) => upsert(projectEntry({ ...p, logo: swapLogo(p.logo, logo) })),
    deleteProject: (p: Project) => {
      work.tasks.filter((t) => t.project === p.id).forEach((t) => remove(t.id))
      if (p.logo) remove(p.logo)
      remove(p.id)
    },
    saveTask: (t) => upsert(taskEntry(t)),
    deleteTask: (t) => remove(t.id),
  }
  const saveNote = (dateKey: string, text: string, mood: string, extras: JournalExtras) => {
    saveMeta(noteId(dateKey), dateKey, JOURNAL_NOTE, { note: text, name: mood, ai: { journal: extras } as unknown as Entry['ai'] })
    toast.success('Saved to your journal')
  }
  const saveProfile = (p: FitnessProfile) => {
    saveMeta(FITNESS_PROFILE, '0000-01-01', FITNESS_PROFILE, { note: JSON.stringify(p), name: 'Fitness survey' })
    setSurveyOpen(false)
    toast.success('Survey saved', { description: 'Your workouts are picked for you now.' })
  }
  const [surveyOpen, setSurveyOpen] = useState(false)
  const [stepsHelpOpen, setStepsHelpOpen] = useState(false)

  // Steps sent in by the iPhone Shortcut: ...?steps=6543 (optionally &date=YYYY-MM-DD).
  const stepsDone = useRef(false)
  useEffect(() => {
    if (!ready || stepsDone.current) return
    const q = new URLSearchParams(window.location.search)
    const raw = q.get('steps')
    if (raw == null) return
    stepsDone.current = true
    const n = Math.round(parseFloat(raw.replace(/[^0-9.]/g, '')))
    const dateKey = /^\d{4}-\d{2}-\d{2}$/.test(q.get('date') ?? '') ? q.get('date')! : keyOf(new Date())
    window.history.replaceState(null, '', window.location.pathname)
    if (!Number.isFinite(n) || n < 0) return
    saveMeta(stepsId(dateKey), dateKey, STEPS, { portion: n, name: 'Steps', note: String(Date.now()) })
    toast.success(`Steps synced: ${n.toLocaleString('en-US')}`, { description: 'From Apple Health' })
    setView('habits')
  }, [ready]) // eslint-disable-line react-hooks/exhaustive-deps
  const { water, change: changeWater } = useWater(userId)
  const checks = useChecks(userId)
  // Today's USD→PHP rate, so USD income counts in pesos everywhere.
  const fx = useUsdRate()
  setUsdRate(fx.rate)
  // Your skincare shelf. Before it's ever edited, anyone who already used the skin routines keeps the products it started with.
  const shelfEntry = allEntries.find((e) => e.id === SKIN_SHELF)
  const shelf = useMemo<Shelf>(() => {
    if (shelfEntry) {
      try {
        return (JSON.parse(shelfEntry.note) as { items: Shelf }).items ?? []
      } catch {
        return []
      }
    }
    return checks.everDone('skin-') || allEntries.some((e) => e.foodId === SKIN_PROFILE || e.foodId === SKIN_SCAN) ? STARTER_SHELF : []
  }, [shelfEntry, checks, allEntries])
  const saveShelf = (items: Shelf) => saveMeta(SKIN_SHELF, '0000-01-01', SKIN_SHELF, { note: JSON.stringify({ items }), name: 'Skin shelf' })
  const reminders = useReminders(userId)
  const todayKey = useMemo(() => keyOf(new Date()), [])
  const [scanning, setScanning] = useState(false)
  const skinScan = useMemo<SkinReading | null>(() => {
    const e = allEntries.find((x) => x.id === `skinscan-${todayKey}`)
    try {
      return e ? (JSON.parse(e.note) as SkinReading) : null
    } catch {
      return null
    }
  }, [allEntries, todayKey])
  const scanFace = async (file: File) => {
    setScanning(true)
    try {
      const photo = await shrinkPhoto(file, 1200)
      const hour = new Date().getHours()
      const r = await readSkin(photo, `It is ${hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}. ${skinProfile ? `My skin survey: ${JSON.stringify(skinProfile)}.` : ''}\nMy products:\n${shelfText(shelf)}`)
      for (let i = 0; i < 6; i++) if (checks.isDone(todayKey, `scan-tip:${i}`)) checks.toggle(todayKey, `scan-tip:${i}`)
      saveMeta(`skinscan-${todayKey}`, todayKey, SKIN_SCAN, { note: JSON.stringify({ ...r, at: Date.now() }), name: 'Face scan' })
      if (r.is_face) {
        // Fill today's skin check from what was seen.
        const all = ['calm', 'pimple', 'oily', 'dry', 'irritated', 'marks'] as const
        for (const c of all) if (checks.isDone(todayKey, concernItem(c)) !== r.concerns.includes(c)) checks.toggle(todayKey, concernItem(c))
      }
      toast.success(r.is_face ? 'Skin scanned' : 'No face found', { description: r.is_face ? 'Tonight’s routine is updated.' : 'Try a front-facing selfie.' })
    } catch (err) {
      toast.error(aiErrorMessage(err))
    } finally {
      setScanning(false)
    }
  }

  /* ───────── money ───────── */
  const money = useMemo(() => moneyOf(allEntries), [allEntries])
  const [automateOpen, setAutomateOpen] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const analysisEntry = allEntries.find((e) => e.id === MONEY_ANALYSIS)
  const moneyAnalysis = useMemo<MoneyAnalysis | null>(() => {
    try {
      return analysisEntry ? JSON.parse(analysisEntry.note) : null
    } catch {
      return null
    }
  }, [analysisEntry])
  const statements = useMemo(() => {
    const m: Record<string, StatementReading> = {}
    for (const e of allEntries)
      if (e.id.startsWith('stmt-'))
        try {
          m[e.id.slice(5)] = JSON.parse(e.note)
        } catch {
          /* skip */
        }
    return m
  }, [allEntries])
  setCardStatements(statements)
  const [readingStatement, setReadingStatement] = useState<string | null>(null)
  const onReadStatement = async (file: File, a: { id: string; name: string }) => {
    if (!session) {
      toast.error('Sign in (Settings) to read statements')
      return
    }
    setReadingStatement(a.id)
    try {
      const r = await readStatement(file, a.name)
      saveMeta(statementId(a.id), '0000-01-01', 'money-statement', { note: JSON.stringify({ ...r, at: Date.now() }), name: `${a.name} statement` })
      toast.success(r.readable ? 'Statement read' : 'Couldn’t read that PDF')
    } catch (err) {
      toast.error(aiErrorMessage(err))
    } finally {
      setReadingStatement(null)
    }
  }
  const onImportStatement = (a: import('@/lib/money').Account, lines: import('@/lib/money').StatementTx[], updateCard: boolean, s: StatementReading) => {
    const main = money.accounts.find((x) => x.main) ?? money.accounts.find((x) => x.kind !== 'credit' && x.kind !== 'loan')
    // Skip lines already in the app (same day and amount, from a scan before), so scanning twice or overlapping statements don't duplicate.
    const seen = new Set(money.txs.map((t) => `${keyOf(new Date(t.at))}|${Math.round(t.amount * 100)}|${t.kind}`))
    let skipped = 0
    lines.forEach((l, i) => {
      const at = (new Date(l.date).getTime() || Date.now()) + 12 * 3600000
      const kind = l.type === 'payment' ? 'payment' : l.type === 'refund' || l.type === 'cashback' ? 'income' : 'expense'
      const k = `${keyOf(new Date(at))}|${Math.round(l.amount * 100)}|${kind}`
      if (seen.has(k)) {
        skipped++
        return
      }
      seen.add(k)
      const id = `tx-stmt-${at.toString(36)}-${i}`
      if (l.type === 'payment') void add(txEntry({ kind: 'payment', amount: l.amount, account: main?.id ?? '', to: a.id, category: 'other', note: `${a.name} payment`, at }, id), null)
      else if (l.type === 'refund' || l.type === 'cashback') void add(txEntry({ kind: 'income', amount: l.amount, account: a.id, category: l.type === 'cashback' ? 'cashback' : 'other-income', note: l.description, at }, id), null)
      else void add(txEntry({ kind: 'expense', amount: l.amount, account: a.id, category: l.category || 'other', note: l.description + (l.installment_total > 1 ? ` (${l.installment_current}/${l.installment_total})` : ''), at }, id), null)
    })
    if (updateCard) {
      const due = s.due_date ? new Date(s.due_date).getDate() : undefined
      moneyActions.saveAccount({ ...a, dueDay: due || a.dueDay, limit: s.credit_limit || a.limit }, a.id)
    }
    const added = lines.length - skipped
    toast.success(lines.length ? `Added ${added} from the statement${skipped ? ` · ${skipped} already in the app, skipped` : ''}` : 'Card updated')
  }
  const runAnalysis = async () => {
    setAnalyzing(true)
    try {
      const r = await analyzeMoney(moneySummary(money))
      saveMeta(MONEY_ANALYSIS, '0000-01-01', MONEY_ANALYSIS, { note: JSON.stringify({ ...r, at: Date.now() }), name: 'Money check' })
      toast.success('Money check ready')
    } catch (err) {
      toast.error(aiErrorMessage(err))
    } finally {
      setAnalyzing(false)
    }
  }
  const moneyActions: MoneyActions = {
    addTx: (tx) => {
      void add(txEntry(tx), null)
      toast.success(tx.category === 'shares' ? `${tx.note.split(' · ')[0]} paid you ₱${tx.amount.toLocaleString('en-PH')}` : tx.covered ? 'Marked paid (by parents)' : tx.kind === 'expense' ? 'Expense saved' : tx.kind === 'income' ? 'Income saved' : 'Saved')
    },
    deleteTx: (id) => remove(id),
    updateTx: (id, patch) => {
      const cur = money.txs.find((x) => x.id === id)
      if (!cur) return
      const { id: _drop, ...rest } = { ...cur, ...patch }
      void _drop
      update(id, { note: JSON.stringify(rest), portion: rest.amount })
      toast.success('Saved')
    },
    saveAccount: (a, id) => {
      // Only one main account at a time.
      if (a.main) for (const o of money.accounts) if (o.main && o.id !== id) update(o.id, { note: JSON.stringify({ ...o, main: false }) })
      const e = accountEntry(a, id)
      if (id) update(id, { note: e.note, name: e.name })
      else void add(e, null)
    },
    deleteAccount: (id) => remove(id),
    saveBill: (b, id) => {
      const e = billEntry(b, id)
      if (id) update(id, { note: e.note, name: e.name, portion: e.portion })
      else void add(e, null)
    },
    deleteBill: (id) => remove(id),
    addMany: (list) => {
      const have = new Set(money.accounts.map((a) => a.name.toLowerCase()))
      list.filter((a) => !have.has(a.name.toLowerCase())).forEach((a, i) => void add(accountEntry(a, `acct-${Date.now().toString(36)}-${i}`), null))
      toast.success('Accounts added', { description: 'Tap each one to enter its balance.' })
    },
    addManyBills: (list) => {
      const have = new Set(money.bills.map((b) => b.name.toLowerCase()))
      list.filter((b) => !have.has(b.name.toLowerCase())).forEach((b, i) => void add(billEntry(b, `bill-${Date.now().toString(36)}-${i}`), null))
      toast.success('Bills added', { description: 'Tap each one to put in the amount.' })
    },
    saveGoal: (g, id) => {
      const e = goalEntry(g, id)
      if (id) update(id, { note: e.note, name: e.name, portion: e.portion })
      else void add(e, null)
      if (g.saved >= g.target) toast.success(`${g.name}: goal reached! `)
    },
    deleteGoal: (id) => remove(id),
    saveBudgets: (b) => saveMeta('money-budgets', '0000-01-01', MONEY_BUDGET, { note: JSON.stringify(b), name: 'Budgets' }),
  }
  // Spending sent in by a Shortcut: ?spend=250&from=GCash&note=Jollibee  or  ?income=500&to=BDO
  const moneyDone = useRef(false)
  useEffect(() => {
    if (!ready || moneyDone.current) return
    const q = new URLSearchParams(window.location.search)
    const spend = q.get('spend')
    const income = q.get('income')
    if (spend == null && income == null) return
    moneyDone.current = true
    window.history.replaceState(null, '', window.location.pathname)
    const amount = Math.round(parseFloat((spend ?? income ?? '').replace(/[^0-9.]/g, '')) * 100) / 100
    if (!(amount > 0)) return
    const note = (q.get('note') ?? '').slice(0, 120)
    const acct = findAccount(money.accounts, q.get(spend != null ? 'from' : 'to')) ?? mainAccount(money.accounts)
    if (!acct) {
      toast.error('Add an account in Money first', { description: 'Then automatic logging can work.' })
      setView('money')
      return
    }
    const kind = spend != null ? 'expense' : 'income'
    void add(txEntry({ kind, amount, account: acct.id, category: kind === 'expense' ? guessCategory(note) : 'other-income', note, at: Date.now() }), null)
    toast.success(`${kind === 'expense' ? 'Expense' : 'Income'} logged: ₱${amount.toLocaleString('en-PH')}`, { description: `${acct.name}${note ? ` · ${note}` : ''}` })
    setView('money')
  }, [ready]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ───────── achievements ───────── */
  const seenEntry = allEntries.find((e) => e.id === ACHIEVEMENTS_SEEN)
  const seen = useMemo<{ ids: string[]; start: string } | null>(() => {
    try {
      return seenEntry ? JSON.parse(seenEntry.note) : null
    } catch {
      return null
    }
  }, [seenEntry])
  const achCtx: Ctx = useMemo(
    () => ({
      isDone: checks.isDone,
      todayKey,
      steps,
      sleep: sleepByDay,
      water,
      notes,
      stepGoal: profile?.stepGoal ?? 8000,
      money,
      scans: allEntries.filter((e) => e.foodId === SKIN_SCAN).length,
      start: seen?.start ?? todayKey,
    }),
    [checks.isDone, todayKey, steps, sleepByDay, water, notes, profile, money, allEntries, seen],
  )
  const journalLevel = useMemo(() => {
    const s = pointsSummary(achCtx)
    return { level: s.level, name: levelName(s.level), points: s.total, badges: unlocked(achCtx).length }
  }, [achCtx])
  /* ───────── home ───────── */
  const homeStats: HomeStats = useMemo(() => {
    const food = entries.filter((e) => e.dateKey === todayKey)
    const t = totals(money)
    const fc = monthForecast(money)
    const next = billStatusFn(money.bills, money.txs, new Date(), money.accounts).filter((s) => !s.paid && !s.nextMonth && !s.bill.parents && s.bill.amount > 0 && s.bill.dueDay).sort((a, b) => a.daysLeft - b.daysLeft)[0]
    const pe = (n: number) => `₱${Math.round(n).toLocaleString('en-PH')}`
    return {
      kcal: food.reduce((s, e) => s + e.kcal, 0),
      kcalGoal: GUIDE_KCAL,
      meals: food.length,
      glasses: water[todayKey] ?? 0,
      waterGoal: WATER_GOAL,
      skinAm: checks.isDone(todayKey, 'skin-am'),
      skinPm: checks.isDone(todayKey, 'skin-pm'),
      have: money.accounts.length ? pe(t.have) : '—',
      after: money.accounts.length && (fc.inSum || fc.dueSum) ? pe(fc.after) : null,
      nextDue: next ? `Next: ${next.bill.name.replace(' · to pay', '')} ${pe(next.bill.amount)}` : null,
      sleep: sleepByDay[todayKey] ? fmtMins(sleepByDay[todayKey]) : '—',
      steps: steps[todayKey] ?? 0,
      stepGoal: profile?.stepGoal ?? 8000,
      level: journalLevel.level,
      levelName: journalLevel.name,
      points: journalLevel.points,
    }
  }, [entries, todayKey, money, water, checks, sleepByDay, steps, profile, journalLevel])
  const nudges = useMemo(() => {
    const fc = monthForecast(money)
    return nudgesFor(new Date(), {
      afterDues: money.accounts.length && (fc.inSum || fc.dueSum) ? fc.after : null,
      sleptMins: sleepByDay[todayKey],
      glasses: water[todayKey] ?? 0,
      waterGoal: WATER_GOAL,
      workDue: work.tasks.filter((x) => !x.done && x.due && x.due <= todayKey).length,
      isWorkDay: isWorkDay(me?.work),
      name: me?.name,
    })
  }, [money, sleepByDay, water, todayKey, work, me])
  const hlEntry = allEntries.find((e) => e.id === `${HIGHLIGHTS}-${todayKey}`)
  const highlights = useMemo<Highlights | null>(() => {
    try {
      return hlEntry ? JSON.parse(hlEntry.note) : null
    } catch {
      return null
    }
  }, [hlEntry])
  const [hlLoading, setHlLoading] = useState(false)
  const [hlUpdating, setHlUpdating] = useState<Area[]>([])
  const hlInput = () => ({ todayKey, entries, water, isDone: checks.isDone, steps, sleep: sleepByDay, sessions: sleep, notes, money, stepGoal: profile?.stepGoal ?? 8000, level: `${journalLevel.level} (${journalLevel.name})`, me: aboutMe })
  // What each area's data looks like right now. Only areas whose data changed get rewritten.
  const areaNow = useMemo(() => areaSummaries(hlInput()), [entries, water, checks, steps, sleepByDay, sleep, notes, money, todayKey, journalLevel.level, profile?.stepGoal, me, latestKg]) // eslint-disable-line react-hooks/exhaustive-deps
  const hlRef = useRef<Highlights | null>(null)
  hlRef.current = highlights
  const saveHl = (h: Highlights) => {
    hlRef.current = h
    saveMeta(`${HIGHLIGHTS}-${todayKey}`, todayKey, HIGHLIGHTS, { note: JSON.stringify(h), name: 'Highlights' })
  }
  const runHighlights = async () => {
    if (!session || hlLoading) return
    setHlLoading(true)
    const seen = { ...areaNow }
    try {
      const r = await dailyHighlights(daySummary(hlInput()))
      const now = Date.now()
      saveHl({ ...r, at: now, dateKey: todayKey, seen, areaAt: Object.fromEntries(AREAS.map((a) => [a, now])) })
    } catch (err) {
      toast.error(aiErrorMessage(err))
    } finally {
      setHlLoading(false)
    }
  }
  /** Rewrites just the areas whose data changed, one at a time. */
  const hlBusy = useRef(false)
  const updateAreas = async () => {
    const h = hlRef.current
    if (!session || !h || hlBusy.current || hlLoading || document.visibilityState !== 'visible') return
    if (!h.seen) {
      saveHl({ ...h, seen: { ...areaNow } })
      return
    }
    const changed = AREAS.filter((a) => h.seen?.[a] !== areaNow[a])
    if (!changed.length) return
    hlBusy.current = true
    setHlUpdating(changed)
    try {
      for (const a of changed) {
        const snapshot = areaNow[a]
        try {
          const r = await dailyHighlights(areaPrompt(hlInput(), a, areaNow), a)
          const cur = hlRef.current ?? h
          const fresh = r.areas.find((x) => x.area === a)
          const areas = [...cur.areas.filter((x) => x.area !== a), ...(fresh ? [fresh] : [])].sort((x, y) => AREAS.indexOf(x.area) - AREAS.indexOf(y.area))
          saveHl({ ...cur, areas, seen: { ...cur.seen, [a]: snapshot }, areaAt: { ...cur.areaAt, [a]: Date.now() } })
        } catch {
          // Quietly try again on the next change.
        }
        setHlUpdating((u) => u.filter((x) => x !== a))
      }
    } finally {
      hlBusy.current = false
      setHlUpdating([])
    }
  }
  // After you log something, wait a little (in case more is coming) and then refresh only what changed.
  useEffect(() => {
    if (!ready || !session || !highlights) return
    const id = setTimeout(() => void updateAreas(), 12000)
    return () => clearTimeout(id)
  }, [areaNow, ready, session, !!highlights]) // eslint-disable-line react-hooks/exhaustive-deps
  // First highlights of the day, once synced data has had a moment to arrive.
  const hlAuto = useRef('')
  useEffect(() => {
    if (!ready || !session || highlights || hlAuto.current === todayKey) return
    const id = setTimeout(() => {
      hlAuto.current = todayKey
      void runHighlights()
    }, 4000)
    return () => clearTimeout(id)
  }, [ready, session, highlights, todayKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const [quickOpen, setQuickOpen] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  /** Everything the chat can see, built fresh for each question. */
  const chatContext = () => {
    const open = work.tasks.filter((t) => !t.done)
    const proj = (id: string) => work.projects.find((p) => p.id === id)
    const workText = open.length
      ? open
          .slice(0, 60)
          .map((t) => { const p = proj(t.project); const c = p && work.clients.find((x) => x.id === p.client); return `- ${t.title} (${[c?.name, p?.name].filter(Boolean).join(' · ')})${t.due ? `, due ${t.due}` : ''}${t.priority === 'high' ? ', high priority' : ''}` })
          .join('\n')
      : 'No open tasks.'
    return `${daySummary(hlInput())}\n\nMoney details:\n${moneySummary(money)}\n\nWork, open tasks:\n${workText}`
  }
  const receiptEntries = useMemo(() => allEntries.filter((e) => e.foodId === 'money-tx' && e.hasPhoto), [allEntries])
  const receiptRef = useRef<HTMLInputElement>(null)
  const receiptGalleryRef = useRef<HTMLInputElement>(null)
  const [receipt, setReceipt] = useState<{ blob: Blob; url: string; reading: ReceiptReading | null; loading: boolean } | null>(null)
  const onReceiptFile = async (file?: File | null) => {
    if (!file) return
    if (!session) {
      toast.error('Sign in (Settings) to read receipts')
      return
    }
    const blob = await shrinkPhoto(file, 1600)
    const url = URL.createObjectURL(blob)
    setReceipt({ blob, url, reading: null, loading: true })
    try {
      const r = await readReceipt(blob)
      setReceipt((cur) => (cur && cur.url === url ? { ...cur, reading: r, loading: false } : cur))
    } catch (err) {
      toast.error(aiErrorMessage(err))
      setReceipt(null)
    }
  }
  const saveReceipt = (s: ReceiptSave) => {
    if (!receipt?.reading) return
    const r = receipt.reading
    const byCat: Record<string, number> = {}
    for (const i of r.items) byCat[i.category] = (byCat[i.category] ?? 0) + i.amount
    const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1])
    const base = `tx-rc-${s.at.toString(36)}`
    if (s.split && cats.length > 1) {
      // Scale category amounts so they add up to the real total (after discounts and tax).
      const sum = cats.reduce((x, [, v]) => x + v, 0) || 1
      cats.forEach(([c, v], i) => {
        const amount = Math.round(((v / sum) * r.total) * 100) / 100
        const e = { ...txEntry({ kind: 'expense', amount, account: s.account, category: c, note: `${r.merchant || 'Receipt'} · ${catOf(c).label}`, at: s.at }, `${base}-${i}`), hasPhoto: i === 0 }
        void add(e, i === 0 ? receipt.blob : null)
      })
    } else {
      const e = { ...txEntry({ kind: 'expense', amount: r.total, account: s.account, category: cats[0]?.[0] ?? 'other', note: r.merchant || 'Receipt', at: s.at }, base), hasPhoto: true }
      void add(e, receipt.blob)
    }
    toast.success(`₱${r.total.toLocaleString('en-PH')} saved`, { description: `${r.merchant || 'Receipt'} · photo kept in your Journal` })
    setReceipt(null)
  }
  const [moneyQuick, setMoneyQuick] = useState<{ kind: 'expense' | 'income'; n: number } | null>(null)
  const [popup, setPopup] = useState<Achievement[]>([])
  useEffect(() => {
    if (!ready) return
    const t = setTimeout(() => {
      const now = unlocked(achCtx).map((a) => a.id)
      const fresh = now.filter((id) => !(seen?.ids ?? []).includes(id))
      if (!seen || fresh.length) {
        if (fresh.length) setPopup(ACHIEVEMENTS.filter((a) => fresh.includes(a.id)))
        saveMeta(ACHIEVEMENTS_SEEN, '0000-01-01', ACHIEVEMENTS_SEEN, { note: JSON.stringify({ ids: [...new Set([...(seen?.ids ?? []), ...now])], start: seen?.start ?? todayKey }), name: 'Achievements' })
      }
    }, 1500) // let synced data arrive first
    return () => clearTimeout(t)
  }, [ready, achCtx]) // eslint-disable-line react-hooks/exhaustive-deps
  const [selectedKey, setSelectedKey] = useState(todayKey)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [monthOpen, setMonthOpen] = useState(false)
  const [meal, setMeal] = useState<MealId | null>(null)
  // The meal a new save goes into: the one it was added from, else the one the clock says.
  const [addMeal, setAddMeal] = useState<MealId>(() => mealOf(Date.now()))
  const [detail, setDetail] = useState<Entry | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  // The photo being added: the original, its cut-out sticker and AI reading.
  const [photo, setPhoto] = useState<PhotoState | null>(null)
  const [ai, setAi] = useState<AiState>({ status: 'off' })
  const job = useRef<{ id: number; blob: Blob; sticker: Promise<Blob | null>; reading: Promise<FoodReading | null> } | null>(null)
  const jobId = useRef(0)
  const cameraRef = useRef<HTMLInputElement>(null)
  const mainRef = useRef<HTMLElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)

  const selLabel =
    selectedKey === todayKey ? 'Today' : dateOf(selectedKey).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
  const mealItems = useMemo(() => (meal ? groupByMeal(entries.filter((e) => e.dateKey === selectedKey))[meal] : []), [entries, meal, selectedKey])

  // Warm up the cut-out model in the background so the first snap is quick.
  useEffect(() => {
    const t = setTimeout(() => void preloadCutout(), 2500)
    return () => clearTimeout(t)
  }, [])

  // Sections slide up as they come into view, on every screen.
  useEffect(() => {
    if (!mainRef.current) return
    const stop = revealOnScroll(mainRef.current)
    return stop
  }, [view])

  const clearPhoto = () => {
    job.current = null
    setPhoto(null)
    setAi({ status: 'off' })
  }

  // A snapped photo that was closed without Keep stays as a draft (also after the app closes),
  // so an accidental swipe-down doesn't lose it.
  type FoodDraft = { blob: Blob; sticker: Blob | null; reading: FoodReading | null; at: number; meal: MealId }
  const [foodDraft, setFoodDraft] = useState<(FoodDraft & { url: string }) | null>(null)
  const DRAFT_KEY = 'food-draft'
  useEffect(() => {
    void idbGet<FoodDraft>(DRAFT_KEY).then((d) => {
      if (d?.blob && Date.now() - d.at < 3 * 86_400_000) setFoodDraft({ ...d, url: URL.createObjectURL(d.sticker ?? d.blob) })
      else if (d) void idbDel(DRAFT_KEY)
    })
  }, [])
  const saveDraft = (d: FoodDraft) => {
    void idbSet(DRAFT_KEY, d)
    setFoodDraft({ ...d, url: URL.createObjectURL(d.sticker ?? d.blob) })
  }
  const dropDraft = () => {
    void idbDel(DRAFT_KEY)
    setFoodDraft(null)
  }
  const stashDraft = () => {
    const j = job.current
    if (!j) return
    const base: FoodDraft = { blob: j.blob, sticker: null, reading: ai.status === 'done' ? ai.reading : null, at: Date.now(), meal: addMeal }
    saveDraft(base)
    // Fill in the cut-out and AI reading when they finish.
    void Promise.all([j.sticker, j.reading]).then(([s, rd]) => {
      void idbGet<FoodDraft>(DRAFT_KEY).then((cur) => {
        if (!cur || cur.at !== base.at) return
        saveDraft({ ...cur, sticker: s ?? cur.sticker, reading: rd ?? cur.reading })
      })
    })
  }
  const resumeDraft = () => {
    if (!foodDraft) return
    const d = foodDraft
    const id = ++jobId.current
    job.current = { id, blob: d.blob, sticker: Promise.resolve(d.sticker), reading: Promise.resolve(d.reading) }
    setPhoto({ url: URL.createObjectURL(d.blob), sticker: d.sticker ? URL.createObjectURL(d.sticker) : null })
    setAi(d.reading ? { status: 'done', reading: d.reading } : { status: canRead(!!session) ? 'error' : 'nokey', message: 'AI didn’t finish reading this one. You can still keep it.' } as AiState)
    setAddMeal(d.meal)
    setSheetOpen(true)
  }

  const journalTabs = (
    <div className="mt-3 flex rounded-[10px] bg-black/[.06] p-[3px]" role="tablist">
      {(
        [
          ['journal', 'Days'],
          ['habits', 'Today'],
        ] as const
      ).map(([id, label]) => (
        <button key={id} role="tab" aria-selected={view === id} onClick={() => { haptic(5); setView(id) }} className={`relative flex-1 rounded-[8px] py-1.5 text-[15px] font-semibold ${view === id ? '' : 'text-[var(--label-2)]'}`}>
          {view === id && <motion.span layoutId="journal-seg" className="absolute inset-0 rounded-[8px] bg-white shadow-[0_2px_6px_rgba(0,0,0,.12)]" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
          <span className="relative">{label}</span>
        </button>
      ))}
    </div>
  )
  const go = (v: View) => {
    setView(v)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const onFile = async (file?: File | null) => {
    if (!file) return
    const blob = await shrinkPhoto(file)
    const id = ++jobId.current
    const isCurrent = () => jobId.current === id
    setPhoto({ url: URL.createObjectURL(blob) })
    if (!sheetOpen) setAddMeal(mealOf(Date.now()))
    setSheetOpen(true)

    const sticker = makeSticker(blob, (p) => isCurrent() && setPhoto((ph) => (ph && ph.sticker === undefined ? { ...ph, progress: p } : ph))).then((b) => {
      if (isCurrent()) setPhoto((ph) => (ph ? { ...ph, sticker: b ? URL.createObjectURL(b) : null } : ph))
      return b
    })

    let reading: Promise<FoodReading | null> = Promise.resolve(null)
    if (canRead(!!session)) {
      setAi({ status: 'reading' })
      const eatenToday = entries.filter((e) => e.dateKey === todayKey).reduce((s, e) => s + e.kcal, 0)
      reading = readFood(blob, { eatenToday, time: new Date(), about: aboutMe }, !!session).then(
        (r) => {
          if (isCurrent()) setAi({ status: 'done', reading: r })
          return r
        },
        (err) => {
          if (isCurrent()) setAi({ status: 'error', message: aiErrorMessage(err) })
          return null
        },
      )
    } else {
      setAi({ status: 'nokey' })
    }
    job.current = { id, blob, sticker, reading }
  }

  const keep = async (d: Draft) => {
    const current = job.current
    if (current && foodDraft && current.blob === foodDraft.blob) dropDraft()
    const now = new Date()
    const day = dateOf(selectedKey)
    day.setHours(now.getHours(), now.getMinutes(), now.getSeconds())
    // Added to a meal other than the current one: file it at that meal's usual time.
    if (mealOf(day.getTime()) !== d.meal) {
      const [h, m] = MEAL_TIME[d.meal]
      day.setHours(h, m, now.getSeconds())
    }

    // Wait for the cut-out (it is quick); never wait for AI.
    const [stickerBlob] = await Promise.all([current ? current.sticker : Promise.resolve(null), wait(650)])
    const done = ai.status === 'done' && ai.reading.is_food ? ai.reading : null
    const aiWins = (r: FoodReading | null) => !!r && !d.foodTouched
    const f = foodById(aiWins(done) ? done!.closest_food_id : d.foodId)
    const baseKcal = aiWins(done) ? done!.total_kcal : f.kcal
    const entry: Entry = {
      id: `${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      dateKey: selectedKey,
      createdAt: day.getTime(),
      name: d.name.trim() || done?.name || (d.foodTouched || !current ? f.name : `${MEALS.find((m) => m.id === d.meal)!.label} plate`),
      note: d.note.trim(),
      foodId: f.id,
      portion: d.portion,
      kcal: d.kcal ?? Math.round(baseKcal * d.portion),
      hasPhoto: !!current,
      sticker: !!stickerBlob,
      ai: done ? { cuisine: done.cuisine, tags: done.tags, recommendation: done.recommendation, dishes: done.dishes } : undefined,
    }
    await add(entry, current ? (stickerBlob ?? current.blob) : null)

    // AI finished after Keep: fill in what the person left blank.
    if (current && !done) {
      void current.reading.then((r) => {
        if (!r || !r.is_food) return
        update(entry.id, {
          ai: { cuisine: r.cuisine, tags: r.tags, recommendation: r.recommendation, dishes: r.dishes },
          ...(d.name.trim() ? {} : { name: r.name }),
          ...(d.foodTouched || d.kcal != null ? {} : { kcal: Math.round(r.total_kcal * d.portion), foodId: foodById(r.closest_food_id).id }),
        })
      })
    }

    // Remember where the sticker sits in the sheet so it can fly to the board.
    const srcImg = document.querySelector<HTMLImageElement>('[data-fly="source"] img')
    const flyFrom = srcImg?.getBoundingClientRect()
    const flySrc = srcImg?.src
    void wait(550).then(() => {
      clearPhoto()
      setSheetOpen(false)
      if (flyFrom && flySrc) setTimeout(() => flySticker(flyFrom, flySrc, entry.id), 320)
      toast.success(`Kept: ${entry.name}`, {
        description: `~${entry.kcal} kcal · ${selLabel}`,
        action: { label: 'Undo', onClick: () => remove(entry.id) },
      })
    })
  }

  const camera = () => cameraRef.current?.click()
  const gallery = () => galleryRef.current?.click()

  return (
    <div className="app-bg relative min-h-dvh overflow-x-clip">
      {/* Desktop / iPad sidebar */}
      <aside className="ios-sidebar fixed inset-y-0 left-0 z-40 hidden w-[280px] flex-col px-3 pt-8 pb-5 lg:flex">
        <h1 className="px-3 text-[28px] font-bold tracking-[-0.02em]">Life Journal</h1>
        <nav className="mt-5 space-y-0.5">
          {TABS.map((t) => {
            const active = view === t.id || (t.id === 'journal' && view === 'habits')
            return (
              <button key={t.id} data-fly-target={t.id === 'journal' ? '' : undefined} onClick={() => go(t.id)} aria-current={active ? 'page' : undefined} className={`ios-side-row ${active ? 'is-active' : ''}`}>
                <t.icon className="size-[20px]" strokeWidth={2} />
                {t.label}
              </button>
            )
          })}
        </nav>
        <button onClick={() => setQuickOpen(true)} className="mt-6 flex items-center justify-center gap-2 rounded-[12px] bg-[#007aff] px-3 py-2.5 text-[16px] font-semibold text-white active:opacity-80">
          <Plus className="size-[20px]" strokeWidth={2.4} /> Quick add
        </button>
        <button onClick={() => setSettingsOpen(true)} className="ios-side-row mt-auto">
          <span className="ios-avatar size-8 text-[14px]">{(me?.name ?? session?.user.email ?? '?').slice(0, 1).toUpperCase()}</span>
          <span className="flex-1 text-left">
            <span className="block truncate text-[15px] font-semibold text-[var(--label)]">{session?.user.email ?? 'You'}</span>
            <span className="block text-[13px] text-[var(--label-2)]">
              {session ? (sync.status === 'syncing' ? 'Syncing…' : sync.status === 'error' ? 'Sync paused' : 'Synced') : cloudAvailable ? 'Sign in to sync' : 'On this device'}
            </span>
          </span>
          <Settings className="size-[18px] text-[var(--label-3)]" />
        </button>
      </aside>

      <div className="relative mx-auto max-w-[600px] px-4 pt-[max(14px,env(safe-area-inset-top))] pb-36 lg:max-w-[1240px] lg:pt-10 lg:pr-10 lg:pb-16 lg:pl-[320px]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.main
            ref={mainRef}
            key={view}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
          >
            {foodDraft && (view === 'home' || view === 'today') && !sheetOpen && (
              <div className="mx-4 mb-4 flex items-center gap-3 rounded-[16px] bg-[var(--card)] p-2.5 pr-3 shadow-[0_2px_10px_rgba(0,0,0,.06)]">
                <img src={foodDraft.url} alt="" className="size-12 shrink-0 rounded-[10px] object-cover" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold">Unsaved photo</span>
                  <span className="block truncate text-[13px] text-[var(--label-2)]">
                    {foodDraft.reading?.is_food ? foodDraft.reading.name : 'Snapped'} · {new Date(foodDraft.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                  </span>
                </span>
                <button onClick={dropDraft} aria-label="Discard draft" className="grid size-8 shrink-0 place-items-center rounded-full text-[var(--label-2)] active:bg-black/[.05]">
                  <X className="size-4" />
                </button>
                <button onClick={resumeDraft} className="shrink-0 rounded-full bg-[#007aff] px-3.5 py-1.5 text-[14px] font-semibold text-white">
                  Continue
                </button>
              </div>
            )}
            {view === 'home' && (
              <HomeView
                work={isWorkDay(me?.work) && me?.work ? `Work ${workHours(me.work)}` : undefined}
                stats={homeStats}
                highlights={highlights}
                loading={hlLoading}
                onRefresh={() => void runHighlights()}
                updating={hlUpdating}
                onAsk={() => setChatOpen(true)}
                habits={
                  <HabitsMini
                    sleepMins={sleepByDay[todayKey] ?? 0}
                    simbang={(() => { const d = dateOf(todayKey); if (d.getMonth() !== 11 || d.getDate() < 16 || d.getDate() > 24) return null; const nights = Array.from({ length: 9 }, (_, i) => keyOf(new Date(d.getFullYear(), 11, 16 + i))); return { done: nights.filter((k) => checks.isDone(k, SIMBANG_GABI)).length, tonight: checks.isDone(todayKey, SIMBANG_GABI) } })()}
                    workoutDone={checks.isDone(todayKey, 'workout')}
                    onLogSleep={() => setLogSleepOpen(true)}
                    onToggleSimbang={() => checks.toggle(todayKey, SIMBANG_GABI)}
                    onToggleWorkout={() => checks.toggle(todayKey, 'workout')}
                    onOpen={() => go('habits')}
                  />
                }
                workTasks={<WorkToday data={work} onToggle={(t) => workActions.saveTask({ ...t, done: !t.done, doneAt: t.done ? undefined : Date.now() })} onOpen={() => go('work')} />}
                nudges={nudges}
                signedIn={!!session}
                go={go}
                onSettings={() => setSettingsOpen(true)}
                recap={<WeeklyRecap checks={checks} todayKey={todayKey} steps={steps} stepGoal={profile?.stepGoal ?? 8000} workoutTarget={profile?.days ?? 3} sleep={sleep} journalSleep={journalSleep} />}
                checklist={<ChecklistCard items={[...(CHECK_ITEMS as unknown as CheckItem[]), ...FITNESS_ITEMS]} isDone={(item) => checks.isDone(todayKey, item)} streak={(item) => checks.streak(todayKey, item)} onToggle={(item) => checks.toggle(todayKey, item)} teeth />}
                skin={<Section title="Skincare"><SkinToday checks={checks} dateKey={todayKey} profile={skinProfile} onOpenSkin={() => setView('skin')} scan={skinScan} shelf={shelf} /></Section>}
              />
            )}
            {view === 'today' && (
              <TodayView
                entries={entries}
                photos={photos}
                todayKey={todayKey}
                selectedKey={selectedKey}
                onSelect={setSelectedKey}
                onOpenMeal={setMeal}
                onOpen={setDetail}
                onCamera={camera}
                onGallery={gallery}
                onQuick={() => { setAddMeal(mealOf(Date.now())); setSheetOpen(true) }}
                onOpenMonth={() => setMonthOpen(true)}
                onSettings={() => setSettingsOpen(true)}
                water={water}
                onWater={(delta) => changeWater(selectedKey, delta)}
                checks={checks}
                signedIn={!!session}
              />
            )}
            {view === 'journal' && (
              <JournalView entries={entries} photos={photos} todayKey={todayKey} onOpen={setDetail} notes={notes} steps={steps} sleep={sleepByDay} water={water} checks={checks} onSaveNote={saveNote} onAchievements={() => go('achievements')} level={journalLevel} tabs={journalTabs} receipts={receiptEntries} sleepSessions={sleep} onSetSleep={(s, e, replace) => { const ne = sessionEntry(s, e, false); if (replace) update(replace, { note: ne.note, portion: ne.portion, name: ne.name, dateKey: ne.dateKey, createdAt: ne.createdAt }); else void add(ne, null); toast.success('Sleep saved') }} />
            )}
            {view === 'habits' && <HabitsView tabs={journalTabs} checks={checks} todayKey={todayKey} steps={steps} profile={profile} onSurvey={() => setSurveyOpen(true)} onStepsSetup={() => setStepsHelpOpen(true)} sleep={sleep} onAddSleep={addSleep} onRemoveSleep={remove} onLogSleep={() => setLogSleepOpen(true)} journalSleep={journalSleep} syncedAt={stepsSyncedAt} />}
            {view === 'money' && <MoneyView data={money} actions={moneyActions} onAutomate={() => setAutomateOpen(true)} analysis={moneyAnalysis} analyzing={analyzing} onAnalyze={runAnalysis} signedIn={!!session} statements={statements} readingStatement={readingStatement} onReadStatement={onReadStatement} onImportStatement={onImportStatement} quick={moneyQuick} fx={fx} />}
            {view === 'work' && <WorkView data={work} photos={photos} actions={workActions} workLine={isWorkDay(me?.work) && me?.work ? `Work today ${workHours(me.work)}` : undefined} />}
            {view === 'skin' && <SkinView checks={checks} todayKey={todayKey} profile={skinProfile} onSurvey={() => setSkinSurveyOpen(true)} scan={skinScan} scanning={scanning} onScan={scanFace} signedIn={!!session} shelf={shelf} onSaveShelf={saveShelf} />}
            {view === 'achievements' && (
              <div className="space-y-4">
                <button onClick={() => go('journal')} className="flex items-center gap-0.5 px-3 pt-2 text-[17px] text-[#007aff]">
                  <ChevronLeft className="size-6" /> Journal
                </button>
                <h1 className="px-4 text-[34px] leading-tight font-bold tracking-[-0.02em]">Achievements</h1>
                <Section>
                  <AchievementsCard
                    ctx={achCtx}
                    onPayFine={(k, pesos, g) => {
                      moneyActions.saveGoal({ ...g, saved: Math.round((g.saved + pesos) * 100) / 100 }, g.id)
                      checks.toggle(k, fineItem(k))
                      toast.success(`₱${pesos} added to ${g.name}`, { description: 'Penalty paid. That one turned into savings.' })
                    }}
                    onAddGoal={() => go('money')}
                  />
                </Section>
              </div>
            )}
          </motion.main>
        </AnimatePresence>
      </div>

      {/* Phone tab bar, iOS style: a floating bar of tabs plus a separate camera button */}
      <motion.button
        whileTap={{ scale: 0.9 }}
        onClick={() => { haptic(); setQuickOpen(true) }}
        className="fixed right-4 bottom-[calc(max(10px,env(safe-area-inset-bottom))+76px)] z-40 grid size-[56px] place-items-center rounded-full bg-[#007aff] text-white shadow-[0_8px_24px_rgba(0,122,255,.38)] lg:hidden"
        aria-label="Quick add"
      >
        <Plus className="size-[28px]" strokeWidth={2.4} />
      </motion.button>
      <nav className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(10px,env(safe-area-inset-bottom))] lg:hidden" aria-label="Main menu">
        <div className="ios-tabbar flex w-full items-stretch p-1">
          {TABS.map((t) => {
            const active = view === t.id || (t.id === 'journal' && view === 'habits')
            return (
              <button key={t.id} data-fly-target={t.id === 'journal' ? '' : undefined} onClick={() => { haptic(5); go(t.id) }} aria-current={active ? 'page' : undefined} className={`relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full py-1.5 ${active ? 'text-[#007aff]' : 'text-[var(--label)]'}`}>
                {active && <motion.span layoutId="tab-pill" className="absolute inset-0 rounded-full bg-black/[.06]" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
                <t.icon className="relative size-[23px]" strokeWidth={active ? 2.3 : 1.9} />
                <span className="relative text-[10.5px] font-semibold">{t.label}</span>
              </button>
            )
          })}
        </div>
      </nav>

      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = '' }} />
      <input ref={galleryRef} type="file" accept="image/*" className="hidden" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = '' }} />

      <AddSheet
        open={sheetOpen}
        onOpenChange={(o) => {
          setSheetOpen(o)
          if (!o) {
            stashDraft()
            clearPhoto()
          }
        }}
        dayLabel={selLabel.toLowerCase() === 'today' ? 'today' : selLabel}
        meal={addMeal}
        photo={photo}
        ai={ai}
        onPickPhoto={(src) => (src === 'camera' ? camera() : gallery())}
        onKeep={keep}
        onOpenSettings={() => setSettingsOpen(true)}
      />
      <SettingsSheet
        open={settingsOpen}
        meCard={<MeCard me={me} weights={weights} onSave={saveMe} onLogWeight={logWeight} />}
        onOpenChange={setSettingsOpen}
        account={{
          available: cloudAvailable,
          email: session?.user.email ?? null,
          sync,
          onSignUp: signUp,
          onSignIn: async (email, password) => {
            await signIn(email, password)
            toast.success('Signed in', { description: 'Your saves will sync to this device.' })
          },
          onSignOut: async () => {
            await signOut()
            toast('Signed out', { description: 'Saves stay on this device.' })
          },
          onSyncNow: syncNow,
        }}
        reminders={{
          push: reminders.push,
          prefs: reminders.prefs,
          onEnable: async () => {
            await reminders.enable()
            toast.success('Notifications on', { description: 'Reminders will come to this device.' })
          },
          onDisable: reminders.disable,
          onChange: (p) => void reminders.savePrefs(p).catch(() => toast.error('Couldn’t save reminders. Check your connection.')),
        }}
      />
      <MealSheet
        meal={meal}
        items={mealItems}
        photos={photos}
        dayLabel={selLabel}
        onClose={() => setMeal(null)}
        onAdd={(m) => {
          setMeal(null)
          setAddMeal(m)
          setTimeout(() => setSheetOpen(true), 280)
        }}
        onOpen={(e) => {
          setMeal(null)
          setDetail(e)
        }}
      />
      <DetailSheet
        entry={detail}
        photoUrl={detail ? photos[detail.id] : undefined}
        onClose={() => setDetail(null)}
        onSave={(e, patch) => {
          update(e.id, patch)
          setDetail({ ...e, ...patch })
          toast.success('Saved changes', { description: patch.name ?? e.name })
        }}
        onDelete={(e) => {
          remove(e.id)
          setDetail(null)
          toast(`Removed ${e.name}`)
        }}
      />
      <input ref={receiptRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { void onReceiptFile(e.target.files?.[0]); e.target.value = '' }} />
      <input ref={receiptGalleryRef} type="file" accept="image/*" className="hidden" onChange={(e) => { void onReceiptFile(e.target.files?.[0]); e.target.value = '' }} />
      <ReceiptSheet open={!!receipt} url={receipt?.url ?? null} reading={receipt?.reading ?? null} loading={!!receipt?.loading} accounts={money.accounts} onSave={saveReceipt} onClose={() => setReceipt(null)} />
      <BottomSheet open={quickOpen} onOpenChange={setQuickOpen} snapPoints={['auto']} className="ios-sheet lg:max-w-[480px]" title="Quick add">
        <div className="grid grid-cols-3 gap-2.5 pb-10">
          {(
            [
              ['📸', 'Snap food', () => camera()],
              ['🧾', 'Snap receipt', () => receiptRef.current?.click()],
              ['🖼️', 'Receipt photo', () => receiptGalleryRef.current?.click()],
              ['🖼️', 'Food photo', () => gallery()],
              ['🍽', 'Quick food', () => { setAddMeal(mealOf(Date.now())); setSheetOpen(true) }],
              ['💸', 'Spending', () => { go('money'); setMoneyQuick({ kind: 'expense', n: Date.now() }) }],
              ['💰', 'Income', () => { go('money'); setMoneyQuick({ kind: 'income', n: Date.now() }) }],
              ['💧', 'Glass of water', () => { changeWater(todayKey, 1); toast.success('+1 glass', { description: `${(water[todayKey] ?? 0) + 1}/${WATER_GOAL} today` }) }],
              ['😴', 'Log sleep', () => setLogSleepOpen(true)],
              ['📝', 'Habits', () => go('journal')],
              ['🤳', 'Scan face', () => go('skin')],
            ] as [string, string, () => void][]
          ).map(([e, label, fn]) => (
            <motion.button
              key={label}
              whileTap={{ scale: 0.94 }}
              onClick={() => {
                haptic()
                setQuickOpen(false)
                setTimeout(fn, 150)
              }}
              className="flex flex-col items-center gap-1.5 rounded-[16px] bg-black/[.04] px-1 py-3.5"
            >
              <span className="text-[28px] leading-none"><Glyph e={e} /></span>
              <span className="text-[13px] font-semibold">{label}</span>
            </motion.button>
          ))}
        </div>
      </BottomSheet>
      <BottomSheet open={monthOpen} onOpenChange={setMonthOpen} snapPoints={['auto']} className="ios-sheet lg:max-w-[540px]" title="Pick a day" description="Each day wears its newest save.">
        <div className="pb-8">
          <MonthGrid
            entries={entries}
            photos={photos}
            todayKey={todayKey}
            selectedKey={selectedKey}
            onSelect={(k) => {
              setSelectedKey(k)
              setMonthOpen(false)
            }}
          />
        </div>
      </BottomSheet>
      <SurveySheet open={surveyOpen} onOpenChange={setSurveyOpen} profile={profile} onSave={saveProfile} />
      <LogSleepSheet open={logSleepOpen} onOpenChange={setLogSleepOpen} onSave={addSleep} />
      <MoneyAutomateSheet open={automateOpen} onOpenChange={setAutomateOpen} />
      <UnlockPopup a={popup[0] ?? null} onClose={() => setPopup((p) => p.slice(1))} />
      <SkinSurveySheet open={skinSurveyOpen} onOpenChange={setSkinSurveyOpen} profile={skinProfile} onSave={saveSkin} />
      <StepsSetupSheet open={stepsHelpOpen} onOpenChange={setStepsHelpOpen} />
      <ChatSheet open={chatOpen} onClose={() => setChatOpen(false)} context={chatContext} signedIn={!!session} />
      <Toaster position="top-center" />
    </div>
  )
}
