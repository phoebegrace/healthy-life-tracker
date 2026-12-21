/* Money: accounts, transactions, bills and budgets. Stored as entries so they sync like everything else. */
import { keyOf, type Entry } from './store'

export const MONEY_ACCOUNT = 'money-account'
export const MONEY_TX = 'money-tx'
export const MONEY_BILL = 'money-bill'
export const MONEY_BUDGET = 'money-budget'
export const MONEY_GOAL = 'money-goal'
export const isMoney = (e: Entry) => e.foodId === MONEY_ACCOUNT || e.foodId === MONEY_TX || e.foodId === MONEY_BILL || e.foodId === MONEY_BUDGET

export type AccountKind = 'cash' | 'bank' | 'ewallet' | 'credit' | 'loan'
/** Credit cards and loans hold what you owe, not money you have. */
export const isOwed = (k: AccountKind) => k === 'credit' || k === 'loan'
export type Account = { id: string; name: string; kind: AccountKind; color: string; opening: number; limit?: number; main?: boolean; monthly?: number; dueDay?: number; cashback?: number; cashbackStart?: number; cashbackSince?: number; cashbackDay?: number; interest?: number; term?: number; paidMonths?: number; since?: number; owner?: string; payer?: 'me' | 'owner'; endMonth?: string; startMonth?: string; ongoing?: boolean; billsUntil?: string; share?: SharePerson[]; balanceAt?: number; parts?: LoanPart[]; months?: Record<string, number> }

/** One loan inside a lending account (e.g. several SLoan loans, each with its own due date). `months` holds amounts you logged for specific months (YYYY-MM). */
export type LoanPart = { id: string; name: string; monthly: number; dueDay: number; startMonth?: string; term?: number; endMonth?: string; paidMonths?: number; since?: number; months?: Record<string, number> }
export const partBillId = (a: { id: string }, p: { id: string }) => `loanbill-${a.id}-${p.id}`
/** The amount due in a month: what you logged for it, else the usual amount. */
export const dueFor = (x: { months?: Record<string, number> }, month: string, fallback: number) => x.months?.[month] ?? fallback
export type TxKind = 'expense' | 'income' | 'transfer' | 'payment'
/** covered: paid by someone else (e.g. parents), so it never touches your balances or spending. */
export type Tx = { id: string; at: number; kind: TxKind; amount: number; account: string; to?: string; category: string; note: string; bill?: string; covered?: boolean; installments?: number; forWho?: string; memo?: string }
export type Bill = { id: string; name: string; amount: number; dueDay: number; account?: string; category: string; since?: number; kind?: 'bill' | 'income'; days?: number[]; loan?: string; weekday?: number; orNextDay?: boolean; parents?: boolean; card?: boolean; stmtLeft?: number; stmtDue?: number; share?: SharePerson[]; repeat?: 'monthly' | 'yearly' | 'once'; dueMonth?: number; dueYear?: number; currency?: 'USD' }

/** Today's USD→PHP rate, set by the app when it loads (see lib/fx). Income in USD counts in pesos at this rate. */
let USD_RATE = 0
/** Scanned card statements (by card id), so a card's bill is the statement amount, not purchases made after it. */
let cardStatements: Record<string, { total_due: number; due_date: string; statement_date: string }> = {}
export const setCardStatements = (m: typeof cardStatements) => {
  cardStatements = m
}
/** What's due on a card's current statement (minus what you've paid since), or null if there's no current statement. */
export function statementDue(a: Account, txs: Tx[], now = new Date()) {
  const s = cardStatements[a.id]
  if (!s || !s.due_date || !(s.total_due > 0)) return null
  const due = new Date(s.due_date + 'T23:59')
  if (due.getTime() < new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - 3 * 86400000) return null
  const after = s.statement_date ? new Date(s.statement_date + 'T23:59').getTime() : 0
  const paid = txs.filter((t) => t.kind === 'payment' && (t.to === a.id || t.bill === `cardbill-${a.id}`) && t.at > after).reduce((x, t) => x + t.amount, 0)
  return { left: Math.max(0, Math.round((s.total_due - paid) * 100) / 100), total: s.total_due, paid, due }
}

export const setUsdRate = (r: number) => {
  USD_RATE = r
}
export const billPhp = (b: Pick<Bill, 'amount' | 'currency'>) => (b.currency === 'USD' ? Math.round(b.amount * USD_RATE * 100) / 100 : b.amount)

export const KIND_LOOK: Record<AccountKind, { label: string; emoji: string }> = {
  cash: { label: 'Cash', emoji: '💵' },
  bank: { label: 'Bank', emoji: '🏦' },
  ewallet: { label: 'E-wallet', emoji: '📱' },
  credit: { label: 'Credit card', emoji: '💳' },
  loan: { label: 'Loan', emoji: '🏷️' },
}

/** Common Philippine banks and e-wallets to pick from when setting up. */
export const COMMON_ACCOUNTS: Omit<Account, 'id'>[] = [
  { name: 'Cash', kind: 'cash', color: '#8e8e93', opening: 0 },
  { name: 'GCash', kind: 'ewallet', color: '#007aff', opening: 0 },
  { name: 'Maya', kind: 'ewallet', color: '#34c759', opening: 0 },
  { name: 'MariBank', kind: 'bank', color: '#ff6a00', opening: 0, interest: 3.25 },
  { name: 'GoTyme', kind: 'bank', color: '#00b2a9', opening: 0 },
  { name: 'SeaBank', kind: 'bank', color: '#ff5722', opening: 0 },
  { name: 'BDO', kind: 'bank', color: '#0033a0', opening: 0 },
  { name: 'BPI', kind: 'bank', color: '#b11116', opening: 0 },
  { name: 'Metrobank', kind: 'bank', color: '#1e3a8a', opening: 0 },
  { name: 'UnionBank', kind: 'bank', color: '#ff7f00', opening: 0 },
  { name: 'Security Bank', kind: 'bank', color: '#00a3e0', opening: 0 },
  { name: 'Landbank', kind: 'bank', color: '#007a33', opening: 0 },
  { name: 'PNB', kind: 'bank', color: '#1f3f8f', opening: 0 },
  { name: 'CIMB', kind: 'bank', color: '#ec1c24', opening: 0 },
  { name: 'Tonik', kind: 'bank', color: '#7b2ff7', opening: 0 },
  { name: 'ShopeePay', kind: 'ewallet', color: '#ee4d2d', opening: 0 },
  { name: 'Wise', kind: 'bank', color: '#9fe870', opening: 0 },
]

/** Kept for reference: the first set of accounts this app was built with. */
export const MY_ACCOUNTS: Omit<Account, 'id'>[] = [
  { name: 'MariBank', kind: 'bank', color: '#ff6a00', opening: 0, main: true, interest: 3.25 },
  { name: 'GCash', kind: 'ewallet', color: '#007aff', opening: 0 },
  { name: 'GoTyme', kind: 'bank', color: '#00b2a9', opening: 0 },
  { name: 'PNB', kind: 'bank', color: '#1f3f8f', opening: 0 },
  { name: 'Maya', kind: 'ewallet', color: '#34c759', opening: 0 },
  { name: 'ShopeePay', kind: 'ewallet', color: '#ee4d2d', opening: 0 },
  { name: 'Wise', kind: 'bank', color: '#9fe870', opening: 0 },
  { name: 'MariBank Credit', kind: 'credit', color: '#ff6a00', opening: 0, cashback: 2, cashbackDay: 15 },
]

/** The account to use when none is named: the main one, else the first non-credit one. */
export const mainAccount = (accounts: Account[]) => accounts.find((a) => a.main) ?? accounts.find((a) => !isOwed(a.kind))

/** Common bills and subscriptions to pick from. dueDay 0 = any time in the month. */
export const COMMON_BILLS: Omit<Bill, 'id'>[] = [
  { name: 'Electricity', amount: 0, dueDay: 0, category: 'bills' },
  { name: 'Water', amount: 0, dueDay: 0, category: 'bills' },
  { name: 'Internet', amount: 0, dueDay: 0, category: 'bills' },
  { name: 'Phone plan / load', amount: 0, dueDay: 0, category: 'bills' },
  { name: 'Rent', amount: 0, dueDay: 0, category: 'bills' },
  { name: 'Groceries', amount: 0, dueDay: 0, category: 'groceries' },
  { name: 'Netflix', amount: 0, dueDay: 0, category: 'subscriptions' },
  { name: 'Spotify', amount: 0, dueDay: 0, category: 'subscriptions' },
  { name: 'YouTube Premium', amount: 0, dueDay: 0, category: 'subscriptions' },
  { name: 'iCloud', amount: 0, dueDay: 0, category: 'subscriptions' },
  { name: 'Google One', amount: 0, dueDay: 0, category: 'subscriptions' },
  { name: 'Disney+', amount: 0, dueDay: 0, category: 'subscriptions' },
  { name: 'Gym', amount: 0, dueDay: 0, category: 'health' },
]

/** Kept for reference: the first set of bills this app was built with. */
export const MY_BILLS: Omit<Bill, 'id'>[] = [
  { name: 'ANTECO', amount: 0, dueDay: 0, category: 'bills', parents: true },
  { name: 'PLDT + Netflix', amount: 0, dueDay: 0, category: 'bills' },
  { name: 'Grocery', amount: 0, dueDay: 0, category: 'groceries' },
  { name: 'Spotify', amount: 0, dueDay: 0, category: 'subscriptions' },
  { name: 'YouTube Premium', amount: 0, dueDay: 0, category: 'subscriptions' },
  { name: 'Lysn Bubble (aespa)', amount: 0, dueDay: 0, category: 'subscriptions' },
  { name: 'iCloud', amount: 0, dueDay: 0, category: 'subscriptions' },
]

export const ACCOUNT_COLORS = ['#007aff', '#34c759', '#ff9500', '#af52de', '#ff2d55', '#5ac8fa', '#ffcc00', '#8e8e93']

export const CATEGORIES: { id: string; label: string; emoji: string; income?: boolean }[] = [
  { id: 'food', label: 'Food', emoji: '🍜' },
  { id: 'groceries', label: 'Groceries', emoji: '🛒' },
  { id: 'transport', label: 'Transport', emoji: '🚕' },
  { id: 'bills', label: 'Bills', emoji: '🧾' },
  { id: 'family', label: 'Family', emoji: '👨‍👩‍👧' },
  { id: 'shopping', label: 'Shopping', emoji: '🛍️' },
  { id: 'beauty', label: 'Beauty & skincare', emoji: '🧴' },
  { id: 'health', label: 'Health', emoji: '💊' },
  { id: 'fun', label: 'Fun & K-pop', emoji: '🎤' },
  { id: 'subscriptions', label: 'Subscriptions', emoji: '🔁' },
  { id: 'loans', label: 'Loan payments', emoji: '🏷️' },
  { id: 'other', label: 'Other', emoji: '📦' },
  { id: 'salary', label: 'Salary', emoji: '💼', income: true },
  { id: 'freelance', label: 'Freelance', emoji: '🧑‍💻', income: true },
  { id: 'gift', label: 'Gift', emoji: '🎁', income: true },
  { id: 'shares', label: 'Subscription shares', emoji: '🤝', income: true },
  { id: 'cashback', label: 'Cashback', emoji: '💸', income: true },
  { id: 'interest', label: 'Interest', emoji: '🌱', income: true },
  { id: 'other-income', label: 'Other income', emoji: '➕', income: true },
]
export const catOf = (id: string) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES.find((c) => c.id === 'other')!

export const peso = (n: number, sign = false) => {
  const s = Math.abs(n).toLocaleString('en-PH', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })
  return `${n < 0 ? '−' : sign && n > 0 ? '+' : ''}₱${s}`
}

const parse = <T,>(e: Entry): T | null => {
  try {
    return JSON.parse(e.note) as T
  } catch {
    return null
  }
}

const MY_ORDER = (n: string) => {
  const i = ['maribank', 'gcash', 'gotyme', 'pnb', 'maya', 'shopeepay', 'wise', 'maribank credit'].indexOf(n.toLowerCase())
  return i < 0 ? 99 : i
}

export type Goal = { id: string; name: string; emoji: string; target: number; saved: number; by?: string; account?: string }
export type MoneyData = { accounts: Account[]; txs: Tx[]; bills: Bill[]; budgets: Record<string, number>; goals: Goal[] }

export function moneyOf(entries: Entry[]): MoneyData {
  const accounts: Account[] = []
  const txs: Tx[] = []
  const bills: Bill[] = []
  const goals: Goal[] = []
  let budgets: Record<string, number> = {}
  let budgetAt = -1
  for (const e of entries) {
    if (e.foodId === MONEY_ACCOUNT) {
      const a = parse<Account>(e)
      // MariBank savings earns 3.25% p.a. unless she set her own rate.
      // balanceAt: when the balance was typed. Older accounts use the last time they were saved.
      if (a) accounts.push({ ...a, id: e.id, since: e.createdAt, balanceAt: a.balanceAt ?? e.updatedAt ?? e.createdAt, interest: a.interest ?? (a.kind === 'bank' && a.name.toLowerCase() === 'maribank' ? 3.25 : undefined) })
    } else if (e.foodId === MONEY_TX) {
      const t = parse<Tx>(e)
      if (t) txs.push({ ...t, id: e.id })
    } else if (e.foodId === MONEY_BILL) {
      const b = parse<Bill>(e)
      if (b) bills.push({ ...b, id: e.id, since: e.createdAt })
    } else if (e.foodId === MONEY_GOAL) {
      const g = parse<Goal>(e)
      if (g) goals.push({ ...g, id: e.id })
    } else if (e.foodId === MONEY_BUDGET && (e.updatedAt ?? e.createdAt) > budgetAt) {
      budgets = parse<Record<string, number>>(e) ?? {}
      budgetAt = e.updatedAt ?? e.createdAt
    }
  }
  accounts.sort((a, b) => Number(!!b.main) - Number(!!a.main) || MY_ORDER(a.name) - MY_ORDER(b.name) || a.name.localeCompare(b.name))
  txs.sort((a, b) => b.at - a.at)
  bills.sort((a, b) => (a.dueDay || 99) - (b.dueDay || 99))
  return { accounts, txs, bills, budgets, goals }
}

/** Balance for normal accounts; for a credit card, the amount owed (positive = you owe). */
/** Ongoing loans: each month from `from` to the last month set, with its bill. A month you didn't type uses the month before's bill. */
export function ongoingSchedule(a: { months?: Record<string, number>; billsUntil?: string }, from: string): [string, number][] {
  const m = a.months ?? {}
  const keys = Object.keys(m).sort()
  const lastLogged = keys[keys.length - 1]
  const end = a.billsUntil ?? lastLogged ?? from
  const before = keys.filter((k) => k < from)
  let carry = before.length ? m[before[before.length - 1]] : 0
  const out: [string, number][] = []
  for (let k = from, i = 0; k <= end && i < 60; i++) {
    if (m[k] != null) carry = m[k]
    out.push([k, carry])
    const [y, mo] = k.split('-').map(Number)
    k = monthKey(new Date(y, mo, 1))
  }
  return out
}

/** Loans that follow a schedule (months to pay, an end month, separate loans or monthly amounts): what's left is the sum of the payments still to make. */
export function scheduleLeft(a: Account, txs: Tx[], now = new Date()): number | null {
  if (a.kind !== 'loan') return null
  // Purchases made on the loan (like SPayLater checkouts) keep the running balance instead.
  if (txs.some((t) => t.account === a.id && t.kind === 'expense')) return null
  const cm = monthKey(now)
  const shift = (k: string, n: number) => { const [y, m] = k.split('-').map(Number); return monthKey(new Date(y, m - 1 + n, 1)) }
  const one = (x: { monthly?: number; months?: Record<string, number>; endMonth?: string; term?: number; paidMonths?: number; startMonth?: string }, paidNow: boolean, paidCount: number) => {
    // With a start month, what's left starts after the months already paid (earlier missed months count too).
    const from = x.startMonth ? shift(x.startMonth, (x.paidMonths ?? 0) + paidCount) : paidNow ? shift(cm, 1) : cm
    let end = x.endMonth
    if (!end && x.term) end = shift(cm, Math.max(0, x.term - (x.paidMonths ?? 0) - paidCount) - (paidNow ? 0 : 1))
    const logged = Object.keys(x.months ?? {}).filter((k) => k >= from).sort()
    if (!end) end = logged.length ? logged[logged.length - 1] : paidNow ? '' : cm
    let sum = 0
    if (end) for (let k = from; k <= end; k = shift(k, 1)) sum += x.months?.[k] ?? x.monthly ?? 0
    return sum
  }
  // Old loans saved with only an amount left keep using it.
  if (a.ongoing && !a.parts?.length) {
    // Ongoing (like SPayLater): the bills from the next unpaid month to the last month you set.
    const mine = txs.filter((t) => t.to === a.id && t.kind === 'payment')
    const from = mine.some((t) => monthKey(t.at) === cm) ? shift(cm, 1) : cm
    return Math.round(ongoingSchedule(a, from).reduce((s, [, v]) => s + v, 0) * 100) / 100
  }
  const scheduled = !!(a.parts?.length || a.endMonth || a.term || Object.keys(a.months ?? {}).length || !(a.opening > 0))
  if (!scheduled) return null
  if (a.parts?.length) {
    return Math.round(a.parts.reduce((s, p) => {
      const mine = txs.filter((t) => t.bill === partBillId(a, p) && t.kind === 'payment')
      return s + one(p, mine.some((t) => monthKey(t.at) === cm), new Set(mine.map((t) => monthKey(t.at))).size)
    }, 0) * 100) / 100
  }
  const mine = txs.filter((t) => t.to === a.id && t.kind === 'payment')
  const paidNow = mine.some((t) => monthKey(t.at) === cm)
  return Math.round(one(a, paidNow, new Set(mine.map((t) => monthKey(t.at))).size) * 100) / 100
}

/** The first month that still needs paying: after the months already paid when there's a start month, otherwise this month (or next, once paid). */
export function firstUnpaidMonth(a: Account, txs: Tx[], part?: LoanPart, now = new Date()) {
  const cm = monthKey(now)
  const x = part ?? (a.ongoing ? { ...a, startMonth: undefined } : a)
  const keys = new Set(txs.filter((t) => t.kind === 'payment' && (part ? t.bill === partBillId(a, part) : t.to === a.id)).map((t) => monthKey(t.at)))
  if (x.startMonth) {
    const [y, m] = x.startMonth.split('-').map(Number)
    return monthKey(new Date(y, m - 1 + (x.paidMonths ?? 0) + keys.size, 1))
  }
  return keys.has(cm) ? monthKey(new Date(now.getFullYear(), now.getMonth() + 1, 1)) : cm
}

export function balanceOf(a: Account, txs: Tx[]): number {
  const s = scheduleLeft(a, txs)
  if (s != null) return s
  let b = a.opening
  const credit = isOwed(a.kind)
  // The balance you typed already includes anything dated before you typed it (like past payments read from a statement).
  let base = a.kind === 'loan' ? 0 : a.balanceAt ?? 0
  // A card with a scanned statement starts from the statement: its total, plus what you buy and pay after the statement date.
  const st = a.kind === 'credit' ? cardStatements[a.id] : undefined
  if (st && st.statement_date && st.total_due >= 0) {
    b = st.total_due
    base = new Date(st.statement_date + 'T23:59:59').getTime() + 1
  }
  for (const t of txs) {
    if (t.at < base) continue
    if (t.covered) {
      // Paid by someone else: only the loan or card it went to changes.
      if (t.to === a.id && t.kind === 'payment') b += credit ? -t.amount : t.amount
      continue
    }
    if (t.account === a.id) {
      if (t.kind === 'expense') b += credit ? t.amount : -t.amount
      else if (t.kind === 'income') b += credit ? -t.amount : t.amount
      else b -= t.amount // transfer or payment out of this account
    }
    if (t.to === a.id && (t.kind === 'transfer' || t.kind === 'payment')) b += credit ? -t.amount : t.amount
  }
  return Math.round(b * 100) / 100
}

export function totals(d: MoneyData) {
  let have = 0
  let owe = 0
  for (const a of d.accounts) {
    const b = balanceOf(a, d.txs)
    if (isOwed(a.kind)) {
      if (!a.owner) owe += b // someone else's loan isn't your debt
    }
    else have += b
  }
  return { have, owe, net: have - owe }
}

export const monthKey = (t: number | Date) => keyOf(new Date(t)).slice(0, 7)

export function monthSummary(txs: Tx[], month: string, accounts: Account[] = []) {
  const forOthers = new Set(accounts.filter((a) => a.owner).map((a) => a.id))
  const inMonth = txs.filter((t) => monthKey(t.at) === month)
  const byCat: Record<string, number> = {}
  let spent = 0
  let earned = 0
  let others = 0
  for (const t of inMonth) {
    if (t.covered) continue
    // Not yours (bought for someone else): money still left your account, but it isn't your spending.
    if (t.kind === 'expense' && t.forWho) {
      others += t.amount
      continue
    }
    // Paying someone else's loan is money you spend on family.
    if (t.kind === 'payment' && t.to && forOthers.has(t.to)) {
      spent += t.amount
      byCat.family = (byCat.family ?? 0) + t.amount
      continue
    }
    if (t.kind === 'expense') {
      spent += t.amount
      byCat[t.category] = (byCat[t.category] ?? 0) + t.amount
    } else if (t.kind === 'income') earned += t.amount
  }
  return { spent, earned, byCat, count: inMonth.length, others }
}

/** This month's bills with whether they've been paid. */
export function billStatus(bills: Bill[], txs: Tx[], now = new Date(), accounts: Account[] = []) {
  const month = monthKey(now)
  // Loans with a monthly payment show up as bills too.
  const loanBills: Bill[] = accounts
    .filter((a) => a.kind === 'loan' && !a.parts?.length && (a.monthly || a.months?.[month] || installmentPlan(a, txs, now).thisMonth) && a.dueDay && (balanceOf(a, txs) > 0 || !!a.months?.[month]))
    .map((a) => ({ id: `loanbill-${a.id}`, name: a.name, amount: dueFor(a, month, installmentPlan(a, txs, now).thisMonth || a.monthly || 0), dueDay: a.dueDay!, category: 'loans', loan: a.id, since: a.since }))
  // Accounts holding several loans: one due per loan, each on its own day.
  for (const a of accounts.filter((x) => x.kind === 'loan' && x.parts?.length)) {
    for (const p of a.parts!) {
      const pp = partProgress(a, p, txs, now)
      if (!pp.active) continue
      loanBills.push({ id: partBillId(a, p), name: `${a.name} · ${p.name}`, amount: dueFor(p, month, p.monthly), dueDay: p.dueDay, category: 'loans', loan: a.id, since: p.since ?? a.since })
    }
  }
  // Credit cards with a due day: the amount to pay is what you owe now.
  for (const a of accounts.filter((x) => x.kind === 'credit' && x.dueDay)) {
    const owed = balanceOf(a, txs)
    const paidThisMonth = txs.some((t) => t.bill === `cardbill-${a.id}` && monthKey(t.at) === month)
    // With installment purchases, only this month's share is due, not the whole balance.
    const plan = installmentPlan(a, txs, now)
    const stmt = statementDue(a, txs, now)
    // With a current statement, only its amount is due; newer purchases go on the next bill.
    const toPay = stmt ? stmt.left : plan.items.some((i) => i.n > 1) ? Math.min(owed, plan.thisMonth) : owed
    if (stmt) {
      loanBills.push({ id: `cardbill-${a.id}`, name: `${a.name} · to pay`, amount: stmt.total, dueDay: stmt.due.getDate(), category: 'bills', loan: a.id, card: true, stmtLeft: toPay, stmtDue: stmt.due.getTime() } as Bill)
      continue
    }
    if (owed > 0 || paidThisMonth) loanBills.push({ id: `cardbill-${a.id}`, name: `${a.name} · to pay`, amount: Math.max(0, toPay), dueDay: a.dueDay!, category: 'bills', loan: a.id, card: true })
  }
  // Yearly bills only show in their month; one-time bills only in their month and year.
  const showsNow = (b: Bill) => (b.repeat === 'yearly' ? b.dueMonth === now.getMonth() : b.repeat === 'once' ? b.dueMonth === now.getMonth() && b.dueYear === now.getFullYear() : true)
  return [...bills.filter((b) => b.kind !== 'income' && showsNow(b)), ...loanBills].sort((a, b) => (a.dueDay || 99) - (b.dueDay || 99)).map((b) => {
    if (b.card) {
      // A card bill is what you owe, due on the next due date (e.g. Jan 4), and paid once you pay after the last due date.
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
      const at = (y: number, m: number) => new Date(y, m, Math.min(b.dueDay, new Date(y, m + 1, 0).getDate()))
      let next = at(now.getFullYear(), now.getMonth())
      if (next < today) next = at(now.getFullYear(), now.getMonth() + 1)
      if (b.stmtDue) next = new Date(new Date(b.stmtDue).setHours(0, 0, 0, 0))
      const prev = at(next.getFullYear(), next.getMonth() - 1)
      const paidCard = b.stmtDue ? (b.stmtLeft ?? 0) <= 0 : txs.some((t) => (t.bill === b.id || (t.to === b.loan && t.kind === 'payment')) && t.at > prev.getTime() + 86400000)
      const daysLeft = Math.round((next.getTime() - today.getTime()) / 86400000)
      // A statement bill shows what's still left to pay on it.
      const bill = b.stmtDue ? { ...b, amount: paidCard ? b.amount : b.stmtLeft ?? b.amount } : b
      return { bill, paid: paidCard, daysLeft, overdue: !paidCard && daysLeft < 0, soon: !paidCard && daysLeft >= 0 && daysLeft <= 3, nextMonth: false, dueAt: next.getTime() }
    }
    const paid = txs.some((t) => t.bill === b.id && monthKey(t.at) === month)
    const anytime = !b.dueDay
    const daysLeft = anytime ? 99 : b.dueDay - now.getDate()
    // A bill added after this month's due date starts next month.
    const addedLate = !anytime && !!b.since && monthKey(b.since) === month && new Date(b.since).getDate() > b.dueDay
    // Bills your parents pay are tracked but never count against you.
    const late = !paid && daysLeft < 0 && !addedLate && !b.parents
    return { bill: b, paid: paid || (addedLate && daysLeft < 0), daysLeft, overdue: late, soon: !paid && daysLeft >= 0 && daysLeft <= 3, nextMonth: addedLate && daysLeft < 0 && !paid, dueAt: undefined as number | undefined }
  })
}

export const newId = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

export function txEntry(t: Omit<Tx, 'id'>, id = newId('tx')): Entry {
  return { id, dateKey: keyOf(new Date(t.at)), createdAt: t.at, name: catOf(t.category).label, note: JSON.stringify(t), foodId: MONEY_TX, portion: t.amount, kcal: 0, hasPhoto: false }
}
export function accountEntry(a: Omit<Account, 'id'>, id = newId('acct')): Entry {
  return { id, dateKey: '0000-01-01', createdAt: Date.now(), name: a.name, note: JSON.stringify(a), foodId: MONEY_ACCOUNT, portion: 0, kcal: 0, hasPhoto: false }
}
export function billEntry(b: Omit<Bill, 'id'>, id = newId('bill')): Entry {
  return { id, dateKey: '0000-01-01', createdAt: Date.now(), name: b.name, note: JSON.stringify(b), foodId: MONEY_BILL, portion: b.amount, kcal: 0, hasPhoto: false }
}

/** Finds an account by a loose name from a Shortcut (e.g. "gcash", "bdo"). */
export const findAccount = (accounts: Account[], name?: string | null) => {
  if (!name) return undefined
  const n = name.toLowerCase().replace(/\s+/g, '')
  return accounts.find((a) => a.name.toLowerCase().replace(/\s+/g, '') === n) ?? accounts.find((a) => a.name.toLowerCase().replace(/\s+/g, '').includes(n))
}

/** Guesses a category from a merchant or note. */
export function guessCategory(note: string): string {
  const s = note.toLowerCase()
  const rules: [RegExp, string][] = [
    [/jollibee|mcdo|mcdonald|kfc|chowking|mang inasal|grabfood|foodpanda|cafe|coffee|starbucks|resto|restaurant|milk ?tea/, 'food'],
    [/sm |savemore|puregold|robinsons super|7-?eleven|ministop|grocery|market/, 'groceries'],
    [/grab|angkas|joyride|jeep|lrt|mrt|taxi|gas|petron|shell|caltex|toll|autosweep|easytrip/, 'transport'],
    [/meralco|maynilad|manila water|pldt|globe|smart|converge|dito|load|electric|water bill|internet/, 'bills'],
    [/shopee|lazada|zalora|uniqlo|h&m|shein|tiktok shop/, 'shopping'],
    [/watsons|belo|ordinary|skincare|salon|lash/, 'beauty'],
    [/mercury|drug|pharmacy|clinic|hospital|doctor/, 'health'],
    [/netflix|spotify|youtube|apple\.com|icloud|weverse|disney|claude|chatgpt/, 'subscriptions'],
    [/concert|ticket|album|photocard|merch|weverse shop/, 'fun'],
  ]
  for (const [re, cat] of rules) if (re.test(s)) return cat
  return 'other'
}

/* ───────── income schedule ───────── */

/** Expected paydays this month and whether each was received. */
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** Weekly paydays that fall in this month. */
const weeklyDates = (b: Bill, now: Date) => {
  const out: number[] = []
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  for (let d = 1; d <= last; d++) if (new Date(now.getFullYear(), now.getMonth(), d).getDay() === b.weekday) out.push(d)
  return out
}

export function incomeStatus(bills: Bill[], txs: Tx[], now = new Date()) {
  const month = monthKey(now)
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  return bills
    .filter((b) => b.kind === 'income')
    .flatMap((b) =>
      b.weekday != null
        ? weeklyDates(b, now).map((day) => {
            const key = `${b.id}@${day}`
            // Counts as received if it landed that day or up to 2 days later (e.g. Wednesday instead of Tuesday).
            const start = new Date(now.getFullYear(), now.getMonth(), day).getTime()
            const received = txs.some((t) => t.bill === key && monthKey(t.at) === month) || txs.some((t) => t.kind === 'income' && t.bill?.startsWith(`${b.id}@`) && t.at >= start && t.at < start + 3 * 86_400_000)
            return { bill: b, day, key, received, daysLeft: day - now.getDate() }
          })
            // Paydays from before this income was added aren't listed (log those with the Income button).
            .filter((p) => p.received || !b.since || new Date(now.getFullYear(), now.getMonth(), p.day + 2).getTime() >= b.since)
        : (b.days?.length ? b.days : [b.dueDay]).map((d) => {
        const day = Math.min(d, last)
        const key = `${b.id}@${d}`
        return { bill: b, day, key, received: txs.some((t) => t.bill === key && monthKey(t.at) === month), daysLeft: day - now.getDate() }
      }),
    )
    .sort((a, b) => a.day - b.day)
}
/** Average monthly income from the schedule (weekly pay counts as 52 weeks ÷ 12 months). */
export const expectedMonthlyIncome = (bills: Bill[]) => bills.filter((b) => b.kind === 'income').reduce((s, b) => s + (b.weekday != null ? (billPhp(b) * 52) / 12 : billPhp(b) * (b.days?.length || 1)), 0)

/* ───────── tips ───────── */

export type Reco = { emoji: string; title: string; body: string; tone: 'warn' | 'good' | 'tip' }

/** Plain budgeting tips worked out from the numbers. General guidance, not financial advice. */
export function recos(d: MoneyData, now = new Date()): Reco[] {
  const out: Reco[] = []
  const t = totals(d)
  const month = monthKey(now)
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 15)
  const cur = monthSummary(d.txs, month, d.accounts)
  const last = monthSummary(d.txs, monthKey(prev), d.accounts)
  const day = now.getDate()
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const firstTx = d.txs.length ? d.txs[d.txs.length - 1].at : now.getTime()
  const daysTracked = Math.max(1, Math.round((now.getTime() - firstTx) / 86_400_000) + 1)
  // Only estimate a month once there's a real month (or 2+ weeks) of data, so one big buy doesn't skew it.
  const monthly = last.spent > 0 && daysTracked >= 28 ? last.spent : daysTracked >= 14 && cur.spent > 0 ? (cur.spent / Math.min(day, daysTracked)) * 30 : 0

  if (!d.accounts.length) return [{ emoji: '👋', title: 'Start with your accounts', body: 'Add where your money is (cash, bank, GCash, cards) so tips can be based on your real numbers.', tone: 'tip' }]

  // Savings interest: idle money in accounts that earn nothing
  const earner = d.accounts.find((a) => a.interest && !isOwed(a.kind))
  if (earner) {
    const idle = d.accounts.filter((a) => !a.interest && !isOwed(a.kind) && a.kind !== 'cash').map((a) => ({ a, b: balanceOf(a, d.txs) })).filter((x) => x.b >= 2000)
    const eb = balanceOf(earner, d.txs)
    const i = interestOf(earner, eb)
    if (idle.length) {
      const total = idle.reduce((s, x) => s + x.b, 0)
      out.push({ emoji: '🌱', title: `${peso(total)} isn't earning interest`, body: `${idle.map((x) => x.a.name).join(', ')} ${idle.length > 1 ? 'have' : 'has'} money sitting idle. Keeping savings you don't need this week in ${earner.name} (${earner.interest}% a year, paid daily) would earn about ${peso(Math.round(((total * (earner.interest ?? 0)) / 100) * 0.8 / 12))} a month after tax.`, tone: 'tip' })
    } else if (i && i.month >= 1) out.push({ emoji: '🌱', title: `${earner.name} earns you about ${peso(Math.round(i.month))} a month`, body: `That's ${earner.interest}% a year on your balance, credited daily, after the 20% tax. The more you keep there, the more it grows.`, tone: 'good' })
  }

  // Cashback
  const cbCards = d.accounts.filter((a) => a.kind === 'credit' && a.cashback)
  if (cbCards.length) {
    const cb = cashbackOf(d, now)
    const c = cbCards[0]
    out.push({ emoji: '💸', title: cb.thisMonth ? `About ${peso(cb.thisMonth)} cashback this month` : `${c.name} gives ${c.cashback}% back`, body: `Charge planned spending you'd pay anyway (groceries, bills, subscriptions) to ${c.name}, then pay the full balance before the due date. Cashback is only worth it if you never pay interest.`, tone: 'tip' })
  }

  // Pay-later credit lines
  for (const a of d.accounts.filter((x) => x.kind === 'loan' && x.limit && !x.owner)) {
    const owed = balanceOf(a, d.txs)
    if (a.limit && owed / a.limit > 0.5) out.push({ emoji: '🛒', title: `${a.name} is ${Math.round((owed / a.limit) * 100)}% used`, body: `You owe ${peso(owed)} of ${peso(a.limit)}. Pay-later fees add up quickly, so pause new pay-later buys until this is lower.`, tone: 'warn' })
  }

  // Credit cards
  for (const a of d.accounts.filter((x) => x.kind === 'credit')) {
    const owed = balanceOf(a, d.txs)
    if (owed <= 0) continue
    const util = a.limit ? owed / a.limit : 0
    if (a.limit && util > 0.3)
      out.push({ emoji: '💳', title: `${a.name} is ${Math.round(util * 100)}% used`, body: `Try to keep cards under 30% of the limit (${peso(a.limit * 0.3)} here). It keeps interest small and looks better on your credit record.`, tone: 'warn' })
    else out.push({ emoji: '💳', title: `Pay ${a.name} in full`, body: `You owe ${peso(owed)}. Paying the full statement balance (not just the minimum) by the due date avoids interest, which is charged monthly and adds up fast.`, tone: 'tip' })
  }

  // Loans vs income
  const cmk = monthKey(new Date())
  const loanMonthly = d.accounts
    .filter((a) => a.kind === 'loan' && balanceOf(a, d.txs) > 0 && (!a.owner || a.payer !== 'owner'))
    .reduce((s, a) => s + (a.parts?.length ? a.parts.filter((p) => !p.endMonth || p.endMonth >= cmk).reduce((x, p) => x + dueFor(p, cmk, p.monthly), 0) : dueFor(a, cmk, a.monthly ?? 0)), 0)
  const income = expectedMonthlyIncome(d.bills) || cur.earned
  if (loanMonthly > 0 && income > 0) {
    const r = (loanMonthly + d.accounts.filter((a) => a.kind === 'credit').reduce((s, a) => s + Math.max(0, balanceOf(a, d.txs)) * 0.05, 0)) / income
    if (r > 0.3) out.push({ emoji: '🏷️', title: `Debt payments take ${Math.round(r * 100)}% of your income`, body: 'Above about 30% gets tight. Avoid new loans for now, and when one is paid off, put that same amount into savings instead.', tone: 'warn' })
    else out.push({ emoji: '🏷️', title: `Loans are ${Math.round((loanMonthly / income) * 100)}% of your income`, body: 'That’s manageable. If you ever have extra, paying the highest-interest loan first saves the most.', tone: 'good' })
  }

  // Bills soon and whether there's money for them
  const due = billStatus(d.bills, d.txs, now, d.accounts).filter((b) => (b.soon || b.overdue) && !b.bill.parents && b.bill.amount > 0)
  if (due.length) {
    const amt = due.reduce((s, b) => s + b.bill.amount, 0)
    out.push({ emoji: '🧾', title: due.some((b) => b.overdue) ? 'Overdue bill' : 'Bills due soon', body: `${due.map((b) => b.bill.name).join(', ')}: ${peso(amt)} total.${t.have < amt ? ' Your balance is lower than this, so plan for it now.' : ' Pay early so late fees never happen.'}`, tone: 'warn' })
  }

  // Budgets
  for (const [c, cap] of Object.entries(d.budgets)) {
    const spent = cur.byCat[c] ?? 0
    if (spent > cap) out.push({ emoji: '🚨', title: `Over your ${catOf(c).label} budget`, body: `${peso(spent)} of ${peso(cap)}. Pause this category for the rest of the month if you can, or move the extra from another budget.`, tone: 'warn' })
    else if (spent > cap * 0.8 && day < daysInMonth - 3) out.push({ emoji: '⚠️', title: `${catOf(c).label} budget almost used`, body: `${peso(cap - spent)} left for ${daysInMonth - day} more days, about ${peso((cap - spent) / (daysInMonth - day))} a day.`, tone: 'warn' })
  }

  // Spending pace vs last month
  if (cur.spent > 0 && last.spent > 0 && day >= 7) {
    const pace = (cur.spent / day) * daysInMonth
    if (pace > last.spent * 1.15) out.push({ emoji: '📈', title: 'Spending faster than last month', body: `At this pace you'll spend about ${peso(Math.round(pace))} this month, vs ${peso(last.spent)} last month.`, tone: 'warn' })
    else if (pace < last.spent * 0.9) out.push({ emoji: '🎉', title: 'Spending less than last month', body: `On track for about ${peso(Math.round(pace))}, down from ${peso(last.spent)}. Move the difference to savings so it doesn't disappear.`, tone: 'good' })
  }

  // Biggest category
  const top = Object.entries(cur.byCat).sort((a, b) => b[1] - a[1])[0]
  const expenseCount = d.txs.filter((x) => x.kind === 'expense' && monthKey(x.at) === month).length
  if (top && cur.spent >= 1000 && expenseCount >= 6 && top[1] / cur.spent > 0.4) {
    const ideas: Record<string, string> = {
      food: 'Bringing baon or cooking 2 days a week usually cuts this a lot.',
      shopping: 'Try a 48-hour rule: wait two days before buying anything that isn’t a need.',
      transport: 'Grouping errands into one trip, or commuting on some days, can help.',
      fun: 'Set a fixed monthly amount for K-pop and fun, and stop when it’s used.',
      beauty: 'Finish products before buying new ones. Your shelf already covers your routine.',
    }
    out.push({ emoji: catOf(top[0]).emoji, title: `${catOf(top[0]).label} is ${Math.round((top[1] / cur.spent) * 100)}% of your spending`, body: ideas[top[0]] ?? 'Look at the last few entries here to see what you could skip or swap.', tone: 'tip' })
  }

  // Subscriptions
  const subs = d.txs.filter((x) => x.kind === 'expense' && x.category === 'subscriptions' && now.getTime() - x.at < 35 * 86_400_000)
  const subBills = d.bills.filter((b) => b.category === 'subscriptions')
  const subTotal = Math.max(subs.reduce((s, x) => s + x.amount, 0), subBills.reduce((s, b) => s + b.amount, 0))
  if (subTotal >= 300) out.push({ emoji: '🔁', title: `${peso(subTotal)} a month on subscriptions`, body: `That's ${peso(subTotal * 12)} a year. Cancel any you haven't used in the last 2 weeks, or share a family plan.`, tone: 'tip' })

  // Savings rate
  if (cur.earned > 0) {
    const rate = (cur.earned - cur.spent) / cur.earned
    if (rate < 0.2) out.push({ emoji: '🐷', title: `Saving ${Math.max(0, Math.round(rate * 100))}% of your income`, body: `A common guide is 50/30/20: about half for needs, 30% for wants, 20% for savings. 20% of this month's income is ${peso(cur.earned * 0.2)}. Moving it out right when you get paid makes it easier.`, tone: 'tip' })
    else out.push({ emoji: '🌟', title: `Saving ${Math.round(rate * 100)}% of your income`, body: 'That beats the usual 20% guide. Keep it up.', tone: 'good' })
  }

  // Emergency fund
  if (monthly > 0) {
    const target = monthly * 3
    if (t.have < target) out.push({ emoji: '🛟', title: 'Build an emergency fund', body: `Aim for 3–6 months of expenses, about ${peso(Math.round(target))} to start. You have ${peso(Math.max(0, t.have))} (${Math.round((Math.max(0, t.have) / target) * 100)}%). Keep it in a separate account you don't spend from.`, tone: 'tip' })
    else out.push({ emoji: '🛟', title: 'Emergency fund looks healthy', body: `You have about ${(t.have / monthly).toFixed(1)} months of expenses. Nice cushion.`, tone: 'good' })
  }

  if (!monthly && daysTracked < 14) out.push({ emoji: '🛟', title: 'Emergency fund', body: 'A good first goal is 3–6 months of expenses saved in an account you don’t spend from. After 2 weeks of logging, this tip shows your exact target.', tone: 'tip' })

  // Low balances
  for (const a of d.accounts.filter((x) => !isOwed(x.kind))) {
    const b = balanceOf(a, d.txs)
    if (b < 0) out.push({ emoji: '❗', title: `${a.name} is below zero`, body: 'An entry may be missing (like income or a transfer in), or the starting balance needs updating. Tap the account to fix it.', tone: 'warn' })
  }

  if (!Object.keys(d.budgets).length && (last.spent > 0 || expenseCount >= 5))
    out.push({ emoji: '🎯', title: 'Set monthly budgets', body: 'Tap “Budgets” and give your top categories a limit. A good start is a little under what you spent last month.', tone: 'tip' })

  if (daysTracked < 14) out.push({ emoji: '📒', title: 'Keep logging for 2 weeks', body: 'Tips get more accurate the more you log. Even small things like ₱20 snacks add up.', tone: 'tip' })

  const order = { warn: 0, tip: 1, good: 2 }
  return out.sort((a, b) => order[a.tone] - order[b.tone]).slice(0, 6)
}

/* ───────── AI analysis ───────── */

export const MONEY_ANALYSIS = 'money-analysis'
export type MoneyAnalysis = {
  score: number
  headline: string
  wins: string[]
  concerns: string[]
  actions: { title: string; detail: string; impact: string }[]
  budgets: { category: string; amount: number }[]
  savings_plan: string
  at?: number
}

/** A plain-text summary of the money data for Claude. Names and amounts only. */
export function moneySummary(d: MoneyData, now = new Date()): string {
  const lines: string[] = [`Today: ${now.toDateString()}`]
  const t = totals(d)
  lines.push(`Totals: have ₱${t.have}, owe ₱${t.owe}, net ₱${t.net}`)
  const cbk = cashbackOf(d, now)
  if (cbk.total) lines.push(`Estimated card cashback: ₱${cbk.thisMonth} this month, ₱${cbk.total} total`)
  for (const a of d.accounts) {
    const pc = pendingCashback(a, d.txs, now)
    if (pc?.pending) lines.push(`${a.name} cashback pending: ₱${pc.pending}${pc.next ? `, credited ${pc.next.toDateString()}` : ''}`)
  }
  lines.push('\nAccounts:')
  for (const a of d.accounts) {
    lines.push(`- ${a.name} (${KIND_LOOK[a.kind].label}${a.main ? ', main' : ''}): ${isOwed(a.kind) ? 'owed' : 'balance'} ₱${balanceOf(a, d.txs)}${a.limit ? `, limit ₱${a.limit}` : ''}${a.monthly ? `, pays ₱${a.monthly}/month on day ${a.dueDay}` : ''}${a.kind === 'loan' && a.limit ? ` (credit line, limit ₱${a.limit})` : ''}${a.owner ? ` (this is ${a.owner}'s loan, ${a.payer === 'owner' ? `${a.owner} pays it` : 'but the user pays it'})` : ''}${a.cashback ? `, ${a.cashback}% cashback` : ''}${a.interest ? `, earns ${a.interest}% p.a. savings interest credited daily (20% tax withheld)` : ''}`)
    if (a.kind !== 'loan') continue
    const cm = monthKey(new Date())
    const sched = (m?: Record<string, number>) => Object.entries(m ?? {}).filter(([k]) => k >= cm).sort(([x], [y]) => x.localeCompare(y)).slice(0, 12).map(([k, v]) => `${k} ₱${v}`).join(', ')
    if (a.parts?.length) {
      const active = a.parts.filter((p) => !p.endMonth || p.endMonth >= cm)
      lines.push(`  ${a.name} is split into ${active.length} active loan(s), monthly total ₱${active.reduce((s, p) => s + dueFor(p, cm, p.monthly), 0)} this month:`)
      for (const p of active) lines.push(`  · ${p.name}: ₱${dueFor(p, cm, p.monthly)}/month, due day ${p.dueDay}${p.term ? `, ${p.term} months in all` : ''}${p.endMonth ? `, last payment ${p.endMonth}` : ''}${sched(p.months) ? `, amounts by month: ${sched(p.months)}` : ''}`)
    } else {
      const extra = [a.ongoing ? 'ongoing, no end month (amount changes each month)' : '', a.term ? `${a.term} months in all` : '', a.endMonth ? `last payment ${a.endMonth}` : '', sched(a.months) ? `amounts by month (they differ each month): ${sched(a.months)}` : ''].filter(Boolean)
      if (extra.length) lines.push(`  ${a.name}: ${extra.join(', ')}`)
      if (a.share?.length) lines.push(`  ${a.name} is shared: ${a.share.map((p) => `${p.name} pays ₱${p.amount}/month of it`).join(', ')}`)
    }
  }
  const inc = d.bills.filter((b) => b.kind === 'income')
  lines.push('\nRegular income:')
  for (const b of inc) lines.push(`- ${b.name}: ${b.currency === 'USD' ? `$${b.amount} USD (about ₱${billPhp(b)} at today's rate)` : `₱${b.amount}`} ${b.weekday != null ? `every week on ${WEEKDAYS[b.weekday]}${b.orNextDay ? ' or the day after' : ''} (about ₱${Math.round((billPhp(b) * 52) / 12)}/month)` : `on day ${(b.days ?? [b.dueDay]).join(' & ')}`} into ${d.accounts.find((a) => a.id === b.account)?.name ?? 'main'}`)
  if (!inc.length) lines.push('- none set')
  lines.push('\nBills & subscriptions:')
  for (const b of d.bills.filter((b) => b.kind !== 'income')) lines.push(`- ${b.name} (${catOf(b.category).label}): ${b.amount ? `₱${b.amount}` : 'amount not set'}${b.dueDay ? ` due day ${b.dueDay}` : ''}${b.parents ? ' (parents pay this)' : ''}${b.repeat === 'yearly' ? ' (yearly)' : b.repeat === 'once' ? ' (one-time)' : ' (monthly)'}${b.share?.length ? ` (shared: ${b.share.map((p) => `${p.name} pays ₱${p.amount}`).join(', ')})` : ''}`)
  lines.push('\nSavings goals:')
  for (const g of d.goals) lines.push(`- ${g.name}: saved ₱${g.saved} of ₱${g.target}${g.by ? ` by ${g.by}` : ''}`)
  if (!d.goals.length) lines.push('- none')
  lines.push(`\nBudgets: ${Object.entries(d.budgets).map(([c, v]) => `${catOf(c).label} ₱${v}`).join(', ') || 'none'}`)
  for (let i = 0; i < 3; i++) {
    const m = monthKey(new Date(now.getFullYear(), now.getMonth() - i, 15))
    const s = monthSummary(d.txs, m, d.accounts)
    if (!s.count) continue
    lines.push(`\nMonth ${m}${i === 0 ? ` (day ${now.getDate()} so far)` : ''}: spent ₱${s.spent}, income ₱${s.earned}. By category: ${Object.entries(s.byCat).map(([c, v]) => `${catOf(c).label} ₱${v}`).join(', ')}`)
  }
  lines.push('\nRecent entries (newest first):')
  for (const x of d.txs.slice(0, 80)) lines.push(`- ${new Date(x.at).toISOString().slice(0, 10)} ${x.kind} ₱${x.amount} ${x.kind === 'expense' || x.kind === 'income' ? catOf(x.category).label : ''} ${x.note ? `"${x.note.slice(0, 40)}"` : ''}`)
  lines.push(`\nSpending category ids: ${CATEGORIES.filter((c) => !c.income).map((c) => c.id).join(', ')}`)
  return lines.join('\n')
}

/* ───────── savings goals ───────── */

export const GOAL_PRESETS: { name: string; emoji: string }[] = [
  { name: 'Emergency fund', emoji: '🛟' },
  { name: 'Travel', emoji: '✈️' },
  { name: 'Concert', emoji: '🎤' },
  { name: 'New gadget', emoji: '💻' },
  { name: 'Gift for family', emoji: '🎁' },
  { name: 'Christmas', emoji: '🎄' },
]

export function goalEntry(g: Omit<Goal, 'id'>, id = newId('goal')): Entry {
  return { id, dateKey: '0000-01-01', createdAt: Date.now(), name: g.name, note: JSON.stringify(g), foodId: MONEY_GOAL, portion: g.target, kcal: 0, hasPhoto: false }
}

/** How much to save per week (and per payday, if weekly) to reach the goal on time. */
export function goalPace(g: Goal, now = new Date()) {
  const left = Math.max(0, g.target - g.saved)
  if (!g.by || left === 0) return { left, weeks: 0, perWeek: 0 }
  const weeks = Math.max(1, Math.ceil((new Date(g.by).getTime() - now.getTime()) / (7 * 86_400_000)))
  return { left, weeks, perWeek: Math.ceil(left / weeks) }
}

/* ───────── cashback ───────── */

/** Estimated cashback from card spending: per card, this month and all time. */
export function cashbackOf(d: MoneyData, now = new Date()) {
  const month = monthKey(now)
  const cards = d.accounts.filter((a) => a.kind === 'credit' && a.cashback)
  let thisMonth = 0
  let total = 0
  const byCard: Record<string, number> = {}
  for (const a of cards) {
    for (const t of d.txs) {
      if (t.account !== a.id || t.kind !== 'expense' || t.covered) continue
      const cb = (t.amount * (a.cashback ?? 0)) / 100
      total += cb
      if (monthKey(t.at) === month) {
        thisMonth += cb
        byCard[a.id] = (byCard[a.id] ?? 0) + cb
      }
    }
  }
  const r = (n: number) => Math.round(n * 100) / 100
  return { thisMonth: r(thisMonth), total: r(total), byCard }
}

/* ───────── shared subscriptions ───────── */

/** A friend who chips in for a shared bill. `paidUntil` is the last month they'd already paid for when you set it (`since`); payments logged after that push it forward. */
export type SharePerson = { name: string; amount: number; paidUntil?: string; since?: number }

const monthDiff = (a: string, b: string) => {
  const [ay, am] = a.split('-').map(Number)
  const [by, bm] = b.split('-').map(Number)
  return (by - ay) * 12 + (bm - am)
}
const shiftMonth = (key: string, n: number) => {
  const [y, m] = key.split('-').map(Number)
  return monthKey(new Date(y, m - 1 + n, 1))
}

/** One person's running balance: paid ahead, all paid, or how much they owe. */
export function sharePersonStatus(b: Bill, p: SharePerson, txs: Tx[], now = new Date()) {
  const month = monthKey(now)
  const mine = txs.filter((t) => t.bill === shareKey(b.id, p.name)).sort((x, y) => x.at - y.at)
  const counted = p.paidUntil ? mine.filter((t) => t.at >= (p.since ?? 0)) : mine
  // Without a set month: they owe from the month they were added (or their first payment, if earlier).
  const first = counted[0] ? monthKey(counted[0].at) : month
  const start = p.since ? monthKey(p.since) : b.since ? monthKey(b.since) : month
  const base = p.paidUntil ?? shiftMonth(first < start ? first : start < month ? start : month, -1)
  const logged = counted.reduce((s, t) => s + t.amount, 0)
  const months = p.amount > 0 ? Math.floor(logged / p.amount + 1e-9) : 0
  const extra = Math.round((logged - months * p.amount) * 100) / 100
  const through = shiftMonth(base, months)
  const gap = monthDiff(through, month) // > 0 → months behind, < 0 → months ahead
  const owe = gap > 0 ? Math.max(0, gap * p.amount - extra) : 0
  const last = mine[mine.length - 1]
  return { ...p, through, owesSince: gap > 0 ? shiftMonth(through, 1) : null, ahead: Math.max(0, -gap), behind: Math.max(0, gap), owe, paid: gap <= 0, lastTx: last, lastAmount: last?.amount }
}

/** A loan someone else chips in for, as a bill (so sharing works the same as for bills). */
export const loanShareBill = (a: Account): Bill => ({ id: `loanbill-${a.id}`, name: a.name, amount: dueFor(a, monthKey(new Date()), a.monthly ?? 0), dueDay: a.dueDay ?? 0, category: 'loans', loan: a.id, since: a.since, share: a.share })
/** Every shared bill and shared loan. */
export const sharedBills = (d: { bills: Bill[]; accounts: Account[] }): Bill[] => [...d.bills.filter((b) => b.share?.length), ...d.accounts.filter((a) => a.kind === 'loan' && a.share?.length).map(loanShareBill)]

export const shareKey = (billId: string, name: string) => `share:${billId}:${name.toLowerCase()}`

/** Who has paid their share of a bill this month. */
export function shareStatus(b: Bill, txs: Tx[], now = new Date()) {
  const month = monthKey(now)
  const people = (b.share ?? []).map((p) => sharePersonStatus(b, p, txs, now))
  const collected = txs.filter((t) => (b.share ?? []).some((p) => t.bill === shareKey(b.id, p.name)) && monthKey(t.at) === month).reduce((s, t) => s + t.amount, 0)
  const owedToYou = people.reduce((s, p) => s + p.owe, 0)
  const yours = Math.max(0, b.amount - people.reduce((s, p) => s + p.amount, 0))
  return { people, collected, owedToYou, yours }
}

/** Cashback earned but not yet credited, and when it lands. */
export function pendingCashback(a: Account, txs: Tx[], now = new Date()) {
  if (a.kind !== 'credit' || !a.cashback) return null
  const since = a.cashbackSince ?? 0
  let pending = a.cashbackStart ?? 0
  for (const t of txs) {
    if (t.at < since || t.covered) continue
    if (t.account === a.id && t.kind === 'expense') pending += (t.amount * a.cashback) / 100
    if (t.kind === 'income' && t.category === 'cashback' && t.bill === `cashback-${a.id}`) pending -= t.amount
  }
  pending = Math.max(0, Math.round(pending * 100) / 100)
  let next: Date | null = null
  if (a.cashbackDay) {
    next = new Date(now.getFullYear(), now.getMonth(), a.cashbackDay)
    if (next.getTime() < new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) next = new Date(now.getFullYear(), now.getMonth() + 1, a.cashbackDay)
  }
  return { pending, next }
}

/* ───────── forecast ───────── */

/** Money still coming in and still due before the month ends, and what's left after. */
export function monthForecast(d: MoneyData, now = new Date()) {
  const t = totals(d)
  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59)
  const incoming: { label: string; amount: number }[] = []
  for (const p of incomeStatus(d.bills, d.txs, now)) if (!p.received && p.daysLeft >= (p.bill.orNextDay ? -1 : 0) && p.bill.amount > 0) incoming.push({ label: p.bill.name, amount: billPhp(p.bill) })
  for (const a of d.accounts) {
    const pc = pendingCashback(a, d.txs, now)
    if (pc?.pending && pc.next && pc.next <= endOfMonth) incoming.push({ label: `${a.name} cashback`, amount: pc.pending })
  }
  for (const b of sharedBills(d)) for (const p of shareStatus(b, d.txs, now).people) if (p.owe > 0) incoming.push({ label: `${p.name} (${b.name})`, amount: p.owe })
  const daysLeft = endOfMonth.getDate() - now.getDate()
  for (const a of d.accounts) {
    const i = interestOf(a, balanceOf(a, d.txs))
    if (i && daysLeft > 0) incoming.push({ label: `${a.name} interest (est.)`, amount: Math.round(i.day * daysLeft * 100) / 100 })
  }
  const dues: { label: string; amount: number }[] = []
  const ownerPays = new Set(d.accounts.filter((a) => a.owner && a.payer === 'owner').map((a) => a.id))
  for (const s of billStatus(d.bills, d.txs, now, d.accounts)) if (!s.paid && !s.nextMonth && !s.bill.parents && s.bill.amount > 0 && !(s.bill.loan && ownerPays.has(s.bill.loan)) && (!s.dueAt || monthKey(s.dueAt) === monthKey(now))) dues.push({ label: s.bill.name.replace(' · to pay', ''), amount: s.bill.amount })
  const sum = (l: { amount: number }[]) => Math.round(l.reduce((s, x) => s + x.amount, 0) * 100) / 100
  const inSum = sum(incoming)
  const dueSum = sum(dues)
  return { incoming, dues, inSum, dueSum, after: Math.round((t.have + inSum - dueSum) * 100) / 100, endOfMonth }
}

/* ───────── savings interest ───────── */

/** Estimated savings interest after the 20% withholding tax.
 *  MariBank PH: 3.25% p.a. up to ₱1M and 3.75% on the part above, credited daily from the previous day's balance. */
export function interestOf(a: Account, balance: number) {
  if (!a.interest || balance <= 0 || isOwed(a.kind)) return null
  const tiered = a.name.toLowerCase().startsWith('maribank') && a.interest === 3.25
  const yearly = tiered ? Math.min(balance, 1_000_000) * 0.0325 + Math.max(0, balance - 1_000_000) * 0.0375 : (balance * a.interest) / 100
  const net = yearly * 0.8
  return { day: net / 365, month: (net / 365) * 30, year: net }
}

export const REPEAT_LABEL = { monthly: 'Monthly', yearly: 'Yearly', once: 'One-time' } as const
/** Bills coming up in the next few months that aren't monthly (so they don't surprise you). */
export function upcomingOccasional(bills: Bill[], now = new Date()) {
  return bills
    .filter((b) => b.kind !== 'income' && (b.repeat === 'yearly' || b.repeat === 'once') && b.dueMonth != null)
    .map((b) => {
      let y = b.repeat === 'once' ? b.dueYear ?? now.getFullYear() : now.getFullYear()
      if (b.repeat === 'yearly' && b.dueMonth! < now.getMonth()) y += 1
      const date = new Date(y, b.dueMonth!, Math.max(1, b.dueDay || 1))
      return { bill: b, date }
    })
    .filter((x) => x.date.getMonth() !== now.getMonth() || x.date.getFullYear() !== now.getFullYear())
    .filter((x) => x.date > now && x.date.getTime() - now.getTime() < 120 * 86_400_000)
    .sort((a, b) => a.date.getTime() - b.date.getTime())
}

/* ───────── loans ───────── */

/** Move a YYYY-MM month key by n months. */
export const addMonths = (key: string, n: number) => {
  const [y, m] = key.split('-').map(Number)
  return monthKey(new Date(y, m - 1 + n, 1))
}

/** Start month + months to pay → month of the last payment. */
export const endFromStart = (start: string, term: number) => (start && term > 0 ? addMonths(start, term - 1) : '')

/** Payments whose due date had already passed before the loan was added to the app (a first guess at months already paid). */
export function paidBefore(start: string, term: number, dueDay: number, added = Date.now()) {
  if (!start || !(term > 0)) return 0
  const a = new Date(added)
  const today = new Date(a.getFullYear(), a.getMonth(), a.getDate())
  let n = 0
  for (let i = 0; i < term; i++) {
    const [y, m] = addMonths(start, i).split('-').map(Number)
    const due = new Date(y, m - 1, Math.min(dueDay || 1, new Date(y, m, 0).getDate()))
    if (due < today) n++
    else break
  }
  return n
}

/** For loans saved before start months existed: work the start month back from the end month. */
export function startFromEnd(end: string, paid: number, dueDay: number, now = new Date()) {
  const [ey, em] = end.split('-').map(Number)
  const left = Math.max(0, (ey - now.getFullYear()) * 12 + (em - 1 - now.getMonth()) - (now.getDate() > (dueDay || 1) ? 1 : 0) + 1)
  const term = left + paid
  return { start: term ? addMonths(end, -(term - 1)) : end, term }
}

/** Months paid, months left and months missed for a loan. */
export function loanProgress(a: Account, txs: Tx[], now = new Date()) {
  const pays = txs.filter((t) => t.to === a.id && t.kind === 'payment')
  const paidMonthKeys = new Set(pays.map((t) => monthKey(t.at)))
  const paid = (a.paidMonths ?? 0) + paidMonthKeys.size
  const left = balanceOf(a, txs)
  // With an end month, the months left run from the next due date to that month.
  const nextOffset = paidMonthKeys.has(monthKey(now)) || now.getDate() > (a.dueDay || 1) ? 1 : 0
  let fromEnd: number | null = null
  if (a.endMonth) {
    const [ey, em] = a.endMonth.split('-').map(Number)
    fromEnd = Math.max(0, (ey - now.getFullYear()) * 12 + (em - 1 - now.getMonth()) - nextOffset + 1)
  }
  // The months to pay you entered is the total; the end month only sets the date.
  const term = a.term ?? (fromEnd != null ? paid + fromEnd : a.monthly ? paid + Math.ceil(Math.max(0, left) / a.monthly) : 0)
  // Missed months: from the month it was added up to now (this month only once its due day has passed).
  let unpaid = 0
  if (a.dueDay && left > 0) {
    const start = new Date(a.since ?? now.getTime())
    const cur = new Date(start.getFullYear(), start.getMonth(), 1)
    const addedLate = start.getDate() > a.dueDay
    if (addedLate) cur.setMonth(cur.getMonth() + 1)
    while (cur <= now) {
      const due = new Date(cur.getFullYear(), cur.getMonth(), Math.min(a.dueDay, new Date(cur.getFullYear(), cur.getMonth() + 1, 0).getDate()))
      if (due < new Date(now.getFullYear(), now.getMonth(), now.getDate()) && !paidMonthKeys.has(monthKey(cur))) unpaid++
      cur.setMonth(cur.getMonth() + 1)
    }
  }
  const paidThisMonth = paidMonthKeys.has(monthKey(now))
  // Last payment date: the next due date, plus the months still to go.
  let endDate: Date | null = null
  const ml = Math.max(0, term - paid)
  if (a.endMonth) {
    const [ey, em] = a.endMonth.split('-').map(Number)
    endDate = new Date(ey, em - 1, Math.min(a.dueDay || 1, 28))
  } else if (ml > 0) {
    const due = a.dueDay || 1
    endDate = new Date(now.getFullYear(), now.getMonth() + nextOffset + ml - 1, Math.min(due, 28))
  }
  return { paid, term, monthsLeft: ml, unpaid, paidThisMonth, left, endDate }
}

/** Progress of one loan inside an account (e.g. one SLoan loan). */
export function partProgress(a: Account, p: LoanPart, txs: Tx[], now = new Date()) {
  const id = partBillId(a, p)
  const paidKeys = new Set(txs.filter((t) => t.bill === id && t.kind === 'payment').map((t) => monthKey(t.at)))
  const paid = (p.paidMonths ?? 0) + paidKeys.size
  const paidThisMonth = paidKeys.has(monthKey(now))
  const nextOffset = paidThisMonth || now.getDate() > p.dueDay ? 1 : 0
  let monthsLeft = 0
  let endDate: Date | null = null
  if (p.endMonth) {
    const [ey, em] = p.endMonth.split('-').map(Number)
    monthsLeft = Math.max(0, (ey - now.getFullYear()) * 12 + (em - 1 - now.getMonth()) - nextOffset + 1)
    endDate = new Date(ey, em - 1, Math.min(p.dueDay, 28))
  }
  if (p.term) monthsLeft = Math.max(0, p.term - paid)
  const term = p.term ?? (p.endMonth ? paid + monthsLeft : 0)
  let unpaid = 0
  const start = new Date(p.since ?? a.since ?? now.getTime())
  const cur = new Date(start.getFullYear(), start.getMonth() + (start.getDate() > p.dueDay ? 1 : 0), 1)
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  while (cur <= now) {
    const due = new Date(cur.getFullYear(), cur.getMonth(), Math.min(p.dueDay, new Date(cur.getFullYear(), cur.getMonth() + 1, 0).getDate()))
    const ended = p.endMonth && monthKey(cur) > p.endMonth
    if (!ended && due < today && !paidKeys.has(monthKey(cur))) unpaid++
    cur.setMonth(cur.getMonth() + 1)
  }
  // Still running if there's a month left to pay, or no end month was set.
  const active = !p.endMonth || monthKey(now) <= p.endMonth
  return { paid, term, monthsLeft, unpaid, paidThisMonth, endDate, active }
}

/* ───────── installments (SPayLater and other pay-later lines) ───────── */

/** Each purchase split into monthly payments: what's due per month, how many are done, when it ends. */
export function installmentPlan(a: Account, txs: Tx[], now = new Date()) {
  const due = a.dueDay || 1
  const items = txs
    .filter((t) => t.account === a.id && t.kind === 'expense' && !t.covered)
    .map((t) => {
      const n = Math.max(1, t.installments ?? 1)
      const bought = new Date(t.at)
      // Cards bill a purchase on the next statement, so the first payment is the first due date at least ~20 days after buying
      // (e.g. bought Nov 14 with a due day of 2 → due Jan 2, not Dec 2).
      let first = new Date(bought.getFullYear(), bought.getMonth(), Math.min(due, 28))
      while (first.getTime() < bought.getTime() + 20 * 86400000) first = new Date(first.getFullYear(), first.getMonth() + 1, Math.min(due, 28))
      let done = 0
      for (let i = 0; i < n; i++) {
        const d = new Date(first.getFullYear(), first.getMonth() + i, first.getDate())
        if (d < now) done++
      }
      const end = new Date(first.getFullYear(), first.getMonth() + n - 1, first.getDate())
      const monthly = Math.round((t.amount / n) * 100) / 100
      return { tx: t, n, done, left: n - done, monthly, end, active: done < n }
    })
    .sort((x, y) => y.tx.at - x.tx.at)
  const thisMonth = items.filter((i) => i.active).reduce((s, i) => s + i.monthly, 0)
  const remaining = items.reduce((s, i) => s + i.monthly * i.left, 0)
  return { items, thisMonth: Math.round(thisMonth * 100) / 100, remaining: Math.round(remaining * 100) / 100 }
}

/* ───────── statements ───────── */

export type StatementTx = { date: string; description: string; amount: number; type: 'purchase' | 'payment' | 'fee' | 'interest' | 'cashback' | 'refund' | 'installment'; category: string; installment_current: number; installment_total: number }
export type StatementReading = {
  readable: boolean
  issuer: string
  statement_date: string
  due_date: string
  total_due: number
  minimum_due: number
  credit_limit: number
  previous_balance: number
  payments_credits: number
  new_charges: number
  cashback: number
  fees_interest: number
  transactions: StatementTx[]
  summary: string
  insights: string[]
  tips: string[]
  at?: number
}
export const statementId = (accountId: string) => `stmt-${accountId}`

/** Whether a statement line is already logged in the app (same account, amount and within 3 days). */
export function alreadyLogged(line: StatementTx, accountId: string, txs: Tx[]) {
  const t = new Date(line.date).getTime()
  return txs.some((x) => (x.account === accountId || x.to === accountId) && Math.abs(x.amount - line.amount) < 0.01 && Math.abs(x.at - t) < 3 * 86_400_000)
}

/* ───────── receipts ───────── */

export type ReceiptReading = {
  is_receipt: boolean
  merchant: string
  date: string
  time: string
  total: number
  items: { name: string; amount: number; category: string }[]
  discounts: number
  payment: string
  summary: string
  tip: string
}
