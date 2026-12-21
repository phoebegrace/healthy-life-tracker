import { toast } from '@/components/motion/animated-toast-stack'
import { ChevronDown, Eye, EyeOff, Plus, Trash2 } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { BottomSheet } from '@/components/motion/bottom-sheet'
import {
  ACCOUNT_COLORS,
  CATEGORIES,
  KIND_LOOK,
  COMMON_ACCOUNTS,
  COMMON_BILLS,
  GOAL_PRESETS,
  goalPace,
  cashbackOf,
  shareStatus,
  loanShareBill,
  sharedBills,
  pendingCashback,
  monthForecast,
  interestOf,
  REPEAT_LABEL,
  upcomingOccasional,
  loanProgress,
  partProgress,
  billPhp,
  partBillId,
  newId,
  dueFor,
  type LoanPart,
  installmentPlan,
  firstUnpaidMonth,
  ongoingSchedule,
  alreadyLogged,
  type StatementReading,
  type StatementTx,
  shareKey,
  type Goal,
  mainAccount,
  balanceOf,
  billStatus,
  catOf,
  monthKey,
  monthSummary,
  incomeStatus,
  expectedMonthlyIncome,
  isOwed,
  WEEKDAYS,
  peso,
  recos,
  totals,
  type Account,
  type AccountKind,
  type Bill,
  type MoneyData,
  type MoneyAnalysis,
  type Tx,
  type TxKind,
  endFromStart,
  paidBefore,
  startFromEnd,
} from '@/lib/money'
import { LargeTitle, Section, haptic } from './ios'
import { Glyph } from '@/components/app/glyph'
import type { UsdRate } from '@/lib/fx'

const GREEN = '#34c759'
const BLUE = '#007aff'

export type MoneyActions = {
  addTx: (t: Omit<Tx, 'id'>) => void
  deleteTx: (id: string) => void
  updateTx: (id: string, patch: Partial<Tx>) => void
  saveAccount: (a: Omit<Account, 'id'>, id?: string) => void
  deleteAccount: (id: string) => void
  saveBill: (b: Omit<Bill, 'id'>, id?: string) => void
  deleteBill: (id: string) => void
  saveBudgets: (b: Record<string, number>) => void
  addMany: (a: Omit<Account, 'id'>[]) => void
  addManyBills: (b: Omit<Bill, 'id'>[]) => void
  saveGoal: (g: Omit<Goal, 'id'>, id?: string) => void
  deleteGoal: (id: string) => void
}

export function MoneyView({ data, actions, onAutomate, analysis, analyzing, onAnalyze, signedIn, statements, readingStatement, onReadStatement, onImportStatement, quick, fx }: { fx: UsdRate; data: MoneyData; actions: MoneyActions; onAutomate: () => void; analysis: MoneyAnalysis | null; analyzing: boolean; onAnalyze: () => void; signedIn: boolean; statements: Record<string, StatementReading>; readingStatement: string | null; onReadStatement: (file: File, a: Account) => void; onImportStatement: (a: Account, lines: StatementTx[], updateCard: boolean, s: StatementReading) => void; quick?: { kind: 'expense' | 'income'; n: number } | null }) {
  const fileRef = useRef<HTMLInputElement>(null)
  // Hide amounts on the main card, e.g. for screenshots. Remembered on this device.
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem('money-hide') === '1'
    } catch {
      return false
    }
  })
  const toggleHidden = () =>
    setHidden((h) => {
      try {
        localStorage.setItem('money-hide', h ? '0' : '1')
      } catch {
        /* private mode */
      }
      return !h
    })
  const [pickFor, setPickFor] = useState<Account | null>(null)
  const [stmtFor, setStmtFor] = useState<Account | null>(null)
  const onStatement = (a: Account) => {
    if (statements[a.id] || readingStatement === a.id) {
      setStmtFor(a)
      return
    }
    setPickFor(a)
    fileRef.current?.click()
  }
  const [txOpen, setTxOpen] = useState<null | { kind: TxKind; bill?: Bill; billKey?: string; amount?: number; account?: string; to?: string; note?: string; category?: string; usd?: boolean }>(null)
  const [acct, setAcct] = useState<null | { a?: Account; kind?: AccountKind }>(null)
  const loans = data.accounts.filter((a) => a.kind === 'loan')
  const [bill, setBill] = useState<null | { b?: Bill; cat?: string }>(null)
  const [budgetOpen, setBudgetOpen] = useState(false)
  // Opened from the Quick add menu.
  useEffect(() => {
    if (!quick) return
    if (!data.accounts.length) setAcct({})
    else setTxOpen({ kind: quick.kind })
  }, [quick?.n]) // eslint-disable-line react-hooks/exhaustive-deps
  const [goalSheet, setGoalSheet] = useState<null | { g?: Goal }>(null)
  const [addTo, setAddTo] = useState<Goal | null>(null)
  const t = totals(data)
  const cb = cashbackOf(data)
  const fc = monthForecast(data)
  const [fcOpen, setFcOpen] = useState(false)
  const pendingCb = data.accounts.map((a) => ({ a, p: pendingCashback(a, data.txs) })).filter((x) => x.p && x.p.pending > 0)
  const pendingTotal = pendingCb.reduce((s, x) => s + (x.p?.pending ?? 0), 0)
  const month = monthKey(new Date())
  const sum = monthSummary(data.txs, month, data.accounts)
  const bills = billStatus(data.bills, data.txs, new Date(), data.accounts).filter((s) => !s.bill.id.startsWith('loanbill-'))
  // Bills that are really loans (added from Bills) show under Loans instead.
  const isLoanLike = (b: Bill) => b.category === 'loans' || /loan|paylater|spaylater|gloan|maya credit|ggives/i.test(b.name)
  const loanBills = bills.filter((s) => isLoanLike(s.bill) && !s.bill.loan)
  const subsOnly = bills.filter((s) => s.bill.category === 'subscriptions' && !isLoanLike(s.bill))
  const billsOnly = bills.filter((s) => s.bill.category !== 'subscriptions' && !isLoanLike(s.bill))
  const [tab, setTab] = useState<(typeof MONEY_TABS)[number]['id']>('overview')
  const [duesTab, setDuesTab] = useState<'bills' | 'subs' | 'loans'>('bills')
  const [openLoan, setOpenLoan] = useState<string | null>(null)
  const [showTips, setShowTips] = useState(false)
  const [editTx, setEditTx] = useState<Tx | null>(null)
  const duesAlert = bills.filter((s) => (s.overdue || s.soon) && s.bill.amount > 0 && !s.bill.parents).length + loans.filter((a) => (a.parts?.length ? a.parts.some((p) => partProgress(a, p, data.txs).unpaid > 0) : loanProgress(a, data.txs).unpaid > 0)).length
  // Bills due next month (a card statement due Jan 4, or a bill added after its due day) go in their own group.
  const isThisMonth = (s: (typeof bills)[number]) => !s.nextMonth && (!s.dueAt || monthKey(s.dueAt) === monthKey(new Date()))
  const nextMonthName = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toLocaleDateString('en-US', { month: 'long' })
  const rowsByMonth = (list: typeof bills) => {
    const now = list.filter(isThisMonth)
    const later = list.filter((s) => !isThisMonth(s))
    return (
      <>
        {now.map(billRow)}
        {later.length > 0 && (
          <>
            <p className="bg-black/[.03] px-4 py-1.5 text-[13px] font-semibold text-[var(--label-2)]">Due in {nextMonthName}</p>
            {later.map(billRow)}
          </>
        )}
      </>
    )
  }
  const billRow = ({ bill: b, paid, daysLeft, overdue, soon, nextMonth, dueAt }: (typeof bills)[number]) => (
              <div key={b.id} className="px-4 py-3">
              <div className="flex items-center gap-3">
                <button onClick={() => (b.loan ? setAcct({ a: data.accounts.find((x) => x.id === b.loan) }) : setBill({ b }))} className="min-w-0 flex-1 text-left">
                  <span className="block text-[17px] leading-tight">
                    <span className="whitespace-nowrap"><Glyph e={b.id.startsWith('cardbill-') ? '💳' : catOf(b.category).emoji} /> </span>{b.name}
                  </span>
                  {(!b.loan || b.parents) && (
                    <span className="mt-1 mb-0.5 flex flex-wrap gap-1">
                      {!b.loan && <span className="rounded-full bg-black/[.06] px-1.5 py-0.5 text-[11px] leading-none font-semibold whitespace-nowrap text-[var(--label-2)]">{REPEAT_LABEL[b.repeat ?? 'monthly'].toUpperCase()}</span>}
                      {b.parents && <span className="rounded-full bg-[#af52de]/12 px-1.5 py-0.5 text-[11px] leading-none font-semibold whitespace-nowrap text-[#8944ab]">PARENTS PAY</span>}
                    </span>
                  )}
                  <span className="text-[13px]" style={{ color: nextMonth ? 'var(--label-2)' : paid ? GREEN : overdue ? '#ff3b30' : soon ? '#ff9500' : 'var(--label-2)' }}>
                    {nextMonth ? `Due ${dueLabel(b.dueDay, 1)}` : paid ? `Paid ${b.repeat === 'once' ? '' : b.repeat === 'yearly' ? ' · next due in a year' : b.dueDay ? ` · next due ${dueLabel(b.dueDay, 1)}` : ''}` : overdue ? `Was due ${dueLabel(b.dueDay)} · ${-daysLeft} day${daysLeft === -1 ? '' : 's'} late` : !b.dueDay ? `${new Date().toLocaleDateString('en-US', { month: 'long' })} · tap to set a due day` : daysLeft === 0 ? `Due today, ${dueAt ? new Date(dueAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : dueLabel(b.dueDay)}` : `Due ${dueAt ? new Date(dueAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : dueLabel(b.dueDay)} · in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`}
                  </span>
                </button>
                {b.amount > 0 ? (
                  <span className="text-[16px] tabular-nums">{peso(b.amount)}</span>
                ) : (
                  <button onClick={() => setBill({ b })} className="text-[14px] font-semibold text-[#007aff]">
                    + Amount
                  </button>
                )}
                {!paid && !nextMonth && (
                  <motion.button
                    whileTap={{ scale: 0.94 }}
                    onClick={() => {
                      haptic()
                      if (b.parents && !b.amount) setBill({ b })
                      else if (b.parents) {
                        // Paid by parents: record it for tracking without touching your money.
                        actions.addTx({ kind: 'expense', amount: b.amount, account: '', category: b.category, note: `${b.name} (paid by parents)`, at: Date.now(), bill: b.id, covered: true })
                      } else if (!data.accounts.length) setAcct({})
                      else setTxOpen(b.loan ? { kind: 'payment', bill: b, amount: b.amount, to: b.loan, note: `${b.name.replace(' · to pay', '')} payment` } : { kind: 'expense', bill: b })
                    }}
                    className="rounded-full px-3.5 py-1.5 text-[15px] font-semibold text-white"
                    style={{ background: b.parents ? '#af52de' : BLUE }}
                  >
                    Paid
                  </motion.button>
                )}
              </div>
              {b.share?.length ? <ShareRow b={b} data={data} actions={actions} /> : null}
              </div>
  )
  const occRow = ({ bill: ub, date }: ReturnType<typeof upcomingOccasional>[number]) => (
    <button key={ub.id} onClick={() => setBill({ b: ub })} className="flex w-full items-center gap-3 px-4 py-2.5 text-left opacity-70">
      <span className="min-w-0 flex-1 text-[15px]">
        <Glyph e="🗓" /> {ub.name} <span className="text-[12px] text-[var(--label-2)]">· {REPEAT_LABEL[ub.repeat ?? 'monthly']} · {date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
      </span>
      <span className="text-[15px] tabular-nums">{ub.amount ? peso(ub.amount) : ''}</span>
    </button>
  )
  const paydays = incomeStatus(data.bills, data.txs)
  const [incomeSheet, setIncomeSheet] = useState<null | { b?: Bill }>(null)
  const monthName = new Date().toLocaleDateString('en-US', { month: 'long' })
  const budgetCats = Object.entries(data.budgets).filter(([, v]) => v > 0)
  const recent = data.txs.slice(0, 25)
  const byDay = useMemo(() => {
    const m: { day: string; list: Tx[] }[] = []
    for (const x of recent) {
      const day = new Date(x.at).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
      const last = m[m.length - 1]
      if (last?.day === day) last.list.push(x)
      else m.push({ day, list: [x] })
    }
    return m
  }, [recent])
  const name = (id?: string) => data.accounts.find((a) => a.id === id)?.name ?? '—'

  const P = (n: number, sign?: boolean) => (hidden ? '₱ •••••' : peso(n, sign))
  const thisDue = (a: Account) => dueFor(a, monthKey(new Date()), installmentPlan(a, data.txs).thisMonth || a.monthly || 0)
  return (
    <div className="space-y-6">
      <LargeTitle eyebrow="Every peso, in one place" title="Money" />

      <div className="mx-4 rounded-[20px] p-5 text-white" style={{ background: 'linear-gradient(135deg,#1c7c54,#0f5132)' }}>
        <div className="flex items-start justify-between gap-3">
          <p className="text-[14px] opacity-80">Total money you have</p>
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={() => {
              haptic(5)
              toggleHidden()
            }}
            aria-label={hidden ? 'Show amounts' : 'Hide amounts'}
            aria-pressed={hidden}
            className="-mt-1 grid size-9 shrink-0 place-items-center rounded-full bg-white/15"
          >
            {hidden ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
          </motion.button>
        </div>
        <p className="text-[36px] leading-tight font-bold tabular-nums">{P(t.have)}</p>
        <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 text-[14px] [&>span]:whitespace-nowrap">
          <span>
            <span className="opacity-75">Owed</span>
            <br />
            <span className="text-[17px] font-semibold tabular-nums">{P(t.owe)}</span>
          </span>
          <span>
            <span className="opacity-75">Net</span>
            <br />
            <span className="text-[17px] font-semibold tabular-nums">{P(t.net)}</span>
          </span>
          {(cb.total > 0 || pendingTotal > 0) && (
            <span>
              <span className="opacity-75">Cashback pending</span>
              <br />
              <span className="text-[17px] font-semibold tabular-nums">{P(pendingTotal || cb.thisMonth)}</span>
            </span>
          )}
          <span>
            <span className="opacity-75">Spent in {monthName.slice(0, 3)}</span>
            <br />
            <span className="text-[17px] font-semibold tabular-nums">{P(sum.spent)}</span>
          </span>
        </div>
        {(fc.inSum > 0 || fc.dueSum > 0) && (
          <button onClick={() => setFcOpen((o) => !o)} className="mt-4 block w-full rounded-[14px] bg-white/15 p-3 text-left">
            <span className="flex items-baseline justify-between text-[14px]">
              <span className="opacity-85">Coming in</span>
              <span className="font-semibold tabular-nums">{P(fc.inSum, true)}</span>
            </span>
            <span className="mt-0.5 flex items-baseline justify-between text-[14px]">
              <span className="opacity-85">Dues left this month</span>
              <span className="font-semibold tabular-nums">−{P(fc.dueSum)}</span>
            </span>
            <span className="mt-1.5 flex items-baseline justify-between border-t border-white/25 pt-1.5">
              <span className="text-[14px] opacity-85">After dues by {fc.endOfMonth.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
              <span className="text-[22px] font-bold tabular-nums">{P(fc.after)}</span>
            </span>
            {fcOpen && (
              <span className="mt-2 block space-y-0.5 border-t border-white/25 pt-2 text-[13px] opacity-90">
                {fc.incoming.map((x, i) => (
                  <span key={`i${i}`} className="flex justify-between">
                    <span>＋ {x.label}</span>
                    <span className="tabular-nums">{P(x.amount)}</span>
                  </span>
                ))}
                {fc.dues.map((x, i) => (
                  <span key={`d${i}`} className="flex justify-between">
                    <span>− {x.label}</span>
                    <span className="tabular-nums">{P(x.amount)}</span>
                  </span>
                ))}
              </span>
            )}
            <span className="mt-1 block text-center text-[11px] opacity-70">{fcOpen ? 'Hide details' : 'Tap for details'}</span>
          </button>
        )}
      </div>

      <div className="mx-4 grid grid-cols-4 gap-2">
        {(
          [
            ['expense', '➖', 'Expense'],
            ['income', '➕', 'Income'],
            ['transfer', '🔁', 'Transfer'],
            ['payment', '💳', 'Pay card'],
          ] as const
        ).map(([k, e, l]) => (
          <motion.button
            key={k}
            whileTap={{ scale: 0.95 }}
            onClick={() => {
              haptic()
              if (!data.accounts.length) setAcct({})
              else setTxOpen({ kind: k })
            }}
            className="rounded-[14px] bg-[var(--card,#fff)] py-3 text-center shadow-[0_1px_0_rgba(0,0,0,.04)]"
          >
            <span className="block text-[20px]"><Glyph e={e} className="mx-auto" /></span>
            <span className="text-[13px] font-semibold">{l}</span>
          </motion.button>
        ))}
      </div>

      <div className="sticky top-[calc(env(safe-area-inset-top)+44px)] z-20 bg-[var(--page,#f2f2f7)] px-4 py-2 lg:top-0">
        <div className="flex gap-0.5 rounded-full bg-black/[.06] p-1">
          {MONEY_TABS.map((x) => (
            <button
              key={x.id}
              onClick={() => {
                haptic(5)
                setTab(x.id)
              }}
              className={`relative flex-1 rounded-full px-1 py-1.5 text-[13px] font-semibold whitespace-nowrap ${tab === x.id ? 'text-[var(--label)]' : 'text-[var(--label-2)]'}`}
            >
              {tab === x.id && <motion.span layoutId="money-tab" className="absolute inset-0 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,.12)]" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
              <span className="relative">
                {x.label}
                {x.id === 'dues' && duesAlert > 0 && <span className="ml-1 inline-grid size-[18px] place-items-center rounded-full bg-[#ff3b30] text-[11px] text-white">{duesAlert}</span>}
              </span>
            </button>
          ))}
        </div>
      </div>

      {tab === 'overview' && (
        <>
      <Section
        title="Accounts"
        action={
          <button onClick={() => setAcct({})} className="text-[17px] text-[#007aff]">
            Add
          </button>
        }
        footer={undefined}
      >
        {data.accounts.length ? (
          <div className="divide-y divide-black/[.06]">
            {data.accounts.filter((a) => a.kind !== 'loan').map((a) => {
              const b = balanceOf(a, data.txs)
              const credit = isOwed(a.kind)
              return (
                <button key={a.id} onClick={() => setAcct({ a })} className="flex w-full items-center gap-3 px-4 py-2 text-left active:bg-black/[.04]">
                  <span className="grid size-[30px] shrink-0 place-items-center rounded-[8px] text-[16px]" style={{ background: `${a.color}22` }}>
                    <Glyph e={KIND_LOOK[a.kind].emoji} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] leading-tight">
                      {a.name}
                      {a.main && <span className="ml-1.5 rounded-full bg-[#34c759]/15 px-1.5 py-0.5 align-middle text-[10px] font-semibold text-[#248a3d]">MAIN</span>}
                    </span>
                    <span className="block truncate text-[12px] text-[var(--label-2)]">
                      {KIND_LOOK[a.kind].label}
                      {a.kind === 'credit' && a.limit ? ` · ${peso(Math.max(0, a.limit - b))} available` : ''}
                      {a.kind === 'credit' && a.dueDay && b > 0 ? ` · pay by ${dueLabel(a.dueDay)}` : ''}
                      {a.cashback ? ` · ${a.cashback}% back` : ''}
                      {(() => {
                        const i = interestOf(a, b)
                        return a.interest && i ? ` · ≈${peso(Math.round(i.day * 100) / 100)}/day interest` : ''
                      })()}
                      {a.kind === 'loan' && a.monthly ? ` · ${peso(a.monthly)}/mo${b > 0 && a.monthly ? ` · ~${Math.ceil(b / a.monthly)} months left` : ''}` : ''}
                      {a.kind === 'loan' && b <= 0 ? ' · Paid off ' : ''}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block text-[17px] font-semibold tabular-nums" style={{ color: credit ? (b > 0 ? '#ff3b30' : 'var(--label)') : b < 0 ? '#ff3b30' : 'var(--label)' }}>
                      {peso(b)}
                    </span>
                    {credit && <span className="text-[12px] text-[var(--label-2)]">{a.kind === 'loan' ? 'left' : 'owed'}</span>}
                  </span>
                </button>
              )
            })}
            {data.accounts.filter((a) => a.kind === 'credit').map((a) => (
              <div key={`bd-${a.id}`} className="px-4 pb-3">
                <InstallmentBreakdown a={a} data={data} stmt={statements[a.id]} onAdd={() => setTxOpen({ kind: 'expense', account: a.id, category: 'shopping', note: '' })} />
                {statements[a.id]?.statement_date && <PendingCharges a={a} data={data} stmt={statements[a.id]} onAdd={() => setTxOpen({ kind: 'expense', account: a.id, category: 'shopping', note: '' })} onOpen={(x) => setEditTx(x)} />}
                <button onClick={() => onStatement(a)} className="mt-2 w-full rounded-[12px] bg-black/[.035] px-3 py-2.5 text-left text-[14px]">
                  <Glyph e="📄" /> <span className="font-semibold">{statements[a.id] ? `${a.name} statement` : `Upload ${a.name} statement (PDF)`}</span> <span className="text-[var(--label-2)]">· {readingStatement === a.id ? 'reading…' : statements[a.id] ? `due ${statements[a.id].due_date ? new Date(statements[a.id].due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—'} · ${peso(statements[a.id].total_due)}` : 'AI breaks it down'}</span>
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4">
            <p className="text-[16px]">Tap the banks and e-wallets you use. The first one you pick is your main account. Then tap each one to enter its balance.</p>
            <MultiPick options={COMMON_ACCOUNTS.map((x) => x.name)} cta={(n) => (n ? `Add ${n} account${n === 1 ? '' : 's'}` : 'Pick your accounts')} onDone={(names) => actions.addMany(names.map((nm, i) => ({ ...COMMON_ACCOUNTS.find((x) => x.name === nm)!, main: i === 0 && COMMON_ACCOUNTS.find((x) => x.name === nm)!.kind !== 'cash' })))} />
            <button onClick={() => setAcct({})} className="mt-2 w-full py-1.5 text-[15px] text-[#007aff]">
              Or add one at a time
            </button>
          </div>
        )}
      </Section>

      <Section title="AI money check" footer="General budgeting guidance, not financial advice. AI never sees account numbers.">
        <AiCheck analysis={analysis} analyzing={analyzing} onAnalyze={onAnalyze} signedIn={signedIn} canRun={data.accounts.length > 0} onApply={(b) => actions.saveBudgets(Object.fromEntries(b.filter((x) => x.amount > 0).map((x) => [x.category, Math.round(x.amount)])))} />
      </Section>

      <Section title="Tips for you">
        <ul className="divide-y divide-black/[.06]">
          {recos(data).slice(0, showTips ? undefined : 2).map((r) => (
            <li key={r.title} className="flex gap-3 px-4 py-3">
              <span className="grid size-[34px] shrink-0 place-items-center rounded-[9px] text-[18px]" style={{ background: r.tone === 'warn' ? '#ff3b3018' : r.tone === 'good' ? '#34c75922' : '#007aff14' }}>
                <Glyph e={r.emoji} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] leading-snug font-semibold">{r.title}</span>
                <span className="mt-0.5 block text-[14px] leading-snug text-[var(--label-2)]">{r.body}</span>
              </span>
            </li>
          ))}
        </ul>
        {recos(data).length > 2 && (
          <button onClick={() => setShowTips((s) => !s)} className="w-full border-t border-black/[.06] px-4 py-2.5 text-left text-[15px] font-semibold text-[#007aff]">
            {showTips ? 'Show fewer' : `Show all ${recos(data).length} tips`}
          </button>
        )}
      </Section>

        </>
      )}

      {tab === 'dues' && (
        <>
      <Section title="Dues summary" footer="Bills, subscriptions and loans you pay yourself this month. Parents’ and others’ payments aren’t counted.">
        <DuesSummary data={data} />
      </Section>
      <OwedToYou data={data} onOpen={(b) => setDuesTab(b.loan ? 'loans' : b.category === 'subscriptions' ? 'subs' : 'bills')} />
          <div className="mx-4 flex gap-1.5">
            {([['bills', 'Bills', billsOnly.filter(isThisMonth).length], ['subs', 'Subs', subsOnly.filter(isThisMonth).length], ['loans', 'Loans', loans.length + loanBills.filter(isThisMonth).length]] as const).map(([id, label, n]) => (
              <button key={id} onClick={() => setDuesTab(id)} className={`flex-1 rounded-[12px] px-2 py-2 text-[14px] font-semibold ${duesTab === id ? 'bg-[var(--label)] text-white' : 'bg-black/[.05]'}`}>
                {label}
                <span className="ml-1 opacity-60">{n}</span>
              </button>
            ))}
          </div>

          {duesTab === 'bills' && (
      <Section
        title="Bills"
        action={
          <button onClick={() => setBill({})} className="text-[17px] text-[#007aff]">
            Add
          </button>
        }
        footer={billsOnly.length ? 'Tap a bill to set its amount, due day or how often it repeats.' : undefined}
      >
        {billsOnly.length || subsOnly.length ? (
          <div className="divide-y divide-black/[.06]">
            {rowsByMonth(billsOnly)}
            {upcomingOccasional(data.bills).filter((x) => x.bill.category !== 'subscriptions').map(occRow)}
            {!billsOnly.length && <p className="px-4 py-3 text-[15px] text-[var(--label-2)]">No bills this month.</p>}
          </div>
        ) : (
          <div className="p-4">
            <p className="text-[16px]">Tap the bills and subscriptions you pay, then tap each one to put in the amount. You can add your own with Add.</p>
            <MultiPick options={COMMON_BILLS.map((x) => x.name)} cta={(n) => (n ? `Add ${n} bill${n === 1 ? '' : 's'}` : 'Pick your bills')} onDone={(names) => actions.addManyBills(names.map((nm) => COMMON_BILLS.find((x) => x.name === nm)!))} />
          </div>
        )}
      </Section>
          )}
          {duesTab === 'subs' && (
      <Section
        title="Subscriptions"
        action={
          <button onClick={() => setBill({ cat: 'subscriptions' })} className="text-[17px] text-[#007aff]">
            Add
          </button>
        }
        footer={subsOnly.length ? 'Tap “They paid” when a friend pays their share, even for months ahead.' : undefined}
      >
        {subsOnly.length || upcomingOccasional(data.bills).some((x) => x.bill.category === 'subscriptions') ? (
          <div className="divide-y divide-black/[.06]">
            {rowsByMonth(subsOnly)}
            {upcomingOccasional(data.bills).filter((x) => x.bill.category === 'subscriptions').map(occRow)}
          </div>
        ) : (
          <button onClick={() => setBill({ cat: 'subscriptions' })} className="w-full p-4 text-left text-[16px] text-[#007aff]">
            + Add a subscription
          </button>
        )}
      </Section>
          )}
          {duesTab === 'loans' && (
      <Section
        title="Loans"
        action={
          <button onClick={() => setAcct({ kind: 'loan' })} className="text-[17px] text-[#007aff]">
            Add
          </button>
        }
        footer={loans.length ? 'Tap a loan to see its months, who shares it and to edit it.' : undefined}
      >
        {loans.length > 0 && <LoansSummary data={data} loans={loans} />}
        {loanBills.length > 0 && (
          <div className="divide-y divide-black/[.06] border-b border-black/[.06]">
            {rowsByMonth(loanBills)}
            <p className="px-4 py-2 text-[12px] text-[var(--label-2)]">Tap a loan above and choose “Move to Loans” to track months paid and what’s left.</p>
          </div>
        )}
        {loans.length ? (
          <div className="divide-y divide-black/[.06]">
            {loans.map((a) => {
              const lp = loanProgress(a, data.txs)
              const activeParts = (a.parts ?? []).filter((pt) => partProgress(a, pt, data.txs).active)
              const done = a.parts?.length ? activeParts.length === 0 : !a.ongoing && lp.left <= 0 && !!(a.endMonth || a.term || a.opening > 0)
              const pct = lp.term ? Math.min(1, lp.paid / lp.term) : 0
              const isOpen = openLoan === a.id
              const theirs = !!a.owner && a.payer === 'owner'
              const nextAmt = a.parts?.length ? activeParts.reduce((s, pt) => s + dueFor(pt, monthKey(new Date()), pt.monthly), 0) : a.ongoing ? (ongoingSchedule(a, firstUnpaidMonth(a, data.txs))[0]?.[1] ?? 0) : dueFor(a, firstUnpaidMonth(a, data.txs), installmentPlan(a, data.txs).thisMonth || a.monthly || 0)
              return (
                <div key={a.id} className="px-4 py-3.5">
                  <div className="flex items-start gap-3">
                    <button onClick={() => setOpenLoan(isOpen ? null : a.id)} aria-expanded={isOpen} className="min-w-0 flex-1 text-left">
                      <span className="flex items-center gap-1.5 text-[17px] leading-tight font-semibold">
                        <span className="min-w-0 truncate">{a.name}</span>
                        <ChevronDown className={`size-4 shrink-0 text-[var(--label-3,#c7c7cc)] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                      </span>
                      {(a.owner || a.ongoing || a.share?.length || a.parts?.length) && (
                        <span className="mt-1 flex flex-wrap gap-1">
                          {a.owner && <span className="rounded-full bg-[#af52de]/12 px-1.5 py-0.5 text-[11px] leading-none font-semibold whitespace-nowrap text-[#8944ab]">{a.owner.toUpperCase()}’S · {theirs ? `${a.owner.toUpperCase()} PAYS` : 'YOU PAY'}</span>}
                          {a.ongoing && <span className="rounded-full bg-[#ee4d2d]/10 px-1.5 py-0.5 text-[11px] leading-none font-semibold whitespace-nowrap text-[#c63d22]">ONGOING</span>}
                          {a.parts?.length ? <span className="rounded-full bg-black/[.06] px-1.5 py-0.5 text-[11px] leading-none font-semibold whitespace-nowrap text-[var(--label-2)]">{activeParts.length} LOAN{activeParts.length === 1 ? '' : 'S'}</span> : null}
                          {a.share?.length ? <span className="rounded-full bg-[#34c759]/12 px-1.5 py-0.5 text-[11px] leading-none font-semibold whitespace-nowrap text-[#248a3d]">SHARED</span> : null}
                        </span>
                      )}
                      <span className="mt-1 block text-[14px] tabular-nums">
                        {done ? (
                          <span className="font-semibold text-[#248a3d]">Paid off</span>
                        ) : lp.paidThisMonth && !a.parts?.length ? (
                          <span className="text-[#248a3d]">Paid this month{a.dueDay ? <span className="text-[var(--label-2)]"> · next due {dueLabel(a.dueDay, 1)}</span> : null}</span>
                        ) : (
                          <>
                            <span className="text-[var(--label-2)]">{a.parts?.length ? 'This month ' : 'Next '}</span>
                            <span className="font-semibold">{peso(nextAmt)}</span>
                            {!a.parts?.length && a.dueDay ? <span className="text-[var(--label-2)]"> · due {dueLabel(a.dueDay, a.dueDay < new Date().getDate() && lp.unpaid === 0 ? 1 : 0)}</span> : null}
                          </>
                        )}
                      </span>
                      {!a.parts?.length && lp.unpaid > 0 && !done && <span className="block text-[13px] font-semibold text-[#ff3b30]">{lp.unpaid} month{lp.unpaid > 1 ? 's' : ''} unpaid</span>}
                    </button>
                    {!done && (
                      <span className="shrink-0 text-right">
                        <span className="block text-[17px] font-semibold tabular-nums">{peso(Math.max(0, lp.left))}</span>
                        <span className="block text-[12px] text-[var(--label-2)]">{a.ongoing ? 'coming up' : a.limit ? 'owed' : 'left'}</span>
                      </span>
                    )}
                  </div>
                  {!a.parts?.length && !a.ongoing && lp.term > 0 && (
                    <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-black/[.06]">
                      <motion.div className="h-full rounded-full" style={{ background: done ? '#ff9f0a' : GREEN }} initial={{ width: 0 }} animate={{ width: `${pct * 100}%` }} />
                    </div>
                  )}
                  <div className="mt-2 flex min-h-[32px] items-center justify-between gap-2">
                    <span className="min-w-0 text-[13px] text-[var(--label-2)] tabular-nums">
                      {!a.parts?.length && !a.ongoing && lp.term > 0
                        ? `${lp.paid}/${lp.term} paid${lp.endDate ? ` · ends ${lp.endDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}` : ''}`
                        : a.limit
                          ? `${peso(Math.max(0, a.limit - Math.max(0, lp.left)))} available of ${peso(a.limit)}`
                          : ''}
                    </span>
                    {!a.parts?.length && !done && !lp.paidThisMonth && theirs && (
                      <AskPaid onYes={() => actions.addTx({ kind: 'payment', amount: thisDue(a) || a.monthly || 0, account: '', to: a.id, category: 'loans', note: `${a.name} (paid by ${a.owner})`, at: Date.now(), covered: true })} />
                    )}
                    {!a.parts?.length && !done && !lp.paidThisMonth && !theirs && (
                      <motion.button
                        whileTap={{ scale: 0.94 }}
                        onClick={() => (data.accounts.some((x) => !isOwed(x.kind)) ? setTxOpen({ kind: 'payment', bill: { id: `loanbill-${a.id}`, name: a.name, amount: thisDue(a), dueDay: a.dueDay ?? 0, category: 'loans', loan: a.id }, amount: thisDue(a) || undefined, to: a.id, note: `${a.name} payment` }) : setAcct({}))}
                        className="shrink-0 rounded-full px-3.5 py-1.5 text-[15px] font-semibold text-white"
                        style={{ background: BLUE }}
                      >
                        Pay
                      </motion.button>
                    )}
                    {!a.parts?.length && !done && lp.paidThisMonth && <span className="shrink-0 text-[14px] font-semibold text-[#248a3d]">Paid <Glyph e="✓" /></span>}
                  </div>
                  {(isOpen || !!a.parts?.length) && (
                    <div className={isOpen ? 'mt-1' : ''}>
                      {a.parts?.length ? (
                        <LoanParts a={a} txs={data.txs} onPay={(pt) => { const bill = { id: partBillId(a, pt), name: `${a.name} · ${pt.name}`, amount: dueFor(pt, monthKey(new Date()), pt.monthly), dueDay: pt.dueDay, category: 'loans', loan: a.id }; if (a.owner && a.payer === 'owner') actions.addTx({ kind: 'payment', amount: bill.amount, account: '', to: a.id, category: 'loans', note: `${bill.name} (paid by ${a.owner})`, at: Date.now(), covered: true, bill: bill.id }); else setTxOpen({ kind: 'payment', bill, amount: bill.amount, to: a.id, note: `${bill.name} payment` }) }} onLogMonth={(pt, m, amt) => actions.saveAccount({ ...a, parts: a.parts!.map((x) => (x.id === pt.id ? { ...x, months: setMonth(x.months, m, amt) } : x)) }, a.id)} />
                      ) : (
                        !done && <MonthAmount ongoing={!!a.ongoing} from={firstUnpaidMonth(a, data.txs)} months={a.months} until={a.ongoing ? a.billsUntil : a.endMonth} onUntil={(u) => actions.saveAccount({ ...a, billsUntil: u }, a.id)} usual={installmentPlan(a, data.txs).thisMonth || a.monthly || 0} onLog={(m, amt) => actions.saveAccount({ ...a, months: setMonth(a.months, m, amt) }, a.id)} />
                      )}
                      {isOpen && (
                        <>
                          {!a.parts?.length && a.share?.length ? <ShareRow b={loanShareBill(a)} data={data} actions={actions} /> : null}
                          <InstallmentBreakdown a={a} data={data} onAdd={() => setTxOpen({ kind: 'expense', account: a.id, category: 'shopping', note: '' })} />
                          <button onClick={() => setAcct({ a })} className="mt-2.5 text-[15px] font-semibold text-[#007aff]">
                            Edit loan
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        ) : loanBills.length ? null : (
          <button onClick={() => setAcct({ kind: 'loan' })} className="w-full p-4 text-left text-[16px] text-[#007aff]">
            + Add a loan
          </button>
        )}
      </Section>
          )}
        </>
      )}

      {tab === 'income' && (
      <Section
        title="Income this month"
        action={
          <button onClick={() => setIncomeSheet({})} className="text-[17px] text-[#007aff]">
            Add
          </button>
        }
        footer={paydays.length ? incomeLine(data.bills) : 'Your salary, freelance clients and other regular income.'}
      >
        {pendingCb.map(({ a, p }) =>
          p ? (
            <div key={a.id} className="flex items-center gap-3 border-b border-black/[.06] px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] leading-tight"><Glyph e="💸" /> {a.name} cashback</span>
                <span className="text-[13px] text-[var(--label-2)]">
                  {p.next ? `Credited ${p.next.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : 'Pending'} · grows {a.cashback}% with every purchase
                </span>
              </span>
              <span className="text-[16px] tabular-nums text-[#248a3d]">{peso(p.pending, true)}</span>
              {p.pending > 0 && (
                <motion.button whileTap={{ scale: 0.94 }} onClick={() => setTxOpen({ kind: 'income', billKey: `cashback-${a.id}`, amount: p.pending, account: a.id, note: `${a.name} cashback`, category: 'cashback' })} className="rounded-full px-3 py-1.5 text-[14px] font-semibold text-white" style={{ background: GREEN }}>
                  Received
                </motion.button>
              )}
            </div>
          ) : null,
        )}
        {paydays.length ? (
          <div className="divide-y divide-black/[.06]">
            {paydays.map((p) => (
              <div key={p.key} className="flex items-center gap-3 px-4 py-3">
                <button onClick={() => setIncomeSheet({ b: p.bill })} className="min-w-0 flex-1 text-left">
                  <span className="block text-[17px] leading-tight">
                    <Glyph e={catOf(p.bill.category).emoji} /> {p.bill.name}
                  </span>
                  <span className="text-[13px]" style={{ color: p.received ? GREEN : p.daysLeft < 0 ? '#ff9500' : 'var(--label-2)' }}>
                    {(() => {
                      const when = p.bill.weekday != null ? `${new Date(new Date().getFullYear(), new Date().getMonth(), p.day).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}${p.bill.orNextDay ? ` or ${WEEKDAYS[(p.bill.weekday + 1) % 7].slice(0, 3)}` : ''}` : dueLabel(p.day)
                      return p.received ? `${when} · Received ` : p.daysLeft < (p.bill.orNextDay ? -1 : 0) ? `${when} · not marked yet` : p.daysLeft <= 0 ? `Payday ${p.daysLeft === 0 ? 'today' : 'window'} · ${when}` : `${when} · in ${p.daysLeft} day${p.daysLeft === 1 ? '' : 's'}`
                    })()}
                  </span>
                </button>
                <span className="text-right text-[16px] tabular-nums text-[#248a3d]">
                  {p.bill.currency === 'USD' ? `+$${p.bill.amount.toLocaleString('en-US')}` : peso(p.bill.amount, true)}
                  {p.bill.currency === 'USD' && fx.rate > 0 && <span className="block text-[12px] text-[var(--label-2)]">≈ {peso(billPhp(p.bill))}</span>}
                </span>
                {!p.received && (
                  <motion.button whileTap={{ scale: 0.94 }} onClick={() => (data.accounts.length ? setTxOpen({ kind: 'income', billKey: p.key, amount: p.bill.amount, account: p.bill.account, note: p.bill.name, category: p.bill.category, usd: p.bill.currency === 'USD' }) : setAcct({}))} className="rounded-full px-3 py-1.5 text-[14px] font-semibold text-white" style={{ background: GREEN }}>
                    Received
                  </motion.button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <button onClick={() => setIncomeSheet({})} className="w-full p-4 text-left text-[16px] text-[#007aff]">
            + Add income
          </button>
        )}
      </Section>
      )}

      {tab === 'goals' && (
      <Section
        title="Saving for"
        action={
          <button onClick={() => setGoalSheet({})} className="text-[17px] text-[#007aff]">
            Add
          </button>
        }
        footer={data.goals.length ? 'Tap a goal to edit it. “+ Add” records money you set aside.' : undefined}
      >
        {data.goals.length ? (
          <div className="divide-y divide-black/[.06]">
            {data.goals.map((g) => {
              const pct = g.target ? Math.min(1, g.saved / g.target) : 0
              const pace = goalPace(g)
              const done = g.saved >= g.target
              return (
                <div key={g.id} className="px-4 py-3.5">
                  <div className="flex items-center gap-3">
                    <button onClick={() => setGoalSheet({ g })} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                      <span className="text-[26px]"><Glyph e={g.emoji} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[17px] leading-tight">{g.name}</span>
                        <span className="text-[13px] text-[var(--label-2)] tabular-nums">
                          {peso(g.saved)} of {peso(g.target)}
                          {g.by ? ` · by ${new Date(g.by).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}` : ''}
                        </span>
                      </span>
                    </button>
                    {!done && (
                      <motion.button whileTap={{ scale: 0.94 }} onClick={() => setAddTo(g)} className="rounded-full px-3.5 py-1.5 text-[15px] font-semibold text-white" style={{ background: GREEN }}>
                        + Add
                      </motion.button>
                    )}
                  </div>
                  <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-black/[.06]">
                    <motion.div className="h-full rounded-full" style={{ background: done ? '#ff9f0a' : GREEN }} initial={{ width: 0 }} animate={{ width: `${pct * 100}%` }} />
                  </div>
                  <p className="mt-1.5 text-[13px] text-[var(--label-2)]">
                    {done ? 'Goal reached! ' : pace.perWeek ? `${Math.round(pct * 100)}% · save about ${peso(pace.perWeek)} a week (each payday) to make it` : `${Math.round(pct * 100)}% · ${peso(pace.left)} to go`}
                  </p>
                </div>
              )
            })}
          </div>
        ) : (
          <button onClick={() => setGoalSheet({})} className="w-full p-4 text-left text-[16px] text-[#007aff]">
            + Add something you’re saving for
          </button>
        )}
      </Section>
      )}

      {tab === 'spending' && (
        <>
      <Section
        title={`${monthName} spending`}
        action={
          <button onClick={() => setBudgetOpen(true)} className="text-[17px] text-[#007aff]">
            Budgets
          </button>
        }
        footer={[sum.earned ? `Income this month: ${peso(sum.earned)}` : '', sum.others ? `${peso(sum.others)} spent for others isn’t counted here.` : ''].filter(Boolean).join(' ') || undefined}
      >
        {sum.spent === 0 && !budgetCats.length ? (
          <p className="p-4 text-[15px] text-[var(--label-2)]">No spending logged this month yet. Set monthly budgets per category with “Budgets”.</p>
        ) : (
          <div className="space-y-3 p-4">
            {[...new Set([...budgetCats.map(([c]) => c), ...Object.keys(sum.byCat)])]
              .sort((a, b) => (sum.byCat[b] ?? 0) - (sum.byCat[a] ?? 0))
              .map((c) => {
                const spent = sum.byCat[c] ?? 0
                const cap = data.budgets[c] ?? 0
                const over = cap > 0 && spent > cap
                const pct = cap > 0 ? Math.min(1, spent / cap) : sum.spent ? spent / sum.spent : 0
                return (
                  <div key={c}>
                    <div className="flex items-baseline justify-between text-[15px]">
                      <span>
                        <Glyph e={catOf(c).emoji} /> {catOf(c).label}
                      </span>
                      <span className="tabular-nums" style={{ color: over ? '#ff3b30' : 'var(--label)' }}>
                        {peso(spent)}
                        {cap > 0 && <span className="text-[var(--label-2)]"> / {peso(cap)}</span>}
                      </span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-black/[.06]">
                      <motion.div className="h-full rounded-full" style={{ background: over ? '#ff3b30' : cap && pct > 0.8 ? '#ff9500' : GREEN }} initial={{ width: 0 }} animate={{ width: `${pct * 100}%` }} />
                    </div>
                    {over && <p className="mt-0.5 text-[12px] text-[#ff3b30]">Over budget by {peso(spent - cap)}</p>}
                  </div>
                )
              })}
          </div>
        )}
      </Section>

      <Section title="Recent" footer="Tap one to add a note or mark it as not yours. Tap the trash to delete a wrong entry.">
        {byDay.length ? (
          <div>
            {byDay.map((g) => (
              <div key={g.day}>
                <p className="bg-black/[.03] px-4 py-1.5 text-[13px] font-semibold text-[var(--label-2)]">{g.day}</p>
                {g.list.map((x) => {
                  const sign = x.kind === 'income' ? 1 : x.kind === 'expense' ? -1 : 0
                  return (
                    <div key={x.id} className="flex items-center gap-3 border-b border-black/[.05] px-4 py-2.5">
                      <span className="text-[20px]"><Glyph e={x.kind === 'transfer' ? '🔁' : x.kind === 'payment' ? '💳' : catOf(x.category).emoji} /></span>
                      <button onClick={() => setEditTx(x)} className="min-w-0 flex-1 text-left">
                        <span className="block truncate text-[16px]">{x.note || (x.kind === 'transfer' ? 'Transfer' : x.kind === 'payment' ? 'Card payment' : catOf(x.category).label)}</span>
                        {x.memo && <span className="block truncate text-[13px] text-[var(--label)]">{x.memo}</span>}
                        <span className="block text-[13px] text-[var(--label-2)]">{x.forWho ? `For ${x.forWho} · not your spending` : x.covered ? 'Paid by parents · not counted' : x.kind === 'transfer' || x.kind === 'payment' ? `${name(x.account)} → ${name(x.to)}` : name(x.account)}</span>
                      </button>
                      <span className="tabular-nums text-[16px] font-semibold" style={{ color: x.covered || x.forWho ? 'var(--label-2)' : sign > 0 ? GREEN : 'var(--label)' }}>
                        {sign ? peso(sign * x.amount, true) : peso(x.amount)}
                      </span>
                      <button aria-label="Delete" onClick={() => actions.deleteTx(x.id)} className="grid size-8 place-items-center rounded-full text-[var(--label-2)] active:bg-black/[.06]">
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        ) : (
          <p className="p-4 text-[15px] text-[var(--label-2)]">Nothing logged yet.</p>
        )}
      </Section>

      <Section title="Automatic logging" footer="Uses an iPhone Shortcut, like your steps.">
        <button onClick={onAutomate} className="w-full p-4 text-left">
          <span className="block text-[16px]"><Glyph e="🤖" /> Log spending from bank & GCash texts</span>
          <span className="text-[14px] text-[var(--label-2)]">How to set it up</span>
        </button>
      </Section>
        </>
      )}

      <input
        ref={fileRef}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f && pickFor) {
            onReadStatement(f, pickFor)
            setStmtFor(pickFor)
          }
          e.target.value = ''
        }}
      />
      <StatementSheet
        a={stmtFor}
        s={stmtFor ? statements[stmtFor.id] : undefined}
        reading={!!stmtFor && readingStatement === stmtFor.id}
        data={data}
        onClose={() => setStmtFor(null)}
        onNew={() => {
          if (!stmtFor) return
          setPickFor(stmtFor)
          fileRef.current?.click()
        }}
        onImport={(lines, upd) => {
          if (stmtFor && statements[stmtFor.id]) onImportStatement(stmtFor, lines, upd, statements[stmtFor.id])
        }}
      />
      <TxSheet fx={fx} open={!!txOpen} init={txOpen} data={data} onClose={() => setTxOpen(null)} onSave={(t) => { actions.addTx(t); setTxOpen(null) }} />
      <TxNoteSheet tx={editTx} onClose={() => setEditTx(null)} onSave={(patch) => { if (editTx) actions.updateTx(editTx.id, patch); setEditTx(null) }} />
      <AccountSheet txs={data.txs} open={!!acct} a={acct?.a} presetKind={acct?.kind} onClose={() => setAcct(null)} onSave={(a) => { actions.saveAccount(a, acct?.a?.id); setAcct(null) }} onDelete={acct?.a ? () => { actions.deleteAccount(acct.a!.id); setAcct(null) } : undefined} />
      <BillSheet onConvert={bill?.b && isLoanLike(bill.b) ? () => { const b = bill.b!; actions.saveAccount({ name: b.name, kind: 'loan', color: '#ee4d2d', opening: 0, monthly: b.amount || undefined, dueDay: b.dueDay || undefined }); actions.deleteBill(b.id); setBill(null); setTab('dues'); setDuesTab('loans') } : undefined} open={!!bill} b={bill?.b} presetCat={bill?.cat} onClose={() => setBill(null)} onSave={(b) => { actions.saveBill(b, bill?.b?.id); setBill(null) }} onDelete={bill?.b ? () => { actions.deleteBill(bill.b!.id); setBill(null) } : undefined} />
      <IncomeSheet fx={fx} open={!!incomeSheet} b={incomeSheet?.b} accounts={data.accounts} onClose={() => setIncomeSheet(null)} onSave={(b) => { actions.saveBill(b, incomeSheet?.b?.id); setIncomeSheet(null) }} onDelete={incomeSheet?.b ? () => { actions.deleteBill(incomeSheet.b!.id); setIncomeSheet(null) } : undefined} />
      <GoalSheet open={!!goalSheet} g={goalSheet?.g} onClose={() => setGoalSheet(null)} onSave={(g) => { actions.saveGoal(g, goalSheet?.g?.id); setGoalSheet(null) }} onDelete={goalSheet?.g ? () => { actions.deleteGoal(goalSheet.g!.id); setGoalSheet(null) } : undefined} />
      <AddToGoalSheet g={addTo} onClose={() => setAddTo(null)} onSave={(amt) => { if (addTo) actions.saveGoal({ ...addTo, saved: Math.round((addTo.saved + amt) * 100) / 100 }, addTo.id); setAddTo(null) }} />
      <BudgetSheet open={budgetOpen} budgets={data.budgets} onClose={() => setBudgetOpen(false)} onSave={(b) => { actions.saveBudgets(b); setBudgetOpen(false) }} />
    </div>
  )
}

function StatementSheet({ a, s, reading, data, onClose, onNew, onImport }: { a: Account | null; s?: StatementReading; reading: boolean; data: MoneyData; onClose: () => void; onNew: () => void; onImport: (lines: StatementTx[], updateCard: boolean) => void }) {
  const [pick, setPick] = useState<Record<number, boolean>>({})
  const [upd, setUpd] = useState(true)
  useEffect(() => {
    if (s && a) setPick(Object.fromEntries(s.transactions.map((l, i) => [i, !alreadyLogged(l, a.id, data.txs)])))
  }, [s, a]) // eslint-disable-line react-hooks/exhaustive-deps
  const fmtD = (d: string) => (d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—')
  const byCat: Record<string, number> = {}
  for (const l of s?.transactions ?? []) if (l.type === 'purchase' || l.type === 'installment') byCat[l.category] = (byCat[l.category] ?? 0) + l.amount
  const catTotal = Object.values(byCat).reduce((x, y) => x + y, 0)
  const chosen = s ? s.transactions.filter((_, i) => pick[i]) : []
  return (
    <BottomSheet open={!!a} onOpenChange={(o) => !o && onClose()} snapPoints={[0.94]} className="ios-sheet lg:max-w-[560px]" title={a ? `${a.name} statement` : ''} description="Read by AI. The PDF isn’t saved, only the breakdown.">
      <div className="space-y-4 pb-10">
        {reading ? (
          <div className="flex items-center gap-3 py-8">
            <span className="size-6 animate-spin rounded-full border-2 border-[#34c759] border-t-transparent" />
            <span className="text-[16px]">AI is reading your statement… this takes about 30 seconds.</span>
          </div>
        ) : !s ? (
          <p className="py-6 text-[15px] text-[var(--label-2)]">No statement yet.</p>
        ) : !s.readable ? (
          <div className="space-y-3 py-4">
            <p className="text-[16px]">That didn’t look like a statement AI could read.</p>
            <button onClick={onNew} className="text-[16px] font-semibold text-[#007aff]">Try another PDF</button>
          </div>
        ) : (
          <>
            <div className="rounded-[18px] p-4 text-white" style={{ background: 'linear-gradient(135deg,#ff6a00,#c2410c)' }}>
              <p className="text-[13px] opacity-85">Total due {s.due_date ? `by ${fmtD(s.due_date)}` : ''}</p>
              <p className="text-[32px] leading-tight font-bold tabular-nums">{peso(s.total_due)}</p>
              <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[13px]">
                <span><span className="opacity-80">Minimum due</span><br /><b className="tabular-nums">{peso(s.minimum_due)}</b></span>
                <span><span className="opacity-80">New charges</span><br /><b className="tabular-nums">{peso(s.new_charges)}</b></span>
                {s.credit_limit > 0 && <span><span className="opacity-80">Credit limit</span><br /><b className="tabular-nums">{peso(s.credit_limit)}</b></span>}
                {s.cashback > 0 && <span><span className="opacity-80">Cashback</span><br /><b className="tabular-nums">{peso(s.cashback)}</b></span>}
                {s.fees_interest > 0 && <span><span className="opacity-80">Fees & interest</span><br /><b className="tabular-nums">{peso(s.fees_interest)}</b></span>}
                <span><span className="opacity-80">Statement date</span><br /><b>{fmtD(s.statement_date)}</b></span>
              </div>
            </div>
            <p className="text-[15px] leading-snug">{s.summary}</p>
            {catTotal > 0 && (
              <div className="rounded-[14px] bg-black/[.035] p-3.5">
                <p className="mb-2 text-[13px] font-semibold text-[var(--label-2)] uppercase">Where it went</p>
                <div className="space-y-2">
                  {Object.entries(byCat).sort((x, y) => y[1] - x[1]).map(([c, v]) => (
                    <div key={c}>
                      <div className="flex justify-between text-[14px]">
                        <span><Glyph e={catOf(c).emoji} /> {catOf(c).label}</span>
                        <span className="tabular-nums">{peso(v)} <span className="text-[var(--label-2)]">· {Math.round((v / catTotal) * 100)}%</span></span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-black/[.06]">
                        <div className="h-full rounded-full bg-[#ff6a00]" style={{ width: `${(v / catTotal) * 100}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {(s.insights.length > 0 || s.tips.length > 0) && (
              <ul className="space-y-1.5">
                {s.insights.map((x) => <li key={x} className="text-[14px] leading-snug"><Glyph e="💡" /> {x}</li>)}
                {s.tips.map((x) => <li key={x} className="text-[14px] leading-snug"><Glyph e="✅" /> {x}</li>)}
              </ul>
            )}
            <div>
              <p className="mb-1 text-[13px] font-semibold text-[var(--label-2)] uppercase">Transactions · tick the ones to add</p>
              <div className="divide-y divide-black/[.06] rounded-[14px] bg-black/[.03]">
                {s.transactions.map((l, i) => {
                  const logged = a ? alreadyLogged(l, a.id, data.txs) : false
                  const credit = l.type === 'payment' || l.type === 'refund' || l.type === 'cashback'
                  return (
                    <label key={i} className="flex items-center gap-2.5 px-3 py-2">
                      <input type="checkbox" checked={!!pick[i]} onChange={(e) => setPick({ ...pick, [i]: e.target.checked })} className="size-5 accent-[#34c759]" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px]">{l.description}</span>
                        <span className="text-[12px] text-[var(--label-2)]">
                          {fmtD(l.date)} · {credit ? l.type : catOf(l.category).label}
                          {l.installment_total > 1 ? ` · ${l.installment_current}/${l.installment_total}` : ''}
                          {logged ? ' · already in app' : ''}
                        </span>
                      </span>
                      <span className="text-[14px] font-semibold tabular-nums" style={{ color: credit ? GREEN : 'var(--label)' }}>{credit ? '+' : ''}{peso(l.amount)}</span>
                    </label>
                  )
                })}
              </div>
            </div>
            <label className="flex items-center justify-between rounded-[12px] bg-black/[.04] px-3.5 py-3">
              <span className="text-[15px]">Update card’s due day{s.credit_limit ? ' and limit' : ''} from this statement</span>
              <input type="checkbox" checked={upd} onChange={(e) => setUpd(e.target.checked)} className="size-6 accent-[#34c759]" />
            </label>
            <motion.button whileTap={{ scale: 0.97 }} onClick={() => { onImport(chosen, upd); onClose() }} className="w-full rounded-[12px] py-3.5 text-[17px] font-semibold text-white" style={{ background: GREEN }}>
              {chosen.length ? `Add ${chosen.length} to the app` : upd ? 'Update card' : 'Done'}
            </motion.button>
            <button onClick={onNew} className="w-full py-1 text-[15px] text-[#007aff]">Upload a newer statement</button>
          </>
        )}
      </div>
    </BottomSheet>
  )
}

function InstallmentBreakdown({ a, data, onAdd, stmt }: { a: Account; data: MoneyData; onAdd: () => void; stmt?: StatementReading }) {
  const [open, setOpen] = useState(false)
  const plan = installmentPlan(a, data.txs)
  const payLater = a.kind === 'credit' || !!a.limit || /paylater/i.test(a.name)
  if (!payLater) return null
  // Loans set up month by month (start month, months to pay or monthly amounts) don't use the purchase breakdown.
  if (!plan.items.length && (a.term || a.endMonth || a.startMonth || Object.keys(a.months ?? {}).length)) return null
  const active = plan.items.filter((i) => i.active)
  const fmtM = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', year: d.getFullYear() !== new Date().getFullYear() ? '2-digit' : undefined })
  // A purchase on the scanned statement is due on the statement's due date; later ones on the next one.
  const stmtEnd = stmt?.statement_date ? new Date(stmt.statement_date + 'T23:59').getTime() : 0
  const stmtDue = stmt?.due_date ? new Date(stmt.due_date + 'T12:00') : null
  const dueOf = (i: (typeof plan.items)[number]) => {
    if (stmtDue && stmtEnd && i.tx.at <= stmtEnd) return stmtDue.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    if (stmtDue && stmtEnd) return new Date(stmtDue.getFullYear(), stmtDue.getMonth() + 1, stmtDue.getDate()).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    return i.end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }
  return (
    <div className="mt-2.5 rounded-[12px] bg-black/[.035]">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between px-3 py-2.5 text-left">
        <span className="text-[14px]">
          <span className="font-semibold">Breakdown</span>{' '}
          <span className="text-[var(--label-2)]">
            {(() => {
              // With a statement, its total is the real amount to pay (it already counts payments, credits and your previous balance).
              const due = stmt?.due_date ? new Date(stmt.due_date + 'T23:59') : null
              if (stmt && stmt.total_due > 0 && due && due >= new Date(Date.now() - 86400000)) {
                const after = data.txs.filter((t) => t.to === a.id && t.kind === 'payment' && stmt.statement_date && t.at > new Date(stmt.statement_date + 'T23:59').getTime()).reduce((s, t) => s + t.amount, 0)
                const left = Math.max(0, Math.round((stmt.total_due - after) * 100) / 100)
                return `· statement ${peso(left)} to pay by ${due.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}${after ? ` (${peso(after)} paid)` : ''}`
              }
              const multi = active.some((i) => i.n > 1)
              return `· ${active.length} unpaid · ${peso(plan.remaining)} to go${multi ? ` · ${peso(plan.thisMonth)}/mo` : ''}`
            })()}
          </span>
        </span>
        <ChevronDown className={`size-4 text-[var(--label-2)] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="border-t border-black/[.06] px-3 pt-1 pb-2.5">
          {plan.items.length === 0 && <p className="py-2 text-[13px] text-[var(--label-2)]">No purchases yet. Log each purchase on it with how many months you’re paying it over (straight or installment).</p>}
          {plan.items.map((i) => (
            <div key={i.tx.id} className={`flex items-center gap-2 py-2 ${i.active ? '' : 'opacity-50'}`}>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px]">{i.tx.note || catOf(i.tx.category).label}</span>
                <span className="text-[12px] text-[var(--label-2)] tabular-nums">
                  {peso(i.tx.amount)} · {i.n > 1 ? `${i.done}/${i.n} paid · ends ${fmtM(i.end)}` : i.active ? `due ${dueOf(i)}` : 'paid'}
                </span>
              </span>
              <span className="text-[14px] font-semibold tabular-nums">{i.active ? (i.n > 1 ? `${peso(i.monthly)}/mo` : peso(i.monthly)) : 'Done '}</span>
            </div>
          ))}
          <button onClick={onAdd} className="mt-1 text-[14px] font-semibold text-[#007aff]">
            + Add a purchase
          </button>
        </div>
      )}
    </div>
  )
}

function DuesSummary({ data }: { data: MoneyData }) {
  const [period, setPeriod] = useState<'month' | 'next' | 'year'>('month')
  const now = new Date()
  const ownerPays = new Set(data.accounts.filter((a) => a.owner && a.payer === 'owner').map((a) => a.id))
  // This month only: a card bill due in January (e.g. Jan 4) belongs to next month.
  const items = billStatus(data.bills, data.txs, now, data.accounts).filter((s) => !s.nextMonth && !s.bill.parents && s.bill.amount > 0 && !(s.bill.loan && ownerPays.has(s.bill.loan)) && (!s.dueAt || monthKey(s.dueAt) === monthKey(now)))
  // Next month: the same bills as they'll be due then (loans use that month's amount; a card uses its current statement if it's due then).
  const nextDate = new Date(now.getFullYear(), now.getMonth() + 1, 1, 12)
  const nextItems = billStatus(data.bills, data.txs, nextDate, data.accounts).filter((s) => !s.bill.parents && s.bill.amount > 0 && !(s.bill.loan && ownerPays.has(s.bill.loan)) && (!s.dueAt || monthKey(s.dueAt) === monthKey(nextDate)))
  const isLoan = (b: Bill) => b.id.startsWith('loanbill-') || b.category === 'loans' || /loan|paylater/i.test(b.name)
  const isSub = (b: Bill) => b.category === 'subscriptions' && !isLoan(b)

  // Next 12 months: what you'll actually pay from now on, counted the same way for everything.
  const y = now.getFullYear()
  const thisMonth = monthKey(now)
  const windowEnd = monthKey(new Date(y, now.getMonth() + 11, 1))
  const paidNow = new Set(items.filter((s) => s.paid).map((s) => s.bill.id))
  const yearItems: { b: Bill; amount: number }[] = []
  for (const b of data.bills) {
    if (b.kind === 'income' || b.parents || !b.amount || b.loan) continue
    if (b.loan && ownerPays.has(b.loan)) continue
    let n: number
    if (b.id.startsWith('cardbill-')) n = paidNow.has(b.id) ? 0 : 1 // a card's balance to pay, once, not every month
    else if (b.repeat === 'yearly') n = 1
    else if (b.repeat === 'once') {
      const k = b.dueYear && b.dueMonth ? `${b.dueYear}-${String(b.dueMonth).padStart(2, '0')}` : thisMonth
      n = k >= thisMonth && k <= windowEnd && !paidNow.has(b.id) ? 1 : 0
    } else n = 12
    if (n) yearItems.push({ b, amount: b.amount * n })
  }
  // Credit cards: the balance to pay, counted once (it's made from the card, not saved as a bill).
  for (const s of billStatus(data.bills, data.txs, now, data.accounts)) if (s.bill.id.startsWith('cardbill-') && s.bill.amount > 0 && !data.bills.some((b) => b.id === s.bill.id)) yearItems.push({ b: s.bill, amount: s.bill.amount })
  // Loans: only the months still to pay (up to 12), using any month you logged a different amount for.
  const loanSum = (x: { months?: Record<string, number> }, usual: number, left: number, skipThis: boolean) => {
    let sum = 0
    for (let i = skipThis ? 1 : 0, c = 0; c < left && i < 12 + (skipThis ? 1 : 0); i++, c++) sum += dueFor(x, monthKey(new Date(y, now.getMonth() + i, 1)), usual)
    return sum
  }
  for (const a of data.accounts) {
    if (a.kind !== 'loan' || ownerPays.has(a.id)) continue
    if (a.parts?.length) {
      for (const pt of a.parts) {
        const pp = partProgress(a, pt, data.txs, now)
        if (!pp.active) continue
        const left = pt.term || pt.endMonth ? pp.monthsLeft : 12
        const amount = loanSum(pt, pt.monthly, Math.min(12, left), pp.paidThisMonth)
        if (amount) yearItems.push({ b: { id: partBillId(a, pt), name: `${a.name} · ${pt.name}`, amount: pt.monthly, dueDay: pt.dueDay, category: 'loans', loan: a.id }, amount })
      }
      continue
    }
    const lp = loanProgress(a, data.txs, now)
    if (lp.left <= 0 && !a.ongoing) continue
    const usual = a.monthly || installmentPlan(a, data.txs).thisMonth || 0
    if (!usual && !a.months) continue
    // With a set number of months, only those; otherwise every month (each month's logged amount if any) until the balance is paid.
    const left = a.ongoing ? 12 : lp.term ? lp.monthsLeft : 12
    // Never more than what's left on the loan (ongoing ones have no end, so each month counts).
    const sum12 = a.ongoing ? ongoingSchedule(a, lp.paidThisMonth ? addMonths(thisMonth, 1) : thisMonth).filter(([k]) => k <= windowEnd).reduce((s, [, v]) => s + v, 0) : loanSum(a, usual, Math.min(12, left), lp.paidThisMonth)
    const amount = a.ongoing ? sum12 : Math.min(lp.left, sum12)
    if (amount) yearItems.push({ b: { id: `loanbill-${a.id}`, name: a.name, amount: usual, dueDay: a.dueDay ?? 0, category: 'loans', loan: a.id }, amount })
  }
  const yearPaid = 0

  const month = {
    bills: items.filter((s) => !isLoan(s.bill) && !isSub(s.bill)).reduce((x, s) => x + s.bill.amount, 0),
    subs: items.filter((s) => isSub(s.bill)).reduce((x, s) => x + s.bill.amount, 0),
    loans: items.filter((s) => isLoan(s.bill)).reduce((x, s) => x + s.bill.amount, 0),
    paid: items.filter((s) => s.paid).reduce((x, s) => x + s.bill.amount, 0),
  }
  const year = {
    bills: yearItems.filter((x) => !isLoan(x.b) && !isSub(x.b)).reduce((s, x) => s + x.amount, 0),
    subs: yearItems.filter((x) => isSub(x.b)).reduce((s, x) => s + x.amount, 0),
    loans: yearItems.filter((x) => isLoan(x.b)).reduce((s, x) => s + x.amount, 0),
    paid: yearPaid,
  }
  const nextM = {
    bills: nextItems.filter((s) => !isLoan(s.bill) && !isSub(s.bill)).reduce((x, s) => x + s.bill.amount, 0),
    subs: nextItems.filter((s) => isSub(s.bill)).reduce((x, s) => x + s.bill.amount, 0),
    loans: nextItems.filter((s) => isLoan(s.bill)).reduce((x, s) => x + s.bill.amount, 0),
    paid: 0,
  }
  const v = period === 'month' ? month : period === 'next' ? nextM : year
  const own = data.bills.filter((b) => b.kind !== 'income' && !b.loan && (period === 'year' || !billStatus([b], data.txs, now, data.accounts)[0]?.nextMonth))
  const varying = own.filter((b) => !b.parents && !b.amount).map((b) => b.name)
  const byParents = own.filter((b) => b.parents).map((b) => (b.amount ? `${b.name} ${peso(b.amount * (period === 'year' && (b.repeat ?? 'monthly') === 'monthly' ? 12 : 1))}` : b.name))
  const total = v.bills + v.subs + v.loans
  const shares = sharedBills(data).reduce((x, b) => x + (b.share ?? []).reduce((yy, p) => yy + p.amount, 0), 0) * (period === 'year' ? 12 : 1)
  const next = items.filter((s) => !s.paid && s.bill.dueDay).sort((a, b) => a.daysLeft - b.daysLeft)[0]
  const switcher = (
    <div className="flex rounded-full bg-black/[.05] p-0.5 text-[13px] font-semibold">
      {(['month', 'next', 'year'] as const).map((p) => (
        <button key={p} onClick={() => setPeriod(p)} className={`rounded-full px-3 py-1 whitespace-nowrap ${period === p ? 'bg-white shadow-[0_1px_2px_rgba(0,0,0,.12)]' : 'text-[var(--label-2)]'}`}>
          {p === 'month' ? 'This month' : p === 'next' ? 'Next month' : '12 months'}
        </button>
      ))}
    </div>
  )
  if (!total)
    return (
      <div className="p-4">
        {switcher}
        <p className="mt-3 text-[15px] text-[var(--label-2)]">Put amounts on your bills, subscriptions and loans to see your total here.</p>
      </div>
    )
  return (
    <div className="p-4">
      {switcher}
      <p className="mt-3 text-[28px] leading-none font-bold tabular-nums">{peso(total)}</p>
      {varying.length > 0 && (
        <p className="mt-1.5 text-[14px] font-semibold text-[#ff9500]">
          + {varying.join(', ')} <span className="font-normal text-[var(--label-2)]">(no fixed amount)</span>
        </p>
      )}
      {byParents.length > 0 && <p className="mt-1 text-[13px] text-[var(--label-2)]">Not counted, parents pay: {byParents.join(', ')}</p>}
      {period === 'month' ? (
        <>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-black/[.06]">
            <motion.div className="h-full rounded-full" style={{ background: GREEN }} initial={{ width: 0 }} animate={{ width: `${Math.min(1, v.paid / total) * 100}%` }} />
          </div>
          <p className="mt-1 text-[13px] text-[var(--label-2)] tabular-nums">
            <span className="font-semibold text-[var(--label)]">{peso(Math.min(v.paid, total))}/{peso(total)} paid</span> · {peso(Math.max(0, total - v.paid))} left in {now.toLocaleDateString('en-US', { month: 'long' })}
          </p>
          {(() => {
            const ms = monthSummary(data.txs, monthKey(now), data.accounts)
            return ms.spent > 0 ? (
              <p className="mt-2 rounded-[10px] bg-black/[.04] px-3 py-2 text-[14px] tabular-nums">
                Spent in {now.toLocaleDateString('en-US', { month: 'long' })} so far: <span className="font-semibold">{peso(ms.spent)}</span>
                {ms.others > 0 && <span className="text-[var(--label-2)]"> · {peso(ms.others)} for others not counted</span>}
              </p>
            ) : null
          })()}
        </>
      ) : period === 'next' ? (
        <p className="mt-1 text-[13px] text-[var(--label-2)] tabular-nums">Due in {nextDate.toLocaleDateString('en-US', { month: 'long' })} · {nextItems.length} bill{nextItems.length === 1 ? '' : 's'} and loan payments</p>
      ) : (
        <p className="mt-1 text-[13px] text-[var(--label-2)] tabular-nums">
          {new Date(y, now.getMonth(), 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })} – {new Date(y, now.getMonth() + 11, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })} · about {peso(total / 12)} a month
        </p>
      )}
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        {[
          ['🧾', 'Bills', v.bills],
          ['🔁', 'Subscriptions', v.subs],
          ['🏷️', 'Loans', v.loans],
        ].map(([e, l, val]) => (
          <div key={l as string} className="rounded-[12px] bg-black/[.04] px-1 py-2">
            <p className="text-[12px] text-[var(--label-2)]">
              <Glyph e={String(e)} /> {l}
            </p>
            <p className="text-[clamp(12px,3.8vw,16px)] font-semibold whitespace-nowrap tabular-nums">{peso(val as number)}</p>
          </div>
        ))}
      </div>
      {shares > 0 && <p className="mt-2 text-[13px] text-[var(--label-2)]"><Glyph e="🤝" /> Others chip in {peso(shares)} {period === 'year' ? 'a year' : 'a month'} for shared bills and loans.</p>}
      {period === 'year' && <p className="mt-2 text-[13px] text-[var(--label-2)]">Monthly bills ×12, yearly bills once, card balances once, and loans only for the months still left to pay. Already paid this month isn’t counted for loans.</p>}
      {period === 'month' && next && (
        <p className="mt-2 text-[14px]">
          Next up: <span className="font-semibold">{next.bill.name.replace(' · to pay', '')}</span> · {peso(next.bill.amount)} · {next.daysLeft <= 0 ? (next.daysLeft === 0 ? 'today' : 'overdue') : `in ${next.daysLeft} day${next.daysLeft === 1 ? '' : 's'}`}
        </p>
      )}
    </div>
  )
}

function ShareRow({ b, data, actions }: { b: Bill; data: MoneyData; actions: MoneyActions }) {
  const s = shareStatus(b, data.txs)
  const [open, setOpen] = useState<string | null>(null)
  const [amt, setAmt] = useState('')
  const [to, setTo] = useState('')
  const banks = data.accounts.filter((a) => !isOwed(a.kind))
  const monthName = (k: string) => new Date(k + '-01T00:00').toLocaleDateString('en-US', { month: 'short', year: k.slice(0, 4) === String(new Date().getFullYear()) ? undefined : 'numeric' })
  const log = (p: (typeof s.people)[number], v: number) => {
    if (!(v > 0)) return
    haptic(5)
    actions.addTx({ kind: 'income', amount: v, account: to || mainAccount(data.accounts)?.id || '', category: 'shares', note: `${p.name} · ${b.name} share`, at: Date.now(), bill: shareKey(b.id, p.name) })
    setOpen(null)
  }
  return (
    <div className="mt-2 rounded-[12px] bg-black/[.035] px-3 py-2.5">
      <p className="text-[13px] text-[var(--label-2)]">
        <Glyph e="🤝" /> Shared · your part {peso(s.yours)}
        {s.owedToYou > 0 ? ` · ${peso(s.owedToYou)} to collect` : ' · everyone’s paid up'}
      </p>
      <div className="mt-1.5 divide-y divide-black/[.06]">
        {s.people.map((p) => (
          <div key={p.name} className="py-1.5">
            <div className="flex items-center gap-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold">
                  {p.name} <span className="font-normal text-[var(--label-2)]">· {peso(p.amount)}/mo</span>
                </span>
                <span className={`block text-[13px] ${p.owe > 0 ? 'text-[#ff9500]' : 'text-[#248a3d]'}`}>
                  {p.owe > 0 ? `Owes ${peso(p.owe)} · ${p.behind} month${p.behind === 1 ? '' : 's'}` : p.ahead > 0 ? `Paid ahead through ${monthName(p.through)} · ${p.ahead} month${p.ahead === 1 ? '' : 's'}` : `Paid for ${monthName(p.through)}`}
                </span>
                {p.lastTx && <span className="block text-[12px] text-[var(--label-2)]">Last paid {peso(p.lastTx.amount)} · {new Date(p.lastTx.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}{(() => { const acc = data.accounts.find((a) => a.id === p.lastTx!.account); return acc ? ` · to ${acc.name}` : '' })()}</span>}
              </span>
              <button
                onClick={() => {
                  setOpen(open === p.name ? null : p.name)
                  setAmt(String(p.owe > 0 ? p.owe : p.lastAmount ?? p.amount))
                  // Same bank as their last payment, else your main account.
                  setTo(p.lastTx?.account && banks.some((a) => a.id === p.lastTx!.account) ? p.lastTx.account : mainAccount(data.accounts)?.id ?? '')
                }}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[14px] font-semibold ${open === p.name ? 'bg-black/[.06]' : 'bg-[#34c759] text-white'}`}
              >
                {open === p.name ? 'Close' : 'They paid'}
              </button>
            </div>
            {open === p.name && (
              <div className="mt-2 space-y-2 rounded-[10px] bg-white p-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    ...(p.owe > 0 ? [{ l: `What they owe · ${peso(p.owe)}`, v: p.owe }] : []),
                    ...(p.lastAmount && p.lastAmount !== p.owe ? [{ l: `Same as last · ${peso(p.lastAmount)}`, v: p.lastAmount }] : []),
                    { l: `1 month · ${peso(p.amount)}`, v: p.amount },
                    { l: `3 months · ${peso(p.amount * 3)}`, v: p.amount * 3 },
                  ]
                    .filter((x, i, arr) => arr.findIndex((y) => y.v === x.v) === i)
                    .map((x) => (
                      <button key={x.l} onClick={() => setAmt(String(x.v))} className={`rounded-full px-2.5 py-1 text-[13px] ${parseFloat(amt) === x.v ? 'bg-[#34c759] font-semibold text-white' : 'bg-black/[.05]'}`}>
                        {x.l}
                      </button>
                    ))}
                </div>
                {banks.length > 0 && (
                  <div>
                    <p className="mb-1 text-[12px] text-[var(--label-2)]">Went to</p>
                    <div className="flex flex-wrap gap-1.5">
                      {banks.map((a) => (
                        <button key={a.id} onClick={() => setTo(a.id)} className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] ${to === a.id ? 'font-semibold text-white' : 'bg-black/[.05]'}`} style={to === a.id ? { background: a.color } : undefined}>
                          {to !== a.id && <span className="size-2 rounded-full" style={{ background: a.color }} />}
                          {a.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div className="flex gap-2">
                  <input inputMode="decimal" value={amt} onChange={(e) => setAmt(decimalText(e.target.value))} placeholder="₱" aria-label="Amount they paid" className="min-w-0 flex-1 rounded-[8px] bg-black/[.05] px-2.5 py-2 text-[16px] outline-none" />
                  <motion.button whileTap={{ scale: 0.95 }} disabled={!(parseFloat(amt) > 0)} onClick={() => log(p, parseFloat(amt))} className="rounded-[8px] bg-[#34c759] px-3.5 text-[15px] font-semibold text-white disabled:opacity-40">
                    Add
                  </motion.button>
                </div>
                {p.amount > 0 && parseFloat(amt) > 0 && <p className="text-[12px] text-[var(--label-2)]">Covers {Math.floor(parseFloat(amt) / p.amount + 1e-9) || 'part of a'} month{Math.floor(parseFloat(amt) / p.amount + 1e-9) === 1 ? '' : 's'}. Paying ahead is fine, it counts toward the next months.</p>}
                {p.lastTx && (
                  <button onClick={() => { actions.deleteTx(p.lastTx!.id); setOpen(null) }} className="text-[13px] font-semibold text-[#ff3b30]">
                    Undo last payment ({peso(p.lastTx.amount)})
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

function AiCheck({ analysis: a, analyzing, onAnalyze, signedIn, canRun, onApply }: { analysis: MoneyAnalysis | null; analyzing: boolean; onAnalyze: () => void; signedIn: boolean; canRun: boolean; onApply: (b: MoneyAnalysis['budgets']) => void }) {
  const [more, setMore] = useState(false)
  if (analyzing)
    return (
      <div className="flex items-center gap-3 p-4">
        <span className="size-5 animate-spin rounded-full border-2 border-[#34c759] border-t-transparent" />
        <span className="text-[16px]">AI is looking at your money…</span>
      </div>
    )
  const button = (label: string) => (
    <motion.button whileTap={{ scale: 0.97 }} disabled={!signedIn || !canRun} onClick={onAnalyze} className="mt-3 w-full rounded-[12px] py-3 text-[17px] font-semibold text-white disabled:opacity-40" style={{ background: GREEN }}>
      {label}
    </motion.button>
  )
  if (!a)
    return (
      <div className="p-4">
        <p className="text-[15px] leading-snug text-[var(--label-2)]">A money health score and a personal plan with budgets.</p>
        {button('Analyze my money')}
        {!signedIn && <p className="mt-2 text-[13px] text-[var(--label-2)]">Sign in (Settings) to use this.</p>}
      </div>
    )
  const color = a.score >= 70 ? GREEN : a.score >= 45 ? '#ff9500' : '#ff3b30'
  return (
    <div className="p-4">
      <div className="flex items-center gap-3.5">
        <div className="relative size-[60px] shrink-0">
          <svg viewBox="0 0 60 60" className="size-full -rotate-90">
            <circle cx="30" cy="30" r="25" fill="none" stroke={color} strokeOpacity={0.18} strokeWidth="7" />
            <motion.circle cx="30" cy="30" r="25" fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" strokeDasharray={157} initial={{ strokeDashoffset: 157 }} animate={{ strokeDashoffset: 157 * (1 - a.score / 100) }} />
          </svg>
          <span className="absolute inset-0 grid place-items-center text-[17px] font-bold">{Math.round(a.score)}</span>
        </div>
        <p className="text-[16px] leading-snug font-semibold">{a.headline}</p>
      </div>
      {!more && (
        <button onClick={() => setMore(true)} className="mt-2.5 text-[15px] font-semibold text-[#007aff]">
          See the full check and plan ↓
        </button>
      )}
      {more && a.wins.length > 0 && (
        <ul className="mt-3 space-y-1">
          {a.wins.map((w) => (
            <li key={w} className="text-[14px] leading-snug"><Glyph e="✅" /> {w}</li>
          ))}
        </ul>
      )}
      {more && a.concerns.length > 0 && (
        <ul className="mt-2 space-y-1">
          {a.concerns.map((w) => (
            <li key={w} className="text-[14px] leading-snug"><Glyph e="⚠️" /> {w}</li>
          ))}
        </ul>
      )}
      {more && (
        <>
      <p className="mt-4 mb-1.5 text-[13px] font-semibold tracking-wide text-[var(--label-2)] uppercase">Your plan</p>
      <ol className="space-y-2.5">
        {a.actions.map((x, i) => (
          <li key={x.title} className="flex gap-2.5">
            <span className="grid size-6 shrink-0 place-items-center rounded-full text-[13px] font-bold text-white" style={{ background: GREEN }}>
              {i + 1}
            </span>
            <span>
              <span className="block text-[15px] leading-snug font-semibold">{x.title}</span>
              <span className="block text-[14px] leading-snug text-[var(--label-2)]">{x.detail}</span>
              {x.impact && <span className="block text-[13px] font-semibold text-[#248a3d]">{x.impact}</span>}
            </span>
          </li>
        ))}
      </ol>
      {a.savings_plan && <p className="mt-3 rounded-[12px] bg-[#34c759]/10 px-3 py-2.5 text-[14px] leading-snug"><Glyph e="🐷" /> {a.savings_plan}</p>}
      {a.budgets.length > 0 && (
        <div className="mt-3 rounded-[12px] bg-black/[.035] p-3">
          <p className="text-[14px] font-semibold">Suggested monthly budgets</p>
          <p className="mt-1 text-[14px] leading-snug text-[var(--label-2)]">{a.budgets.map((b) => `${catOf(b.category).label} ${peso(b.amount)}`).join(' · ')}</p>
          <button onClick={() => onApply(a.budgets)} className="mt-2 text-[15px] font-semibold text-[#007aff]">
            Use these budgets
          </button>
        </div>
      )}
      <p className="mt-3 text-[12px] text-[var(--label-2)]">Checked {a.at ? new Date(a.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''}</p>
      {button('Check again')}
          <button onClick={() => setMore(false)} className="mt-3 text-[15px] font-semibold text-[#007aff]">
            Show less ↑
          </button>
        </>
      )}
    </div>
  )
}

/** "Dec 28" for this month's due day (or a later month), clamped to the month's last day. */
const MONEY_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'dues', label: 'Dues' },
  { id: 'income', label: 'Income' },
  { id: 'goals', label: 'Goals' },
  { id: 'spending', label: 'Spending' },
] as const

const dueLabel = (day: number, monthsAhead = 0) => {
  const now = new Date()
  const last = new Date(now.getFullYear(), now.getMonth() + monthsAhead + 1, 0).getDate()
  return new Date(now.getFullYear(), now.getMonth() + monthsAhead, Math.min(day, last)).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}


const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="block">
    <span className="mb-1 block text-[13px] font-semibold text-[var(--label-2)] uppercase">{label}</span>
    {children}
  </label>
)
const inputCls = 'w-full rounded-[12px] bg-black/[.05] px-3.5 py-3 text-[17px] outline-none focus:ring-2 focus:ring-[#34c759]/50'

function Chips<T extends string>({ value, options, onChange, color = GREEN }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; color?: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.v} type="button" onClick={() => onChange(o.v)} className={`rounded-full px-3.5 py-2 text-[15px] ${value === o.v ? 'font-semibold text-white' : 'bg-black/[.05]'}`} style={value === o.v ? { background: color } : undefined}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

const toLocalInput = (t: number) => {
  const d = new Date(t)
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}

function TxSheet({ open, init, data, onClose, onSave, fx }: { open: boolean; init: { kind: TxKind; bill?: Bill; billKey?: string; amount?: number; account?: string; to?: string; note?: string; category?: string; usd?: boolean } | null; data: MoneyData; onClose: () => void; onSave: (t: Omit<Tx, 'id'>) => void; fx: UsdRate }) {
  const [usd, setUsd] = useState(false)
  const [rate, setRate] = useState('')
  const [kind, setKind] = useState<TxKind>('expense')
  const [amount, setAmount] = useState('')
  const [account, setAccount] = useState('')
  const [to, setTo] = useState('')
  const [category, setCategory] = useState('food')
  const [note, setNote] = useState('')
  const [when, setWhen] = useState(toLocalInput(Date.now()))
  const [months, setMonths] = useState(1)
  useEffect(() => {
    if (!open || !init) return
    const k = init.kind
    setKind(k)
    setAmount(init.amount ? String(init.amount) : init.bill?.amount ? String(init.bill.amount) : '')
    setAccount(init.account ?? init.bill?.account ?? mainAccount(data.accounts)?.id ?? '')
    setTo(init.to ?? (k === 'payment' ? data.accounts.find((a) => isOwed(a.kind))?.id ?? '' : ''))
    setCategory(init.category ?? init.bill?.category ?? (k === 'income' ? 'salary' : 'food'))
    setNote(init.note ?? init.bill?.name ?? '')
    setWhen(toLocalInput(Date.now()))
    setMonths(1)
    setUsd(!!init.usd)
    setRate(fx.rate ? String(fx.rate) : '')
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const raw = parseFloat(amount)
  const r8 = parseFloat(rate)
  // In USD mode the peso amount is what you typed times the rate.
  const n = usd ? (r8 > 0 ? Math.round(raw * r8 * 100) / 100 : NaN) : raw
  const valid = n > 0 && account && ((kind !== 'transfer' && kind !== 'payment') || (to && to !== account))
  const cats = CATEGORIES.filter((c) => (kind === 'income' ? c.income : !c.income))
  const opts = data.accounts.map((a) => ({ v: a.id, label: `${a.name}` }))
  return (
    <BottomSheet open={open} onOpenChange={(o) => !o && onClose()} snapPoints={[0.92]} className="ios-sheet lg:max-w-[520px]" title={init?.bill ? `Pay ${init.bill.name.replace(' · to pay', '')}` : init?.billKey ? `Received: ${init.note}` : 'Add money entry'}>
      <div className="space-y-5 pb-10">
        {!init?.bill && !init?.billKey && (
          <Chips
            value={kind}
            onChange={setKind}
            color={BLUE}
            options={[
              { v: 'expense', label: 'Expense' },
              { v: 'income', label: 'Income' },
              { v: 'transfer', label: 'Transfer' },
              { v: 'payment', label: 'Pay card' },
            ]}
          />
        )}
        {kind === 'income' && (
          <div className="-mb-2 flex rounded-[10px] bg-black/[.05] p-[3px]">
            {([false, true] as const).map((u) => (
              <button key={String(u)} onClick={() => setUsd(u)} className={`flex-1 rounded-[8px] py-1.5 text-[14px] font-semibold ${usd === u ? 'bg-white shadow-sm' : 'text-[var(--label-2)]'}`}>
                {u ? '$ USD' : '₱ PHP'}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center gap-2 rounded-[16px] bg-black/[.04] px-4 py-3">
          <span className="text-[32px] font-bold text-[var(--label-2)]">{usd && kind === 'income' ? '$' : '₱'}</span>
          <input autoFocus inputMode="decimal" placeholder="0" value={amount} onChange={(e) => setAmount(decimalText(e.target.value))} className="w-full bg-transparent text-[36px] font-bold tabular-nums outline-none" />
        </div>
        {usd && kind === 'income' && (
          <div className="-mt-2 rounded-[14px] bg-[#9fe870]/25 p-3">
            <div className="flex items-center gap-2 text-[15px]">
              <span className="shrink-0">$1 =</span>
              <span className="flex flex-1 items-center rounded-[8px] bg-white px-2">
                <span className="text-[var(--label-2)]">₱</span>
                <input inputMode="decimal" value={rate} onChange={(e) => setRate(decimalText(e.target.value))} aria-label="Rate in pesos per dollar" className="w-full bg-transparent px-1 py-1.5 text-[16px] tabular-nums outline-none" />
              </span>
              {fx.live && parseFloat(rate) !== fx.live && (
                <button onClick={() => setRate(String(fx.live))} className="shrink-0 text-[13px] font-semibold text-[#007aff]">
                  Live
                </button>
              )}
            </div>
            <p className="mt-1.5 text-[16px] font-semibold tabular-nums">{n > 0 ? `≈ ${peso(n)}` : 'Enter the amount in dollars'}</p>
            <p className="mt-0.5 text-[12px] leading-snug text-[var(--label-2)]">
              {fx.live ? `Live mid-market rate ₱${fx.live.toFixed(2)}${fx.at ? ` · ${new Date(fx.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}` : ''}. ` : 'Couldn’t load the live rate; type it in. '}
              Wise uses the mid-market rate. For the exact amount, type the rate Wise shows you after fees.
            </p>
            {parseFloat(rate) > 0 && parseFloat(rate) !== fx.mine && parseFloat(rate) !== fx.live && (
              <button onClick={() => fx.setMine(parseFloat(rate))} className="mt-1 text-[13px] font-semibold text-[#007aff]">
                Remember ₱{rate} as my Wise rate
              </button>
            )}
            {fx.mine != null && (
              <button onClick={() => fx.setMine(null)} className="mt-1 ml-3 text-[13px] text-[var(--label-2)]">
                Use the live rate again
              </button>
            )}
          </div>
        )}
        <Field label={kind === 'income' ? 'Into' : 'From'}>
          <Chips value={account} onChange={setAccount} options={opts} />
        </Field>
        {(() => {
          const card = data.accounts.find((a) => a.id === account)
          return kind === 'expense' && card?.cashback && n > 0 ? <p className="-mt-2 text-[14px] font-semibold text-[#248a3d]"><Glyph e="💸" /> About {peso(Math.round(n * card.cashback) / 100)} cashback ({card.cashback}%)</p> : null
        })()}
        {(kind === 'transfer' || kind === 'payment') && (
          <Field label="To">
            <Chips value={to} onChange={setTo} options={opts.filter((o) => o.v !== account && (kind !== 'payment' || isOwed(data.accounts.find((a) => a.id === o.v)?.kind ?? 'cash')))} />
          </Field>
        )}
        {kind === 'expense' && ['loan', 'credit'].includes(data.accounts.find((a) => a.id === account)?.kind ?? '') && (
          <Field label="Pay in">
            <Chips value={String(months)} onChange={(v) => setMonths(Number(v))} options={[1, 2, 3, 6, 12].map((m) => ({ v: String(m), label: m === 1 ? 'Straight (full)' : `${m} months` }))} />
            {months > 1 && n > 0 && <p className="mt-1.5 text-[14px] font-semibold text-[#c45f00]">{peso(Math.round((n / months) * 100) / 100)} a month for {months} months (fees not included)</p>}
          </Field>
        )}
        {(kind === 'expense' || kind === 'income') && (
          <Field label="Category">
            <Chips value={category} onChange={setCategory} options={cats.map((c) => ({ v: c.id, label: `${c.label}` }))} />
          </Field>
        )}
        <Field label="Note">
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={kind === 'expense' ? 'e.g. Jollibee, Grab, Meralco' : 'Optional'} className={inputCls} />
        </Field>
        <Field label="When">
          <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className={inputCls} />
        </Field>
        <motion.button
          whileTap={{ scale: 0.97 }}
          disabled={!valid}
          onClick={() => {
            haptic()
            onSave({ kind, amount: Math.round(n * 100) / 100, account, to: kind === 'transfer' || kind === 'payment' ? to : undefined, category: kind === 'transfer' || kind === 'payment' ? 'other' : category, note: [note.trim(), usd && kind === 'income' ? `$${raw} @ ₱${r8}` : ''].filter(Boolean).join(' · '), at: new Date(when).getTime() || Date.now(), bill: init?.billKey ?? init?.bill?.id, installments: kind === 'expense' && months > 1 ? months : undefined })
          }}
          className="w-full rounded-[12px] py-3.5 text-[17px] font-semibold text-white disabled:opacity-40"
          style={{ background: GREEN }}
        >
          Save
        </motion.button>
      </div>
    </BottomSheet>
  )
}

function AccountSheet({ open, a, presetKind, onClose, onSave, onDelete, txs = [] }: { txs?: Tx[]; open: boolean; a?: Account; presetKind?: AccountKind; onClose: () => void; onSave: (a: Omit<Account, 'id'>) => void; onDelete?: () => void }) {
  const [name, setName] = useState('')
  const [kind, setKind] = useState<AccountKind>('bank')
  const [opening, setOpening] = useState('')
  const [limit, setLimit] = useState('')
  const [color, setColor] = useState(ACCOUNT_COLORS[0])
  const [main, setMain] = useState(false)
  const [monthly, setMonthly] = useState('')
  const [dueDay, setDueDay] = useState('')
  const [cashback, setCashback] = useState('')
  const [cbStart, setCbStart] = useState('')
  const [cbDay, setCbDay] = useState('')
  const [interest, setInterest] = useState('')
  const [term, setTerm] = useState('')
  const [owner, setOwner] = useState('')
  const [payer, setPayer] = useState<'me' | 'owner'>('me')
  const [paidMonths, setPaidMonths] = useState('')
  const [startMonth, setStartMonth] = useState('')
  const [monthAmts, setMonthAmts] = useState<Record<string, string>>({})
  const [ongoing, setOngoing] = useState(false)
  const [billsUntil, setBillsUntil] = useState('')
  const [loanShare, setLoanShare] = useState<ShareDraft[]>([])
  const [parts, setParts] = useState<LoanPart[]>([])
  const [endMonth, setEndMonth] = useState('')
  useEffect(() => {
    if (!open) return
    setName(a?.name ?? '')
    setKind(a?.kind ?? presetKind ?? 'bank')
    // Shows the balance as it is now; changing it saves a new starting point from now on.
    setOpening(a ? String(a.kind === 'loan' ? a.opening : balanceOf(a, txs)) : '')
    setLimit(a?.limit ? String(a.limit) : '')
    setColor(a?.color ?? ACCOUNT_COLORS[Math.floor(Math.random() * ACCOUNT_COLORS.length)])
    setMain(!!a?.main)
    setMonthly(a?.monthly ? String(a.monthly) : '')
    setDueDay(a?.dueDay ? String(a.dueDay) : '')
    setCashback(a?.cashback ? String(a.cashback) : '')
    setCbStart(a?.cashbackStart ? String(a.cashbackStart) : '')
    setCbDay(a?.cashbackDay ? String(a.cashbackDay) : '')
    setInterest(a?.interest ? String(a.interest) : '')
    setTerm(a?.term ? String(a.term) : '')
    setOwner(a?.owner ?? '')
    setPayer(a?.payer ?? 'me')
    setPaidMonths(a?.paidMonths ? String(a.paidMonths) : '')
    setParts((a?.parts ?? []).map((x) => {
      if (x.startMonth || !x.endMonth) return x
      const o = startFromEnd(x.endMonth, x.paidMonths ?? 0, x.dueDay)
      return { ...x, startMonth: o.start, term: o.term }
    }))
    setEndMonth(a?.endMonth ?? '')
    const old = a?.endMonth && !a.startMonth ? startFromEnd(a.endMonth, a.paidMonths ?? 0, a.dueDay ?? 1) : null
    setStartMonth(a?.startMonth ?? old?.start ?? '')
    setOngoing(!!a?.ongoing)
    setBillsUntil(a?.billsUntil ?? '')
    setLoanShare((a?.share ?? []).map((p) => ({ name: p.name, amount: String(p.amount), paidUntil: p.paidUntil, since: p.since })))
    setMonthAmts(Object.fromEntries(Object.entries(a?.months ?? {}).map(([k, v]) => [k, String(v)])))
    if (old) setTerm(String(old.term))
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const presets = COMMON_ACCOUNTS
  return (
    <BottomSheet open={open} onOpenChange={(o) => !o && onClose()} snapPoints={[0.9]} className="ios-sheet lg:max-w-[520px]" title={a ? (a.kind === 'loan' ? 'Edit loan' : 'Edit account') : presetKind === 'loan' ? 'Add loan' : 'Add account'} description="Only names and amounts. Never enter card or account numbers.">
      <div className="space-y-5 pb-10">
        {!a && presetKind !== 'loan' && (
          <div className="flex flex-wrap gap-2">
            {presets.map((p) => (
              <button
                key={p.name}
                onClick={() => {
                  setName(p.name)
                  setKind(p.kind)
                  setColor(p.color)
                  setMain(!!p.main)
                  setCashback(p.cashback ? String(p.cashback) : '')
                  setCbDay(p.cashbackDay ? String(p.cashbackDay) : '')
                  setInterest(p.interest ? String(p.interest) : '')
                }}
                className="rounded-full bg-black/[.05] px-3.5 py-2 text-[15px]"
              >
                {p.name}
              </button>
            ))}
          </div>
        )}
        <Field label="Name">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. GCash" className={inputCls} />
        </Field>
        <Field label="Type">
          <Chips value={kind} onChange={setKind} options={(Object.keys(KIND_LOOK) as AccountKind[]).map((k) => ({ v: k, label: `${KIND_LOOK[k].label}` }))} />
        </Field>
        {kind !== 'loan' && (
          <Field label={kind === 'credit' ? 'Amount you owe right now' : 'Balance right now'}>
            <input inputMode="decimal" value={opening} onChange={(e) => setOpening(decimalText(e.target.value, true))} placeholder="0" className={inputCls} />
          </Field>
        )}
        {kind === 'credit' && (
          <Field label="Payment due day (each month)">
            <input inputMode="numeric" value={dueDay} onChange={(e) => setDueDay(e.target.value.replace(/\D/g, ''))} placeholder="e.g. 15" className={inputCls} />
          </Field>
        )}
        {kind === 'loan' && !a && (
          <div className="flex flex-wrap gap-2">
            {['SPayLater', 'Shopee Loan (SLoan)'].map((p) => (
              <button key={p} type="button" onClick={() => { setName(p); setColor('#ee4d2d'); setOngoing(/paylater/i.test(p)) }} className="rounded-full bg-black/[.05] px-3.5 py-2 text-[15px]">
                {p}
              </button>
            ))}
          </div>
        )}
        {kind === 'loan' && (
          <Field label="Credit limit (optional, for SPayLater or credit lines)">
            <input inputMode="decimal" value={limit} onChange={(e) => setLimit(decimalText(e.target.value))} placeholder="e.g. 15000" className={inputCls} />
          </Field>
        )}
        {kind === 'credit' && (
          <div className="flex gap-3">
            <Field label="Credit limit (optional)">
              <input inputMode="decimal" value={limit} onChange={(e) => setLimit(decimalText(e.target.value))} placeholder="e.g. 30000" className={inputCls} />
            </Field>
            <Field label="Cashback %">
              <input inputMode="decimal" value={cashback} onChange={(e) => setCashback(decimalText(e.target.value))} placeholder="e.g. 2" className={inputCls} />
            </Field>
          </div>
        )}
        {kind === 'credit' && parseFloat(cashback) > 0 && (
          <div className="flex gap-3">
            <Field label="Cashback earned so far">
              <input inputMode="decimal" value={cbStart} onChange={(e) => setCbStart(decimalText(e.target.value))} placeholder="e.g. 11.52" className={inputCls} />
            </Field>
            <Field label="Credited on day">
              <input inputMode="numeric" value={cbDay} onChange={(e) => setCbDay(e.target.value.replace(/\D/g, ''))} placeholder="e.g. 15" className={inputCls} />
            </Field>
          </div>
        )}
        <div className="flex gap-2.5">
          {ACCOUNT_COLORS.map((c) => (
            <button key={c} aria-label={`Color ${c}`} onClick={() => setColor(c)} className="size-8 rounded-full" style={{ background: c, outline: color === c ? `3px solid ${c}55` : undefined, outlineOffset: 2 }} />
          ))}
        </div>
        {kind === 'loan' && (
          <div className="rounded-[14px] bg-black/[.035] p-3">
            <p className="text-[15px] font-semibold">Separate loans inside</p>
            <p className="mb-2 text-[12.5px] leading-snug text-[var(--label-2)]">For accounts like SLoan with several loans, each with its own amount and due date. Leave empty for a single loan.</p>
            <div className="space-y-2">
              {parts.map((pt, i) => {
                const set = (patch: Partial<LoanPart>) => setParts(parts.map((x, j) => (j === i ? { ...x, ...patch } : x)))
                return (
                  <div key={pt.id} className="space-y-1.5 rounded-[10px] bg-white p-2.5">
                    <div className="flex gap-2">
                      <input value={pt.name} onChange={(e) => set({ name: e.target.value })} placeholder="Name, e.g. Loan 1" className="min-w-0 flex-1 rounded-[8px] bg-black/[.05] px-2 py-1.5 text-[15px] outline-none" />
                      <button type="button" onClick={() => setParts(parts.filter((_, j) => j !== i))} aria-label="Remove loan" className="px-1 text-[#ff3b30]">
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <label className="text-[12px] text-[var(--label-2)]">
                        Monthly
                        <input inputMode="decimal" defaultValue={pt.monthly || ''} onChange={(e) => { e.target.value = decimalText(e.target.value); set({ monthly: parseFloat(e.target.value) || 0 }) }} placeholder="₱" className="mt-0.5 w-full rounded-[8px] bg-black/[.05] px-2 py-1.5 text-[15px] text-[var(--label)] outline-none" />
                      </label>
                      <label className="text-[12px] text-[var(--label-2)]">
                        Due day
                        <input inputMode="numeric" value={pt.dueDay || ''} onChange={(e) => set({ dueDay: Math.min(31, parseInt(e.target.value.replace(/\D/g, '')) || 0) })} placeholder="e.g. 5" className="mt-0.5 w-full rounded-[8px] bg-black/[.05] px-2 py-1.5 text-[15px] text-[var(--label)] outline-none" />
                      </label>
                      <label className="text-[12px] text-[var(--label-2)]">
                        Start month
                        <input type="month" value={pt.startMonth ?? ''} onChange={(e) => { const s = e.target.value || undefined; set({ startMonth: s, endMonth: s && pt.term ? endFromStart(s, pt.term) : undefined, ...(s && pt.term ? { paidMonths: paidBefore(s, pt.term, pt.dueDay, pt.since) || undefined } : {}) }) }} className="mt-0.5 w-full rounded-[8px] bg-black/[.05] px-2 py-1.5 text-[14px] text-[var(--label)]" />
                      </label>
                      <label className="text-[12px] text-[var(--label-2)]">
                        Months to pay
                        <input inputMode="numeric" value={pt.term ?? ''} onChange={(e) => { const n = parseInt(e.target.value.replace(/\D/g, '')) || undefined; set({ term: n, endMonth: pt.startMonth && n ? endFromStart(pt.startMonth, n) : undefined, ...(pt.startMonth && n ? { paidMonths: paidBefore(pt.startMonth, n, pt.dueDay, pt.since) || undefined } : {}) }) }} placeholder="e.g. 6" className="mt-0.5 w-full rounded-[8px] bg-black/[.05] px-2 py-1.5 text-[15px] text-[var(--label)] outline-none" />
                      </label>
                      <label className="col-span-2 text-[12px] text-[var(--label-2)]">
                        Months already paid
                        <input inputMode="numeric" value={pt.paidMonths ?? ''} onChange={(e) => set({ paidMonths: parseInt(e.target.value.replace(/\D/g, '')) || undefined })} placeholder="0" className="mt-0.5 w-full rounded-[8px] bg-black/[.05] px-2 py-1.5 text-[15px] text-[var(--label)] outline-none" />
                      </label>
                    </div>
                  </div>
                )
              })}
            </div>
            <button type="button" onClick={() => setParts([...parts, { id: newId('lp'), name: `Loan ${parts.length + 1}`, monthly: 0, dueDay: 0, since: Date.now() }])} className="mt-2 flex items-center gap-1 text-[15px] font-semibold text-[#007aff]">
              <Plus className="size-4" /> Add a loan
            </button>
          </div>
        )}
        {kind === 'loan' && !parts.length && (
          <div className="flex gap-3">
            {!ongoing && (
              <Field label="Monthly payment">
                <input inputMode="decimal" value={monthly} onChange={(e) => setMonthly(decimalText(e.target.value))} placeholder="e.g. 2500" className={inputCls} />
              </Field>
            )}
            <Field label="Due day">
              <input inputMode="numeric" value={dueDay} onChange={(e) => setDueDay(e.target.value.replace(/\D/g, ''))} placeholder="e.g. 10" className={inputCls} />
            </Field>
          </div>
        )}
        {kind === 'loan' && !parts.length && (
          <label className="flex items-center justify-between gap-3 rounded-[12px] bg-black/[.04] px-3.5 py-3">
            <span>
              <span className="block text-[16px]">Ongoing, no end month</span>
              <span className="text-[13px] leading-snug text-[var(--label-2)]">Like SPayLater: you keep using it and each month’s bill is different.</span>
            </span>
            <input type="checkbox" checked={ongoing} onChange={(e) => setOngoing(e.target.checked)} className="size-6 shrink-0 accent-[#ee4d2d]" />
          </label>
        )}
        {kind === 'loan' && !parts.length && ongoing && <OngoingMonthsEditor values={monthAmts} onChange={setMonthAmts} initialUntil={billsUntil} onUntil={setBillsUntil} />}
        {kind === 'loan' && (
          <>
            <Field label="Whose loan">
              <div className="flex flex-wrap gap-2">
                {['', 'Mom', 'Sister'].map((o) => (
                  <button key={o || 'me'} type="button" onClick={() => setOwner(o)} className={`rounded-full px-3.5 py-2 text-[15px] ${owner === o ? 'bg-[#af52de] font-semibold text-white' : 'bg-black/[.05]'}`}>
                    {o || 'Mine'}
                  </button>
                ))}
                <input value={['', 'Mom', 'Sister'].includes(owner) ? '' : owner} onChange={(e) => setOwner(e.target.value)} placeholder="Someone else…" className="min-w-0 flex-1 rounded-full bg-black/[.05] px-3.5 py-2 text-[15px] outline-none" />
              </div>
            </Field>
            {owner && (
              <Field label="Who pays it">
                <Chips value={payer} onChange={setPayer} color="#af52de" options={[{ v: 'me', label: 'I pay it' }, { v: 'owner', label: `${owner} pays` }]} />
              </Field>
            )}
            {owner && <p className="-mt-2 text-[13px] leading-snug text-[var(--label-2)]">Not counted as your debt. {payer === 'me' ? `What you pay shows as Family spending.` : `Tracked only; it never comes out of your accounts.`}</p>}
            {!parts.length && (
              <div>
                <span className="mb-1 block text-[13px] font-semibold text-[var(--label-2)] uppercase">Shared with (optional)</span>
                <p className="mb-1.5 text-[12.5px] leading-snug text-[var(--label-2)]">Someone who pays you part of this loan each month.</p>
                <SharePeopleEditor share={loanShare} setShare={setLoanShare} total={parseFloat(monthly) || 0} />
              </div>
            )}
          </>
        )}
        {kind === 'loan' && !parts.length && !ongoing && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start month">
              <span className="relative block">
              {!startMonth && <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-[17px] text-[var(--label-3,#c7c7cc)]">Pick month</span>}
              <input type="month" value={startMonth} onChange={(e) => { const s = e.target.value; setStartMonth(s); const n = parseInt(term); setEndMonth(endFromStart(s, n)); if (s && n) setPaidMonths(String(paidBefore(s, n, parseInt(dueDay) || 1, a?.since) || '')) }} className={inputCls} />
              </span>
            </Field>
            <Field label="Months to pay">
              <input inputMode="numeric" value={term} onChange={(e) => { const v = e.target.value.replace(/\D/g, ''); setTerm(v); const n = parseInt(v); setEndMonth(endFromStart(startMonth, n)); if (startMonth && n) setPaidMonths(String(paidBefore(startMonth, n, parseInt(dueDay) || 1, a?.since) || '')) }} placeholder="e.g. 12" className={inputCls} />
            </Field>
          </div>
        )}
        {kind === 'loan' && !parts.length && !ongoing && (
          <div className="space-y-1.5">
            <Field label="Months already paid">
              <input inputMode="numeric" value={paidMonths} onChange={(e) => setPaidMonths(e.target.value.replace(/\D/g, ''))} placeholder="0" className={inputCls} />
            </Field>
            {startMonth && parseInt(term) > 0 && <LoanMonthsEditor start={startMonth} term={Math.min(60, parseInt(term))} paid={parseInt(paidMonths) || 0} usual={parseFloat(monthly) || 0} values={monthAmts} onChange={setMonthAmts} />}
            <p className="px-1 text-[13px] leading-snug text-[var(--label-2)]">{endMonth ? `Last payment: ${new Date(endMonth + '-01T00:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}` : 'Set a start month and months to pay.'}</p>
          </div>
        )}
        {!isOwed(kind) && kind !== 'cash' && (
          <Field label="Savings interest % a year (optional)">
            <input inputMode="decimal" value={interest} onChange={(e) => setInterest(decimalText(e.target.value))} placeholder="e.g. 3.25" className={inputCls} />
          </Field>
        )}
        {!isOwed(kind) && (
          <label className="flex items-center justify-between rounded-[12px] bg-black/[.04] px-3.5 py-3">
            <span>
              <span className="block text-[16px]">Main account</span>
              <span className="text-[13px] text-[var(--label-2)]">Picked first for expenses and automatic logging</span>
            </span>
            <input type="checkbox" checked={main} onChange={(e) => setMain(e.target.checked)} className="size-6 accent-[#34c759]" />
          </label>
        )}
        <motion.button
          whileTap={{ scale: 0.97 }}
          disabled={!name.trim()}
          onClick={() => onSave({ name: name.trim(), kind, ...(() => { const v = parseFloat(opening) || 0; if (!a) return { opening: v, balanceAt: Date.now() }; if (kind === 'loan') return { opening: a.opening, balanceAt: a.balanceAt }; const now = Math.round(balanceOf(a, txs) * 100) / 100; return Math.abs(v - now) < 0.005 ? { opening: a.opening, balanceAt: a.balanceAt } : { opening: v, balanceAt: Date.now() } })(), limit: kind === 'credit' || kind === 'loan' ? parseFloat(limit) || undefined : undefined, cashback: kind === 'credit' ? parseFloat(cashback) || undefined : undefined, ...(kind === 'credit' && parseFloat(cashback) > 0 ? { cashbackStart: parseFloat(cbStart) || 0, cashbackSince: cbStart !== (a?.cashbackStart ? String(a.cashbackStart) : '') || !a?.cashbackSince ? Math.floor(Date.now() / 60000) * 60000 : a.cashbackSince, cashbackDay: cbDay ? Math.min(31, Math.max(1, parseInt(cbDay))) : undefined } : {}), color, interest: !isOwed(kind) ? parseFloat(interest) || undefined : undefined, main: !isOwed(kind) && main, monthly: kind === 'loan' && !ongoing ? parseFloat(monthly) || undefined : undefined, term: kind === 'loan' && !ongoing ? parseInt(term) || undefined : undefined, endMonth: kind === 'loan' && !ongoing ? endMonth || undefined : undefined, startMonth: kind === 'loan' && !parts.length && !ongoing ? startMonth || undefined : undefined, ongoing: kind === 'loan' && !parts.length && ongoing ? true : undefined, billsUntil: kind === 'loan' && !parts.length && ongoing ? billsUntil || undefined : undefined, share: kind === 'loan' && !parts.length ? (() => { const s = loanShare.filter((p) => p.name.trim() && parseFloat(p.amount) > 0).map((p) => ({ name: p.name.trim(), amount: parseFloat(p.amount), ...(p.paidUntil ? { paidUntil: p.paidUntil } : {}), since: p.since ?? Date.now() })); return s.length ? s : undefined })() : undefined, paidMonths: kind === 'loan' && !ongoing ? parseInt(paidMonths) || undefined : undefined, owner: kind === 'loan' ? owner.trim() || undefined : undefined, payer: kind === 'loan' && owner.trim() ? payer : undefined, parts: kind === 'loan' && parts.length ? parts.filter((x) => x.dueDay > 0).map((x) => ({ ...x, name: x.name.trim() || 'Loan' })) : undefined, months: kind === 'loan' && !parts.length ? (() => { const m = Object.fromEntries(Object.entries(monthAmts).filter(([, v]) => parseFloat(v) > 0).map(([k, v]) => [k, parseFloat(v)])); return Object.keys(m).length ? m : undefined })() : a?.months, dueDay: kind === 'loan' ? Math.min(31, Math.max(1, parseInt(dueDay) || parts[0]?.dueDay || 1)) : kind === 'credit' && dueDay ? Math.min(31, Math.max(1, parseInt(dueDay))) : undefined })}
          className="w-full rounded-[12px] py-3.5 text-[17px] font-semibold text-white disabled:opacity-40"
          style={{ background: GREEN }}
        >
          Save account
        </motion.button>
        {onDelete && (
          <button onClick={onDelete} className="w-full py-2 text-[16px] text-[#ff3b30]">
            Delete account
          </button>
        )}
      </div>
    </BottomSheet>
  )
}

function BillSheet({ open, b, presetCat, onClose, onSave, onDelete, onConvert }: { onConvert?: () => void; open: boolean; b?: Bill; presetCat?: string; onClose: () => void; onSave: (b: Omit<Bill, 'id'>) => void; onDelete?: () => void }) {
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [due, setDue] = useState('15')
  const [category, setCategory] = useState('bills')
  const [parents, setParents] = useState(false)
  const [share, setShare] = useState<{ name: string; amount: string; paidUntil?: string; since?: number }[]>([])
  const [repeat, setRepeat] = useState<'monthly' | 'yearly' | 'once'>('monthly')
  const [dueMonth, setDueMonth] = useState(new Date().getMonth())
  const [onceDate, setOnceDate] = useState('')
  useEffect(() => {
    if (!open) return
    setRepeat(b?.repeat ?? 'monthly')
    setDueMonth(b?.dueMonth ?? new Date().getMonth())
    setOnceDate(b?.repeat === 'once' && b.dueYear != null && b.dueMonth != null ? `${b.dueYear}-${String(b.dueMonth + 1).padStart(2, '0')}-${String(b.dueDay || 1).padStart(2, '0')}` : '')
    setShare((b?.share ?? []).map((p) => ({ name: p.name, amount: String(p.amount), paidUntil: p.paidUntil, since: p.since })))
    setName(b?.name ?? '')
    setAmount(b?.amount ? String(b.amount) : '')
    setDue(b?.dueDay ? String(b.dueDay) : '')
    setCategory(b?.category ?? presetCat ?? 'bills')
    setParents(!!b?.parents)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const dueN = due ? Math.min(31, Math.max(1, parseInt(due) || 1)) : 0
  return (
    <BottomSheet open={open} onOpenChange={(o) => !o && onClose()} snapPoints={[0.85]} className="ios-sheet lg:max-w-[520px]" title={b ? 'Edit bill' : 'Add bill'}>
      <div className="space-y-5 pb-10">
        {!b && (
          <div className="flex flex-wrap gap-2">
            {COMMON_BILLS.map((p) => (
              <button key={p.name} onClick={() => { setName(p.name); setCategory(p.category); setParents(!!p.parents) }} className="rounded-full bg-black/[.05] px-3.5 py-2 text-[15px]">
                {p.name}
              </button>
            ))}
          </div>
        )}
        <Field label="Name">
          <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
        </Field>
        <Field label="Usual amount">
          <input autoFocus={!!b} inputMode="decimal" value={amount} onChange={(e) => setAmount(decimalText(e.target.value))} placeholder="0" className={inputCls} />
        </Field>
        <Field label="Repeats">
          <Chips value={repeat} onChange={setRepeat} options={[{ v: 'monthly', label: 'Every month' }, { v: 'yearly', label: 'Every year' }, { v: 'once', label: 'One time' }]} />
        </Field>
        {repeat === 'once' ? (
          <Field label="Due date">
            <input type="date" value={onceDate} onChange={(e) => setOnceDate(e.target.value)} className={inputCls} />
          </Field>
        ) : (
          <div className="flex gap-3">
            {repeat === 'yearly' && (
              <Field label="Month">
                <select value={dueMonth} onChange={(e) => setDueMonth(Number(e.target.value))} className={inputCls}>
                  {Array.from({ length: 12 }, (_, i) => (
                    <option key={i} value={i}>
                      {new Date(2026, i, 1).toLocaleDateString('en-US', { month: 'long' })}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <div className="flex-1">
              <Field label={repeat === 'yearly' ? 'Day (optional)' : 'Due every month on day (optional)'}>
                <input inputMode="numeric" value={due} onChange={(e) => setDue(e.target.value.replace(/\D/g, ''))} placeholder="Leave blank if it varies" className={inputCls} />
              </Field>
            </div>
          </div>
        )}
        <label className="flex items-center justify-between rounded-[12px] bg-black/[.04] px-3.5 py-3">
          <span>
            <span className="block text-[16px]">Parents pay this</span>
            <span className="text-[13px] text-[var(--label-2)]">Tracked only, never taken from your accounts</span>
          </span>
          <input type="checkbox" checked={parents} onChange={(e) => setParents(e.target.checked)} className="size-6 accent-[#af52de]" />
        </label>
        <div>
          <span className="mb-1 block text-[13px] font-semibold text-[var(--label-2)] uppercase">Shared with (optional)</span>
          <SharePeopleEditor share={share} setShare={setShare} total={parseFloat(amount) || 0} />
        </div>
        <Field label="Category">
          <Chips value={category} onChange={setCategory} options={CATEGORIES.filter((c) => !c.income).map((c) => ({ v: c.id, label: `${c.label}` }))} />
        </Field>
        <motion.button whileTap={{ scale: 0.97 }} disabled={!name.trim()} onClick={() => onSave({ name: name.trim(), amount: parseFloat(amount) || 0, ...(repeat === 'once' && onceDate ? { dueDay: Number(onceDate.slice(8)), dueMonth: Number(onceDate.slice(5, 7)) - 1, dueYear: Number(onceDate.slice(0, 4)) } : { dueDay: dueN, dueMonth: repeat === 'yearly' ? dueMonth : undefined }), repeat, category, parents, share: share.filter((p) => p.name.trim() && parseFloat(p.amount) > 0).map((p) => ({ name: p.name.trim(), amount: parseFloat(p.amount), ...(p.paidUntil ? { paidUntil: p.paidUntil, since: p.since ?? Date.now() } : { since: p.since ?? Date.now() }) })) })} className="w-full rounded-[12px] py-3.5 text-[17px] font-semibold text-white disabled:opacity-40" style={{ background: GREEN }}>
          Save bill
        </motion.button>
        {onConvert && (
          <button onClick={onConvert} className="w-full rounded-[12px] bg-black/[.05] py-3 text-[16px] font-semibold text-[#007aff]">
            <Glyph e="🏷️" /> Move to Loans
          </button>
        )}
        {onDelete && (
          <button onClick={onDelete} className="w-full py-2 text-[16px] text-[#ff3b30]">
            Delete bill
          </button>
        )}
      </div>
    </BottomSheet>
  )
}

function IncomeSheet({ open, b, accounts, onClose, onSave, onDelete, fx }: { open: boolean; b?: Bill; accounts: Account[]; onClose: () => void; onSave: (b: Omit<Bill, 'id'>) => void; onDelete?: () => void; fx: UsdRate }) {
  const [cur, setCur] = useState<'PHP' | 'USD'>('PHP')
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [days, setDays] = useState('15, 30')
  const [weekly, setWeekly] = useState(true)
  const [weekday, setWeekday] = useState(2)
  const [orNext, setOrNext] = useState(true)
  const [account, setAccount] = useState('')
  const [category, setCategory] = useState('salary')
  useEffect(() => {
    if (!open) return
    setName(b?.name ?? '')
    setAmount(b ? String(b.amount) : '')
    setCur(b?.currency === 'USD' ? 'USD' : 'PHP')
    setDays((b?.days ?? [b?.dueDay ?? 15, ...(b ? [] : [30])]).join(', '))
    setAccount(b?.account ?? mainAccount(accounts)?.id ?? '')
    setCategory(b?.category ?? 'salary')
    setWeekly(b ? b.weekday != null : true)
    setWeekday(b?.weekday ?? 2)
    setOrNext(b ? !!b.orNextDay : true)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const dayList = [...new Set(days.split(/[^0-9]+/).map((x) => parseInt(x)).filter((x) => x >= 1 && x <= 31))].sort((x, y) => x - y)
  return (
    <BottomSheet open={open} onOpenChange={(o) => !o && onClose()} snapPoints={[0.85]} className="ios-sheet lg:max-w-[520px]" title={b ? 'Edit income' : 'Add regular income'}>
      <div className="space-y-5 pb-10">
        <Field label="Name">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Lunatik salary" className={inputCls} />
        </Field>
        <Field label="Amount each payday">
          <div className="flex gap-2">
            <div className="flex shrink-0 rounded-[10px] bg-black/[.05] p-[3px]">
              {(['PHP', 'USD'] as const).map((c) => (
                <button key={c} type="button" onClick={() => setCur(c)} className={`rounded-[8px] px-3 text-[14px] font-semibold ${cur === c ? 'bg-white shadow-sm' : 'text-[var(--label-2)]'}`}>
                  {c === 'USD' ? '$' : '₱'}
                </button>
              ))}
            </div>
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(decimalText(e.target.value))} placeholder="0" className={inputCls} />
          </div>
          {cur === 'USD' && parseFloat(amount) > 0 && fx.rate > 0 && <p className="mt-1 text-[13px] text-[var(--label-2)]">≈ {peso(Math.round(parseFloat(amount) * fx.rate))} at ₱{fx.rate.toFixed(2)}/$. Counted in pesos at the day’s rate.</p>}
        </Field>
        <Field label="How often">
          <Chips value={weekly ? 'w' : 'm'} onChange={(v) => setWeekly(v === 'w')} options={[{ v: 'w', label: 'Every week' }, { v: 'm', label: 'Set days of the month' }]} />
        </Field>
        {weekly ? (
          <>
            <Field label="Payday">
              <Chips value={String(weekday)} onChange={(v) => setWeekday(Number(v))} options={WEEKDAYS.map((d, i) => ({ v: String(i), label: d.slice(0, 3) }))} />
            </Field>
            <label className="flex items-center justify-between rounded-[12px] bg-black/[.04] px-3.5 py-3">
              <span className="text-[16px]">Sometimes lands the next day ({WEEKDAYS[(weekday + 1) % 7]})</span>
              <input type="checkbox" checked={orNext} onChange={(e) => setOrNext(e.target.checked)} className="size-6 accent-[#34c759]" />
            </label>
          </>
        ) : (
          <Field label="Paydays (day of the month)">
            <input value={days} onChange={(e) => setDays(e.target.value)} placeholder="e.g. 15, 30" className={inputCls} />
          </Field>
        )}
        <Field label="Goes into">
          <Chips value={account} onChange={setAccount} options={accounts.filter((a) => !isOwed(a.kind)).map((a) => ({ v: a.id, label: a.name }))} />
        </Field>
        <Field label="Type">
          <Chips value={category} onChange={setCategory} options={CATEGORIES.filter((c) => c.income).map((c) => ({ v: c.id, label: `${c.label}` }))} />
        </Field>
        <motion.button whileTap={{ scale: 0.97 }} disabled={!name.trim() || !(parseFloat(amount) > 0) || (!weekly && !dayList.length)} onClick={() => onSave({ ...(weekly ? { kind: 'income' as const, name: name.trim(), amount: parseFloat(amount), dueDay: 1, weekday, orNextDay: orNext, account: account || undefined, category } : { kind: 'income' as const, name: name.trim(), amount: parseFloat(amount), dueDay: dayList[0], days: dayList, account: account || undefined, category }), currency: cur === 'USD' ? 'USD' : undefined })} className="w-full rounded-[12px] py-3.5 text-[17px] font-semibold text-white disabled:opacity-40" style={{ background: GREEN }}>
          Save income
        </motion.button>
        {onDelete && (
          <button onClick={onDelete} className="w-full py-2 text-[16px] text-[#ff3b30]">
            Delete
          </button>
        )}
      </div>
    </BottomSheet>
  )
}

function GoalSheet({ open, g, onClose, onSave, onDelete }: { open: boolean; g?: Goal; onClose: () => void; onSave: (g: Omit<Goal, 'id'>) => void; onDelete?: () => void }) {
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState('🎯')
  const [target, setTarget] = useState('')
  const [saved, setSaved] = useState('')
  const [by, setBy] = useState('')
  useEffect(() => {
    if (!open) return
    setName(g?.name ?? '')
    setEmoji(g?.emoji ?? '🎯')
    setTarget(g?.target ? String(g.target) : '')
    setSaved(g?.saved ? String(g.saved) : '')
    setBy(g?.by ?? '')
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <BottomSheet open={open} onOpenChange={(o) => !o && onClose()} snapPoints={[0.9]} className="ios-sheet lg:max-w-[520px]" title={g ? 'Edit goal' : 'What are you saving for?'}>
      <div className="space-y-5 pb-10">
        {!g && (
          <div className="flex flex-wrap gap-2">
            {GOAL_PRESETS.map((p) => (
              <button key={p.name} onClick={() => { setName(p.name); setEmoji(p.emoji) }} className="rounded-full bg-black/[.05] px-3.5 py-2 text-[15px]">
                <Glyph e={p.emoji} /> {p.name}
              </button>
            ))}
          </div>
        )}
        <Field label="Icon">
          <div className="flex flex-wrap gap-2">
            {['🎯', '🐷', '✈', '🎁', '📱', '💻', '🏦', '🛟', '🎄', '🌸', '🛍', '🎤'].map((x) => (
              <button key={x} type="button" onClick={() => setEmoji(x)} aria-label="Goal icon" className={`grid size-10 place-items-center rounded-[10px] text-[20px] ${emoji === x ? 'bg-[#007aff]/15 ring-2 ring-[#007aff]' : 'bg-black/[.05]'}`}>
                <Glyph e={x} />
              </button>
            ))}
          </div>
        </Field>
        <div className="flex gap-3">
          <div className="flex-1">
            <Field label="Saving for">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Seoul trip" className={inputCls} />
            </Field>
          </div>
        </div>
        <Field label="Target amount">
          <input inputMode="decimal" value={target} onChange={(e) => setTarget(decimalText(e.target.value))} placeholder="e.g. 50000" className={inputCls} />
        </Field>
        <Field label="Already saved">
          <input inputMode="decimal" value={saved} onChange={(e) => setSaved(decimalText(e.target.value))} placeholder="0" className={inputCls} />
        </Field>
        <Field label="Target date (optional)">
          <input type="date" value={by} onChange={(e) => setBy(e.target.value)} className={inputCls} />
        </Field>
        <motion.button whileTap={{ scale: 0.97 }} disabled={!name.trim() || !(parseFloat(target) > 0)} onClick={() => onSave({ name: name.trim(), emoji, target: parseFloat(target), saved: parseFloat(saved) || 0, by: by || undefined })} className="w-full rounded-[12px] py-3.5 text-[17px] font-semibold text-white disabled:opacity-40" style={{ background: GREEN }}>
          Save goal
        </motion.button>
        {onDelete && (
          <button onClick={onDelete} className="w-full py-2 text-[16px] text-[#ff3b30]">
            Delete goal
          </button>
        )}
      </div>
    </BottomSheet>
  )
}

function AddToGoalSheet({ g, onClose, onSave }: { g: Goal | null; onClose: () => void; onSave: (amount: number) => void }) {
  const [amt, setAmt] = useState('')
  useEffect(() => {
    if (g) setAmt(goalPace(g).perWeek ? String(goalPace(g).perWeek) : '')
  }, [g])
  return (
    <BottomSheet open={!!g} onOpenChange={(o) => !o && onClose()} snapPoints={['auto']} className="ios-sheet lg:max-w-[480px]" title={g ? `Add to ${g.name}` : ''} description="Money you set aside for this goal.">
      <div className="space-y-4 pb-10">
        <div className="flex items-center gap-2 rounded-[16px] bg-black/[.04] px-4 py-3">
          <span className="text-[28px] font-bold text-[var(--label-2)]">₱</span>
          <input autoFocus inputMode="decimal" value={amt} onChange={(e) => setAmt(decimalText(e.target.value))} placeholder="0" className="w-full bg-transparent text-[32px] font-bold tabular-nums outline-none" />
        </div>
        <motion.button whileTap={{ scale: 0.97 }} disabled={!(parseFloat(amt) > 0)} onClick={() => onSave(parseFloat(amt))} className="w-full rounded-[12px] py-3.5 text-[17px] font-semibold text-white disabled:opacity-40" style={{ background: GREEN }}>
          Add to goal
        </motion.button>
      </div>
    </BottomSheet>
  )
}

function BudgetSheet({ open, budgets, onClose, onSave }: { open: boolean; budgets: Record<string, number>; onClose: () => void; onSave: (b: Record<string, number>) => void }) {
  const [vals, setVals] = useState<Record<string, string>>({})
  useEffect(() => {
    if (open) setVals(Object.fromEntries(Object.entries(budgets).map(([k, v]) => [k, String(v)])))
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <BottomSheet open={open} onOpenChange={(o) => !o && onClose()} snapPoints={[0.92]} className="ios-sheet lg:max-w-[520px]" title="Monthly budgets" description="Leave blank for no limit.">
      <div className="space-y-2 pb-10">
        {CATEGORIES.filter((c) => !c.income).map((c) => (
          <label key={c.id} className="flex items-center gap-3 rounded-[12px] bg-black/[.035] px-3.5 py-2">
            <span className="flex-1 text-[16px]">
              <Glyph e={c.emoji} /> {c.label}
            </span>
            <span className="text-[var(--label-2)]">₱</span>
            <input inputMode="decimal" value={vals[c.id] ?? ''} onChange={(e) => setVals({ ...vals, [c.id]: decimalText(e.target.value) })} placeholder="—" className="w-24 bg-transparent text-right text-[17px] tabular-nums outline-none" />
          </label>
        ))}
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={() => onSave(Object.fromEntries(Object.entries(vals).map(([k, v]) => [k, parseFloat(v) || 0]).filter(([, v]) => (v as number) > 0)))}
          className="mt-3 w-full rounded-[12px] py-3.5 text-[17px] font-semibold text-white"
          style={{ background: GREEN }}
        >
          Save budgets
        </motion.button>
      </div>
    </BottomSheet>
  )
}

export function MoneyAutomateSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const base = 'https://phoebegrace.github.io/healthy-life-tracker/?spend='
  const steps = [
    ['Open Shortcuts → Automation → +', 'Choose “Message”. Set Sender to your bank or GCash (the name its texts come from). Set “Message Contains” to a word they always use, like “sent” or “paid”. Turn on Run Immediately.'],
    ['Find the amount', 'Add “Match Text” with pattern  (?:PHP|P|₱)\\s?([\\d,]+(?:\\.\\d{2})?)  on the Shortcut Input’s message. Then “Get Group at Index” 1.'],
    ['Open the app with it', `Add “Text”: ${base}  then the Group bubble, then  &from=GCash&note=  and the Shortcut Input message. Then “Open URLs” with that Text.`],
    ['Test it', 'Send yourself ₱1 or wait for the next text. Life Journal opens and shows “Expense logged”. You can fix the category in the Money tab.'],
  ]
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} snapPoints={[0.92]} className="ios-sheet lg:max-w-[540px]" title="Log spending automatically" description="Banks and GCash don’t let other apps read your account, but iPhone can react to their texts.">
      <ol className="space-y-3 pb-10">
        {steps.map(([t, d], i) => (
          <li key={t} className="flex gap-3 rounded-[14px] bg-black/[.04] p-3.5">
            <span className="grid size-7 shrink-0 place-items-center rounded-full text-[14px] font-bold text-white" style={{ background: GREEN }}>
              {i + 1}
            </span>
            <span>
              <span className="block text-[16px] font-semibold">{t}</span>
              <span className="block text-[14px] leading-snug break-words text-[var(--label-2)]">{d}</span>
            </span>
          </li>
        ))}
        <li className="px-1 text-[13px] leading-snug text-[var(--label-2)]">
          Other links that work: <b>?income=500&amp;to=BDO</b> for money in. The account name just needs to match one of yours. The category is guessed from the note (Jollibee → Food, Grab → Transport, Meralco → Bills).
        </li>
      </ol>
    </BottomSheet>
  )
}

export { Plus }

const monthName = (m: string) => new Date(`${m}-01T00:00:00`).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
const addMonths = (m: string, n: number) => {
  const d = new Date(`${m}-01T00:00:00`)
  d.setMonth(d.getMonth() + n)
  return monthKey(d)
}

/** Log what's due for a month, for loans whose payment changes month to month (e.g. SPayLater). */
/** Set or clear (null) one month's amount. */
function setMonth(months: Record<string, number> | undefined, m: string, amt: number | null) {
  const next = { ...months }
  if (amt == null) delete next[m]
  else next[m] = amt
  return next
}

/** This month's amount, plus a month-by-month schedule for loans like SPayLater where each month is different. */
function MonthAmount({ from, months, usual, until, onLog, onUntil, ongoing }: { onUntil?: (u: string) => void; ongoing?: boolean; from: string; months?: Record<string, number>; usual: number; until?: string; onLog: (month: string, amount: number | null) => void }) {
  const now = monthKey(new Date())
  const [open, setOpen] = useState(false)
  const short = (k: string) => monthName(k).split(' ')[0].slice(0, 3)
  const label = from === now ? 'This month' : from > now ? `Next · ${short(from)}` : `Overdue since ${short(from)}`
  // Months to show: this month to the last payment (or 12 months), plus any month you logged further ahead.
  const lastLogged = Object.keys(months ?? {}).filter((k) => k >= now).sort().pop()
  // Ongoing loans list up to the last month you set (or the last month with a bill); others run to the end month or 12 months.
  const ongoingEnd = until || (lastLogged && lastLogged > from ? lastLogged : from)
  let end = ongoing ? (ongoingEnd >= from ? ongoingEnd : from) : until && until >= from ? until : addMonths(from, 11)
  if (lastLogged && lastLogged > end) end = lastLogged
  const list: string[] = []
  for (let k = from; k <= end && list.length < 36; k = addMonths(k, 1)) list.push(k)
  // Ongoing: a month you didn't type follows the month before.
  const carried = ongoing ? Object.fromEntries(ongoingSchedule({ months, billsUntil: end }, from)) : {}
  const amtOf = (k: string) => (ongoing ? carried[k] ?? 0 : months?.[k] ?? usual)
  const cur = amtOf(from)
  const ahead = list.filter((k) => k !== from && months?.[k] != null)
  const total = list.reduce((s, k) => s + amtOf(k), 0)
  return (
    <div className="mt-2 rounded-[12px] bg-black/[.035] px-3 py-2">
      <div className="flex items-center justify-between gap-2 text-[14px]">
        <span className="min-w-0">
          <span className="text-[var(--label-2)]">{label}: </span>
          <span className="font-semibold tabular-nums">{cur ? peso(cur) : 'not set'}</span>

        </span>
        <button onClick={() => setOpen((o) => !o)} className="shrink-0 text-[14px] font-semibold text-[#007aff]">
          {open ? 'Done' : 'Monthly amounts'}
        </button>
      </div>
      {!open && ahead.length > 0 && (
        <p className="mt-0.5 truncate text-[12px] text-[var(--label-2)] tabular-nums">{ahead.slice(0, 4).map((k) => `${monthName(k).split(' ')[0].slice(0, 3)} ${peso(months![k])}`).join(' · ')}{ahead.length > 4 ? ' …' : ''}</p>
      )}
      {open && (
        <div className="mt-2">
          <p className="mb-1.5 text-[12px] leading-snug text-[var(--label-2)]">{ongoing ? 'Pick the last month with a bill, then type each month’s amount from your app.' : `Type each month’s amount from your app. Empty months use ${usual ? peso(usual) : 'the usual amount'}.`}</p>
          {ongoing && (
            <label className="mb-1.5 flex items-center justify-between gap-2 rounded-[10px] bg-white px-2.5 py-1.5">
              <span className="text-[14px]">Bills until</span>
              <input
                type="month"
                value={ongoingEnd}
                min={from}
                onChange={(e) => e.target.value && onUntil?.(e.target.value)}
                aria-label="Last month with a bill" className="rounded-[8px] bg-black/[.05] px-2 py-1.5 text-[15px]" />
            </label>
          )}
          <div className="divide-y divide-black/[.06] rounded-[10px] bg-white">
            {list.map((k) => (
              <label key={k + (months?.[k] ?? '')} className="flex items-center gap-2 px-2.5 py-1.5">
                <span className="flex-1 text-[14px]">{monthName(k)}{k === now ? <span className="text-[12px] text-[var(--label-2)]"> · this month</span> : null}</span>
                <input
                  inputMode="decimal"
                  defaultValue={months?.[k] ?? ''}
                  placeholder={ongoing ? (amtOf(k) ? String(amtOf(k)) : '₱') : usual ? String(usual) : '₱'}
                  aria-label={`Amount for ${monthName(k)}`}
                  onChange={(e) => (e.target.value = decimalText(e.target.value))}
                  data-ongoing={ongoing ? '1' : undefined}
                  onBlur={(e) => {
                    const v = e.target.value.trim()
                    const n = v === '' ? null : parseFloat(v)
                    if (n === (months?.[k] ?? null)) return
                    onLog(k, n != null && !isNaN(n) ? n : null)
                  }}
                  className="w-[110px] rounded-[8px] bg-black/[.05] px-2 py-1.5 text-right text-[16px] tabular-nums outline-none"
                />
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-[12px] text-[var(--label-2)] tabular-nums">
            {list.length} month{list.length === 1 ? '' : 's'} · {peso(total)} in all
          </p>
        </div>
      )}
    </div>
  )
}

/** Each loan inside an account (e.g. SLoan), with its own due date and progress. */
function LoanParts({ a, txs, onPay, onLogMonth }: { a: Account; txs: Tx[]; onPay: (p: LoanPart) => void; onLogMonth: (p: LoanPart, month: string, amount: number | null) => void }) {
  const now = new Date()
  const parts = [...(a.parts ?? [])].sort((x, y) => x.dueDay - y.dueDay)
  return (
    <div className="mt-2.5 space-y-2">
      {parts.map((p) => {
        const pp = partProgress(a, p, txs, now)
        const amount = dueFor(p, monthKey(now), p.monthly)
        const pct = pp.term ? Math.min(1, pp.paid / pp.term) : 0
        return (
          <div key={p.id} className={`rounded-[12px] bg-black/[.035] p-3 ${pp.active ? '' : 'opacity-60'}`}>
            <div className="flex items-center gap-2">
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold">{p.name}</span>
                <span className="block text-[13px] text-[var(--label-2)] tabular-nums">
                  {peso(amount)}/mo · due {dueLabel(p.dueDay, pp.paidThisMonth || p.dueDay < now.getDate() ? (pp.unpaid ? 0 : 1) : 0)}
                  {!pp.active ? ' · finished' : ''}
                </span>
              </span>
              {pp.active && !pp.paidThisMonth && a.owner && a.payer === 'owner' && <AskPaid small onYes={() => onPay(p)} />}
              {pp.active && !pp.paidThisMonth && !(a.owner && a.payer === 'owner') && (
                <motion.button whileTap={{ scale: 0.94 }} onClick={() => onPay(p)} className="rounded-full px-3 py-1.5 text-[14px] font-semibold text-white" style={{ background: a.owner && a.payer === 'owner' ? '#af52de' : BLUE }}>
                  {a.owner && a.payer === 'owner' ? 'Paid' : 'Pay'}
                </motion.button>
              )}
              {pp.active && pp.paidThisMonth && (
                <span className="text-[13px] font-semibold text-[#248a3d]">
                  Paid <Glyph e="✓" />
                </span>
              )}
            </div>
            {pp.term > 0 && (
              <>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/[.07]">
                  <motion.div className="h-full rounded-full" style={{ background: GREEN }} initial={{ width: 0 }} animate={{ width: `${pct * 100}%` }} />
                </div>
                <p className="mt-1 flex justify-between text-[12px]">
                  <span className="text-[var(--label-2)] tabular-nums">
                    {pp.paid}/{pp.term} paid{pp.monthsLeft ? ` · ${pp.monthsLeft} to go` : ''}
                    {pp.endDate ? ` · ends ${pp.endDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}` : ''}
                  </span>
                  {pp.unpaid > 0 && <span className="font-semibold text-[#ff3b30]">{pp.unpaid} unpaid</span>}
                </p>
              </>
            )}
            {pp.active && <MonthAmount from={firstUnpaidMonth(a, txs, p)} months={p.months} until={p.endMonth} usual={p.monthly} onLog={(m, v) => onLogMonth(p, m, v)} />}
          </div>
        )
      })}
    </div>
  )
}

/** Tap several options, then add them together. */
function MultiPick({ options, cta, onDone }: { options: string[]; cta: (n: number) => string; onDone: (picked: string[]) => void }) {
  const [picked, setPicked] = useState<string[]>([])
  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = picked.includes(o)
          return (
            <button key={o} onClick={() => setPicked(on ? picked.filter((x) => x !== o) : [...picked, o])} className={`rounded-full px-3.5 py-2 text-[15px] ${on ? 'font-semibold text-white' : 'bg-black/[.05]'}`} style={on ? { background: GREEN } : undefined}>
              {on && picked[0] === o && options.length > 10 ? '★ ' : ''}
              {o}
            </button>
          )
        })}
      </div>
      <motion.button whileTap={{ scale: 0.97 }} disabled={!picked.length} onClick={() => onDone(picked)} className="mt-3 w-full rounded-[12px] py-3 text-[17px] font-semibold text-white disabled:opacity-40" style={{ background: GREEN }}>
        {cta(picked.length)}
      </motion.button>
    </div>
  )
}

/** "Paid?" for loans someone else pays: asks before logging it. */
function AskPaid({ onYes, small }: { onYes: () => void; small?: boolean }) {
  const [ask, setAsk] = useState(false)
  const size = small ? 'px-3 py-1.5 text-[14px]' : 'px-3.5 py-1.5 text-[15px]'
  if (!ask)
    return (
      <motion.button whileTap={{ scale: 0.94 }} onClick={() => setAsk(true)} className={`shrink-0 rounded-full bg-[#af52de] font-semibold text-white ${size}`}>
        Paid?
      </motion.button>
    )
  return (
    <span className="flex shrink-0 flex-col items-end gap-1">
      <span className="text-[12px] leading-none text-[var(--label-2)]">Already paid for this?</span>
      <span className="flex gap-1.5">
      <button onClick={() => setAsk(false)} className={`rounded-full bg-black/[.06] font-semibold ${size}`}>
        No
      </button>
      <motion.button
        whileTap={{ scale: 0.94 }}
        onClick={() => {
          setAsk(false)
          onYes()
          toast.success('Marked as paid')
        }}
        className={`rounded-full bg-[#af52de] font-semibold text-white ${size}`}
      >
        Yes
      </motion.button>
      </span>
    </span>
  )
}

const monthLong = (k: string) => new Date(k + '-01T00:00').toLocaleDateString('en-US', { month: 'short', year: k.slice(0, 4) === String(new Date().getFullYear()) ? undefined : 'numeric' })

/** Everyone who's behind on their share, across all shared bills. */
function OwedToYou({ data, onOpen }: { data: MoneyData; onOpen: (b: Bill) => void }) {
  const rows = sharedBills(data).flatMap((b) => shareStatus(b, data.txs).people.filter((p) => p.owe > 0).map((p) => ({ b, p }))).sort((x, y) => y.p.owe - x.p.owe)
  if (!rows.length) return null
  const total = rows.reduce((s, r) => s + r.p.owe, 0)
  return (
    <Section title="Owed to you" action={<span className="text-[17px] font-semibold text-[#ff9500] tabular-nums">{peso(total)}</span>} footer="Tap one to log a payment under its bill or loan.">
      <div className="divide-y divide-black/[.06]">
        {rows.map(({ b, p }) => (
          <button key={b.id + p.name} onClick={() => onOpen(b)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[16px] font-semibold">{p.name}</span>
              <span className="block truncate text-[13px] text-[var(--label-2)]">
                {b.name} · {p.behind} month{p.behind === 1 ? '' : 's'} unpaid{p.owesSince ? ` since ${monthLong(p.owesSince)}` : ''}
              </span>
            </span>
            <span className="shrink-0 text-[16px] font-semibold text-[#ff9500] tabular-nums">{peso(p.owe)}</span>
          </button>
        ))}
      </div>
    </Section>
  )
}

/** In the bill form: has this person already paid you, how far ahead, or since when they haven't. */
function SharePaidPick({ value, onChange, amount }: { value?: string; onChange: (v: string | undefined) => void; amount: number }) {
  const now = monthKey(new Date())
  const prev = (() => { const d = new Date(); return monthKey(new Date(d.getFullYear(), d.getMonth() - 1, 1)) })()
  const custom = !!value && value !== now && value !== prev
  const gap = value ? (() => { const [vy, vm] = value.split('-').map(Number); const [ny, nm] = now.split('-').map(Number); return (ny - vy) * 12 + (nm - vm) })() : 1
  return (
    <div className="space-y-1 pl-1">
      <div className="flex flex-wrap items-center gap-1.5">
        {[
          { v: now, l: 'Paid this month' },
          { v: undefined as string | undefined, l: 'Owes this month' },
        ].map((o) => (
          <button key={o.l} type="button" onClick={() => onChange(o.v)} className={`rounded-full px-2.5 py-1 text-[13px] ${(o.v === now ? value === now : !value || value === prev) ? 'bg-[#34c759] font-semibold text-white' : 'bg-black/[.05]'}`}>
            {o.l}
          </button>
        ))}
        <label className={`flex items-center gap-1 rounded-full py-0.5 pr-1 pl-2.5 text-[13px] ${custom ? 'bg-[#34c759] font-semibold text-white' : 'bg-black/[.05]'}`}>
          Last paid for
          <input type="month" value={custom ? value : ''} onChange={(e) => onChange(e.target.value || undefined)} aria-label="Last month they paid for" className="w-[136px] bg-transparent text-[13px]" />
        </label>
      </div>
      {custom && (
        <p className={`text-[12px] ${gap > 0 ? 'text-[#ff9500]' : 'text-[#248a3d]'}`}>
          {gap > 0 ? `Owes ${gap} month${gap === 1 ? '' : 's'}${amount ? ` · ${peso(gap * amount)}` : ''} (${monthLong(addMonthKey(value!, 1))}–${monthLong(now)})` : `Paid ${-gap} month${gap === -1 ? '' : 's'} ahead`}
        </p>
      )}
    </div>
  )
}

const addMonthKey = (k: string, n: number) => {
  const [y, m] = k.split('-').map(Number)
  return monthKey(new Date(y, m - 1 + n, 1))
}

/** Keeps what's typed in an amount field as a clean decimal: a comma from the phone keypad counts as the decimal point, and only the first point is kept. */
function decimalText(s: string, allowMinus = false) {
  let v = s.replace(/,/g, '.').replace(allowMinus ? /[^0-9.-]/g : /[^0-9.]/g, '')
  const i = v.indexOf('.')
  if (i >= 0) v = v.slice(0, i + 1) + v.slice(i + 1).replace(/\./g, '')
  if (allowMinus) v = (v.startsWith('-') ? '-' : '') + v.replace(/-/g, '')
  return v
}

/** In the loan form: every month of the loan with its own amount, added up. */
function LoanMonthsEditor({ start, term, paid, usual, values, onChange }: { start: string; term: number; paid: number; usual: number; values: Record<string, string>; onChange: (v: Record<string, string>) => void }) {
  const list = Array.from({ length: term }, (_, i) => addMonths(start, i))
  const amt = (k: string) => (values[k] !== undefined && values[k] !== '' ? parseFloat(values[k]) || 0 : usual)
  const total = list.reduce((s, k) => s + amt(k), 0)
  const left = list.slice(paid).reduce((s, k) => s + amt(k), 0)
  return (
    <div className="rounded-[14px] bg-black/[.035] p-3">
      <p className="text-[15px] font-semibold">Each month</p>
      <p className="mb-2 text-[12.5px] leading-snug text-[var(--label-2)]">If the amount changes month to month (like SPayLater), type each one. Empty months use the monthly payment{usual ? ` (${peso(usual)})` : ''}.</p>
      <div className="divide-y divide-black/[.06] rounded-[10px] bg-white">
        {list.map((k, i) => (
          <label key={k} className={`flex items-center gap-2 px-2.5 py-1.5 ${i < paid ? 'opacity-50' : ''}`}>
            <span className="flex-1 text-[15px]">
              {monthName(k)}
              {i < paid && <span className="text-[12px] text-[#248a3d]"> · paid</span>}
            </span>
            <input
              inputMode="decimal"
              value={values[k] ?? ''}
              placeholder={usual ? String(usual) : '₱'}
              onChange={(e) => onChange({ ...values, [k]: decimalText(e.target.value) })}
              aria-label={`Amount for ${monthName(k)}`}
              className="w-[110px] rounded-[8px] bg-black/[.05] px-2 py-1.5 text-right text-[16px] tabular-nums outline-none"
            />
          </label>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[14px] tabular-nums">
        <span className="text-[var(--label-2)]">Total {peso(total)}</span>
        <span className="font-semibold">Left to pay {peso(left)}</span>
      </div>
    </div>
  )
}

/** In the loan form, for ongoing loans like SPayLater: only the months you add, each with its own bill. */
function OngoingMonthsEditor({ values, onChange, initialUntil, onUntil }: { values: Record<string, string>; onChange: (v: Record<string, string>) => void; initialUntil?: string; onUntil: (u: string) => void }) {
  const now = monthKey(new Date())
  const filled = Object.keys(values).filter((k) => k >= now && values[k] !== '').sort()
  const [until, setUntil] = useState(initialUntil && initialUntil >= now ? initialUntil : filled.length ? filled[filled.length - 1] : now)
  const list: string[] = []
  for (let k = now; k <= (until >= now ? until : now) && list.length < 36; k = addMonths(k, 1)) list.push(k)
  // A month you leave empty follows the month before (shown in grey); type to change it.
  const nums = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== '' && !isNaN(parseFloat(v))).map(([k, v]) => [k, parseFloat(v)]))
  const carried = Object.fromEntries(ongoingSchedule({ months: nums, billsUntil: list[list.length - 1] }, now))
  const total = list.reduce((s, k) => s + (carried[k] ?? 0), 0)
  return (
    <div className="rounded-[14px] bg-black/[.035] p-3">
      <p className="text-[15px] font-semibold">Monthly bills</p>
      <p className="mb-2 text-[12.5px] leading-snug text-[var(--label-2)]">Pick the last month that has a bill and type the amounts. A month you leave empty follows the month before (in grey).</p>
      <label className="mb-2 flex items-center justify-between gap-2 rounded-[10px] bg-white px-2.5 py-1.5">
        <span className="text-[15px]">Bills until</span>
        <input
          type="month"
          value={until}
          min={now}
          onChange={(e) => {
            const u = e.target.value || now
            setUntil(u)
            onUntil(u)
          }}
          aria-label="Last month with a bill" className="rounded-[8px] bg-black/[.05] px-2 py-1.5 text-[15px]" />
      </label>
      <div className="divide-y divide-black/[.06] rounded-[10px] bg-white">
        {list.map((k) => (
          <label key={k} className="flex items-center gap-2 px-2.5 py-1.5">
            <span className="flex-1 text-[15px]">
              {monthName(k)}
              {k === now && <span className="text-[12px] text-[var(--label-2)]"> · this month</span>}
            </span>
            <input inputMode="decimal" value={values[k] ?? ''} placeholder={carried[k] ? String(carried[k]) : '₱'} onChange={(e) => onChange({ ...values, [k]: decimalText(e.target.value) })} aria-label={`Bill for ${monthName(k)}`} className="w-[110px] rounded-[8px] bg-black/[.05] px-2 py-1.5 text-right text-[16px] tabular-nums outline-none" />
          </label>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between text-[14px] tabular-nums">
        <span className="text-[var(--label-2)]">{list.length} month{list.length === 1 ? '' : 's'}</span>
        <span className="font-semibold">Total {peso(total)}</span>
      </div>
    </div>
  )
}

type ShareDraft = { name: string; amount: string; paidUntil?: string; since?: number }
/** People who pay part of a bill or loan: name, their monthly part, and whether they've paid. */
function SharePeopleEditor({ share, setShare, total }: { share: ShareDraft[]; setShare: (s: ShareDraft[]) => void; total: number }) {
  return (
    <div className="space-y-2">
      {share.map((p, i) => (
        <div key={i} className="space-y-1.5">
          <div className="grid grid-cols-[minmax(0,1fr)_120px_40px] gap-2">
            <input value={p.name} onChange={(e) => setShare(share.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} placeholder="Name" className={`${inputCls} min-w-0`} />
            <input inputMode="decimal" value={p.amount} onChange={(e) => setShare(share.map((x, j) => (j === i ? { ...x, amount: decimalText(e.target.value) } : x)))} placeholder="₱ they pay" className={`${inputCls} min-w-0`} />
            <button type="button" aria-label="Remove person" onClick={() => setShare(share.filter((_, j) => j !== i))} className="grid place-items-center text-[#ff3b30]">
              <Trash2 className="size-4" />
            </button>
          </div>
          <SharePaidPick amount={parseFloat(p.amount) || 0} value={p.paidUntil} onChange={(v) => setShare(share.map((x, j) => (j === i ? { ...x, paidUntil: v, since: Date.now() } : x)))} />
        </div>
      ))}
      <button type="button" onClick={() => setShare([...share, { name: '', amount: '' }])} className="text-[15px] font-semibold text-[#007aff]">
        + Add person
      </button>
      {share.length > 0 && total > 0 && <p className="text-[13px] text-[var(--label-2)]">Your part: {peso(Math.max(0, total - share.reduce((s, p) => s + (parseFloat(p.amount) || 0), 0)))} a month</p>}
    </div>
  )
}

/** Weekly pay is shown per week first, so the monthly average isn't confusing. */
function incomeLine(bills: Bill[]) {
  const inc = bills.filter((b) => b.kind === 'income')
  const weekly = inc.filter((b) => b.weekday != null).reduce((s, b) => s + billPhp(b), 0)
  const month = Math.round(expectedMonthlyIncome(bills))
  const other = inc.some((b) => b.weekday == null)
  if (!weekly) return `About ${peso(month)} a month on average. Tap “Received” when it lands.`
  return `${peso(Math.round(weekly))} a week. That’s about ${peso(month)} a month${other ? ' with your other income' : ''} (52 weeks ÷ 12). Tap “Received” when it lands.`
}

/** Top of the Loans list: what's due this month and what's left on the loans you pay. */
function LoansSummary({ data, loans }: { data: MoneyData; loans: Account[] }) {
  const mine = loans.filter((a) => !(a.owner && a.payer === 'owner'))
  const ids = new Set(mine.map((a) => a.id))
  // Same rule as the Dues summary: this month's loan payments that are due, paid or not yet.
  const items = billStatus(data.bills, data.txs, new Date(), data.accounts).filter((s) => s.bill.loan && ids.has(s.bill.loan) && !s.nextMonth && s.bill.amount > 0 && (!s.dueAt || monthKey(s.dueAt) === monthKey(new Date())))
  const due = items.filter((s) => !s.paid).reduce((x, s) => x + s.bill.amount, 0)
  const paid = items.filter((s) => s.paid).reduce((x, s) => x + s.bill.amount, 0)
  const left = mine.reduce((x, a) => x + Math.max(0, loanProgress(a, data.txs).left), 0)
  const family = loans.length - mine.length
  return (
    <div className="border-b border-black/[.06] px-4 py-3">
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-[12px] bg-black/[.04] px-3 py-2">
          <p className="text-[12px] text-[var(--label-2)]">Still to pay this month</p>
          <p className="text-[clamp(15px,4.6vw,19px)] font-semibold whitespace-nowrap tabular-nums">{peso(due)}</p>
          {paid > 0 && <p className="text-[12px] text-[#248a3d] tabular-nums">{peso(paid)} paid</p>}
        </div>
        <div className="rounded-[12px] bg-black/[.04] px-3 py-2">
          <p className="text-[12px] text-[var(--label-2)]">Left on your loans</p>
          <p className="text-[clamp(15px,4.6vw,19px)] font-semibold whitespace-nowrap tabular-nums">{peso(left)}</p>
          <p className="text-[12px] text-[var(--label-2)]">{mine.length} loan{mine.length === 1 ? '' : 's'}{family ? ` · ${family} family-paid not counted` : ''}</p>
        </div>
      </div>
    </div>
  )
}

const WHO = ['Mom', 'Dad', 'Sister', 'Boyfriend']
/** Add a note to an entry, or mark an expense as someone else's. */
function TxNoteSheet({ tx, onClose, onSave }: { tx: Tx | null; onClose: () => void; onSave: (patch: Partial<Tx>) => void }) {
  const [memo, setMemo] = useState('')
  const [notMine, setNotMine] = useState(false)
  const [who, setWho] = useState('')
  useEffect(() => {
    if (!tx) return
    setMemo(tx.memo ?? '')
    setNotMine(!!tx.forWho)
    setWho(tx.forWho ?? '')
  }, [tx])
  const isExpense = tx?.kind === 'expense'
  return (
    <BottomSheet open={!!tx} onOpenChange={(o) => !o && onClose()} snapPoints={[0.7]} className="ios-sheet lg:max-w-[520px]" title={tx?.note || 'Entry'} description={tx ? `${peso(tx.amount)} · ${new Date(tx.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : undefined}>
      <div className="space-y-4 pb-8">
        <Field label="Note">
          <textarea value={memo} onChange={(e) => setMemo(e.target.value)} rows={2} placeholder="e.g. Mom’s groceries, will pay back on the 30th" className={`${inputCls} resize-none`} />
        </Field>
        {isExpense && (
          <>
            <label className="flex items-center justify-between gap-3 rounded-[12px] bg-black/[.04] px-3.5 py-3">
              <span>
                <span className="block text-[16px]">Not mine</span>
                <span className="text-[13px] leading-snug text-[var(--label-2)]">Bought for someone else. Still comes out of the account, but isn’t counted in your spending or budgets.</span>
              </span>
              <input type="checkbox" checked={notMine} onChange={(e) => setNotMine(e.target.checked)} className="size-6 shrink-0 accent-[#af52de]" />
            </label>
            {notMine && (
              <Field label="Whose is it?">
                <div className="flex flex-wrap gap-2">
                  {WHO.map((w) => (
                    <button key={w} type="button" onClick={() => setWho(w)} className={`rounded-full px-3.5 py-2 text-[15px] ${who === w ? 'bg-[#af52de] font-semibold text-white' : 'bg-black/[.05]'}`}>
                      {w}
                    </button>
                  ))}
                  <input value={WHO.includes(who) ? "" : who} onChange={(e) => setWho(e.target.value)} placeholder="Someone else…" className="min-w-[140px] flex-1 rounded-full bg-black/[.05] px-3.5 py-2 text-[15px] outline-none" />
                </div>
              </Field>
            )}
          </>
        )}
        <motion.button whileTap={{ scale: 0.97 }} onClick={() => onSave({ memo: memo.trim() || undefined, forWho: isExpense && notMine ? who.trim() || 'someone else' : undefined })} className="w-full rounded-[14px] py-3.5 text-[17px] font-semibold text-white" style={{ background: GREEN }}>
          Save
        </motion.button>
      </div>
    </BottomSheet>
  )
}

/** A card's purchases since its last statement: they'll be on the next bill. */
function PendingCharges({ a, data, stmt, onAdd, onOpen }: { a: Account; data: MoneyData; stmt: StatementReading; onAdd: () => void; onOpen: (t: Tx) => void }) {
  const [open, setOpen] = useState(true)
  const after = new Date(stmt.statement_date + 'T23:59:59').getTime()
  const list = data.txs.filter((t) => t.account === a.id && (t.kind === 'expense' || t.kind === 'income') && t.at > after).sort((x, y) => y.at - x.at)
  const total = list.reduce((s, t) => s + (t.kind === 'expense' ? t.amount : -t.amount), 0)
  const since = new Date(stmt.statement_date + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  return (
    <div className="mt-2 rounded-[12px] bg-black/[.035]">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between px-3 py-2.5 text-left">
        <span className="text-[14px]">
          <span className="font-semibold">Next statement</span>
          <span className="text-[var(--label-2)] tabular-nums"> · {list.length} since {since} · {peso(Math.max(0, total))}</span>
        </span>
        <ChevronDown className={`size-4 text-[var(--label-2)] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="border-t border-black/[.06] px-3 pt-1 pb-2.5">
          {list.length === 0 && <p className="py-2 text-[13px] text-[var(--label-2)]">Nothing yet. Purchases on this card after {since} show here. They won’t be added to the current bill.</p>}
          {list.map((t) => (
            <button key={t.id} onClick={() => onOpen(t)} className="flex w-full items-center gap-2 py-2 text-left">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px]">{t.note || catOf(t.category).label}</span>
                <span className="text-[12px] text-[var(--label-2)]">
                  {new Date(t.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  {t.forWho ? ` · for ${t.forWho}` : ''}
                  {t.memo ? ` · ${t.memo}` : ''}
                </span>
              </span>
              <span className={`text-[14px] font-semibold tabular-nums ${t.kind === 'income' ? 'text-[#248a3d]' : ''}`}>{t.kind === 'income' ? `−${peso(t.amount)}` : peso(t.amount)}</span>
            </button>
          ))}
          <button onClick={onAdd} className="mt-1 text-[14px] font-semibold text-[#007aff]">
            + Add a purchase
          </button>
        </div>
      )}
    </div>
  )
}
