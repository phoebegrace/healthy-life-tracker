/* Money: accounts, transactions, bills and budgets. Stored as entries so they sync like everything else. */
import { keyOf, type Entry } from './store'

export const MONEY_ACCOUNT = 'money-account'
export const MONEY_TX = 'money-tx'
export const MONEY_BILL = 'money-bill'
export const MONEY_BUDGET = 'money-budget'
export const isMoney = (e: Entry) => e.foodId === MONEY_ACCOUNT || e.foodId === MONEY_TX || e.foodId === MONEY_BILL || e.foodId === MONEY_BUDGET

export type AccountKind = 'cash' | 'bank' | 'ewallet' | 'credit'
export type Account = { id: string; name: string; kind: AccountKind; color: string; opening: number; limit?: number }
export type TxKind = 'expense' | 'income' | 'transfer' | 'payment'
export type Tx = { id: string; at: number; kind: TxKind; amount: number; account: string; to?: string; category: string; note: string; bill?: string }
export type Bill = { id: string; name: string; amount: number; dueDay: number; account?: string; category: string; since?: number }

export const KIND_LOOK: Record<AccountKind, { label: string; emoji: string }> = {
  cash: { label: 'Cash', emoji: '💵' },
  bank: { label: 'Bank', emoji: '🏦' },
  ewallet: { label: 'E-wallet', emoji: '📱' },
  credit: { label: 'Credit card', emoji: '💳' },
}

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
  { id: 'other', label: 'Other', emoji: '📦' },
  { id: 'salary', label: 'Salary', emoji: '💼', income: true },
  { id: 'freelance', label: 'Freelance', emoji: '🧑‍💻', income: true },
  { id: 'gift', label: 'Gift', emoji: '🎁', income: true },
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

export type MoneyData = { accounts: Account[]; txs: Tx[]; bills: Bill[]; budgets: Record<string, number> }

export function moneyOf(entries: Entry[]): MoneyData {
  const accounts: Account[] = []
  const txs: Tx[] = []
  const bills: Bill[] = []
  let budgets: Record<string, number> = {}
  let budgetAt = -1
  for (const e of entries) {
    if (e.foodId === MONEY_ACCOUNT) {
      const a = parse<Account>(e)
      if (a) accounts.push({ ...a, id: e.id })
    } else if (e.foodId === MONEY_TX) {
      const t = parse<Tx>(e)
      if (t) txs.push({ ...t, id: e.id })
    } else if (e.foodId === MONEY_BILL) {
      const b = parse<Bill>(e)
      if (b) bills.push({ ...b, id: e.id, since: e.createdAt })
    } else if (e.foodId === MONEY_BUDGET && (e.updatedAt ?? e.createdAt) > budgetAt) {
      budgets = parse<Record<string, number>>(e) ?? {}
      budgetAt = e.updatedAt ?? e.createdAt
    }
  }
  accounts.sort((a, b) => a.name.localeCompare(b.name))
  txs.sort((a, b) => b.at - a.at)
  bills.sort((a, b) => a.dueDay - b.dueDay)
  return { accounts, txs, bills, budgets }
}

/** Balance for normal accounts; for a credit card, the amount owed (positive = you owe). */
export function balanceOf(a: Account, txs: Tx[]): number {
  let b = a.opening
  const credit = a.kind === 'credit'
  for (const t of txs) {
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
    if (a.kind === 'credit') owe += b
    else have += b
  }
  return { have, owe, net: have - owe }
}

export const monthKey = (t: number | Date) => keyOf(new Date(t)).slice(0, 7)

export function monthSummary(txs: Tx[], month: string) {
  const inMonth = txs.filter((t) => monthKey(t.at) === month)
  const byCat: Record<string, number> = {}
  let spent = 0
  let earned = 0
  for (const t of inMonth) {
    if (t.kind === 'expense') {
      spent += t.amount
      byCat[t.category] = (byCat[t.category] ?? 0) + t.amount
    } else if (t.kind === 'income') earned += t.amount
  }
  return { spent, earned, byCat, count: inMonth.length }
}

/** This month's bills with whether they've been paid. */
export function billStatus(bills: Bill[], txs: Tx[], now = new Date()) {
  const month = monthKey(now)
  return bills.map((b) => {
    const paid = txs.some((t) => t.bill === b.id && monthKey(t.at) === month)
    const daysLeft = b.dueDay - now.getDate()
    // A bill added after this month's due date starts next month.
    const addedLate = !!b.since && monthKey(b.since) === month && new Date(b.since).getDate() > b.dueDay
    const late = !paid && daysLeft < 0 && !addedLate
    return { bill: b, paid: paid || (addedLate && daysLeft < 0), daysLeft, overdue: late, soon: !paid && daysLeft >= 0 && daysLeft <= 3, nextMonth: addedLate && daysLeft < 0 && !paid }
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
    [/shopee|lazada|zalora|uniqlo|h&m|shein/, 'shopping'],
    [/watsons|belo|ordinary|skincare|salon|lash/, 'beauty'],
    [/mercury|drug|pharmacy|clinic|hospital|doctor/, 'health'],
    [/netflix|spotify|youtube|apple\.com|icloud|weverse|disney|claude|chatgpt/, 'subscriptions'],
    [/concert|ticket|album|photocard|merch|weverse shop/, 'fun'],
  ]
  for (const [re, cat] of rules) if (re.test(s)) return cat
  return 'other'
}
