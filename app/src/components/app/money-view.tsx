import { Plus, Trash2 } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'

import { BottomSheet } from '@/components/motion/bottom-sheet'
import {
  ACCOUNT_COLORS,
  CATEGORIES,
  KIND_LOOK,
  MY_ACCOUNTS,
  mainAccount,
  balanceOf,
  billStatus,
  catOf,
  monthKey,
  monthSummary,
  peso,
  recos,
  totals,
  type Account,
  type AccountKind,
  type Bill,
  type MoneyData,
  type Tx,
  type TxKind,
} from '@/lib/money'
import { LargeTitle, Section, haptic } from './ios'

const GREEN = '#34c759'
const BLUE = '#007aff'

export type MoneyActions = {
  addTx: (t: Omit<Tx, 'id'>) => void
  deleteTx: (id: string) => void
  saveAccount: (a: Omit<Account, 'id'>, id?: string) => void
  deleteAccount: (id: string) => void
  saveBill: (b: Omit<Bill, 'id'>, id?: string) => void
  deleteBill: (id: string) => void
  saveBudgets: (b: Record<string, number>) => void
  addMany: (a: Omit<Account, 'id'>[]) => void
}

export function MoneyView({ data, actions, onAutomate }: { data: MoneyData; actions: MoneyActions; onAutomate: () => void }) {
  const [txOpen, setTxOpen] = useState<null | { kind: TxKind; bill?: Bill }>(null)
  const [acct, setAcct] = useState<null | { a?: Account }>(null)
  const [bill, setBill] = useState<null | { b?: Bill }>(null)
  const [budgetOpen, setBudgetOpen] = useState(false)
  const t = totals(data)
  const month = monthKey(new Date())
  const sum = monthSummary(data.txs, month)
  const bills = billStatus(data.bills, data.txs)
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

  return (
    <div className="space-y-6">
      <LargeTitle eyebrow="Every peso, in one place" title="Money" />

      <div className="mx-4 rounded-[20px] p-5 text-white" style={{ background: 'linear-gradient(135deg,#1c7c54,#0f5132)' }}>
        <p className="text-[14px] opacity-80">Total money you have</p>
        <p className="text-[36px] leading-tight font-bold tabular-nums">{peso(t.have)}</p>
        <div className="mt-3 flex gap-4 text-[14px]">
          <span>
            <span className="opacity-75">Credit owed</span>
            <br />
            <span className="text-[17px] font-semibold tabular-nums">{peso(t.owe)}</span>
          </span>
          <span>
            <span className="opacity-75">Net</span>
            <br />
            <span className="text-[17px] font-semibold tabular-nums">{peso(t.net)}</span>
          </span>
          <span>
            <span className="opacity-75">Spent in {monthName}</span>
            <br />
            <span className="text-[17px] font-semibold tabular-nums">{peso(sum.spent)}</span>
          </span>
        </div>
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
            <span className="block text-[20px]">{e}</span>
            <span className="text-[13px] font-semibold">{l}</span>
          </motion.button>
        ))}
      </div>

      <Section title="Tips for you" footer="Based on what you’ve logged. General money tips, not professional financial advice.">
        <ul className="divide-y divide-black/[.06]">
          {recos(data).map((r) => (
            <li key={r.title} className="flex gap-3 px-4 py-3">
              <span className="grid size-[34px] shrink-0 place-items-center rounded-[9px] text-[18px]" style={{ background: r.tone === 'warn' ? '#ff3b3018' : r.tone === 'good' ? '#34c75922' : '#007aff14' }}>
                {r.emoji}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] leading-snug font-semibold">{r.title}</span>
                <span className="mt-0.5 block text-[14px] leading-snug text-[var(--label-2)]">{r.body}</span>
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section
        title="Accounts"
        action={
          <button onClick={() => setAcct({})} className="text-[17px] text-[#007aff]">
            Add
          </button>
        }
        footer={data.accounts.length ? 'Tap an account to edit it. Credit cards show what you owe.' : undefined}
      >
        {data.accounts.length ? (
          <div className="divide-y divide-black/[.06]">
            {data.accounts.map((a) => {
              const b = balanceOf(a, data.txs)
              const credit = a.kind === 'credit'
              return (
                <button key={a.id} onClick={() => setAcct({ a })} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-black/[.04]">
                  <span className="grid size-[34px] place-items-center rounded-[9px] text-[18px]" style={{ background: `${a.color}22` }}>
                    {KIND_LOOK[a.kind].emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[17px] leading-tight">
                      {a.name}
                      {a.main && <span className="ml-1.5 rounded-full bg-[#34c759]/15 px-1.5 py-0.5 align-middle text-[11px] font-semibold text-[#248a3d]">MAIN</span>}
                    </span>
                    <span className="text-[13px] text-[var(--label-2)]">
                      {KIND_LOOK[a.kind].label}
                      {credit && a.limit ? ` · ${peso(Math.max(0, a.limit - b))} available` : ''}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block text-[17px] font-semibold tabular-nums" style={{ color: credit ? (b > 0 ? '#ff3b30' : 'var(--label)') : b < 0 ? '#ff3b30' : 'var(--label)' }}>
                      {peso(b)}
                    </span>
                    {credit && <span className="text-[12px] text-[var(--label-2)]">owed</span>}
                  </span>
                </button>
              )
            })}
          </div>
        ) : (
          <div className="p-4">
            <p className="text-[16px]">Add your accounts in one tap: MariBank (main), GCash, GoTyme, PNB, Maya, ShopeePay and Wise. Then tap each one to enter its balance.</p>
            <motion.button whileTap={{ scale: 0.97 }} onClick={() => actions.addMany(MY_ACCOUNTS)} className="mt-3 w-full rounded-[12px] py-3 text-[17px] font-semibold text-white" style={{ background: GREEN }}>
              Add my 7 accounts
            </motion.button>
            <button onClick={() => setAcct({})} className="mt-2 w-full py-1.5 text-[15px] text-[#007aff]">
              Or add one at a time
            </button>
          </div>
        )}
      </Section>

      <Section
        title="Bills this month"
        action={
          <button onClick={() => setBill({})} className="text-[17px] text-[#007aff]">
            Add
          </button>
        }
        footer={bills.length ? 'Tap “Pay” to record the payment. Overdue bills cost points.' : 'Rent, internet, phone, subscriptions, credit card due dates…'}
      >
        {bills.length ? (
          <div className="divide-y divide-black/[.06]">
            {bills.map(({ bill: b, paid, daysLeft, overdue, soon, nextMonth }) => (
              <div key={b.id} className="flex items-center gap-3 px-4 py-3">
                <button onClick={() => setBill({ b })} className="min-w-0 flex-1 text-left">
                  <span className="block text-[17px] leading-tight">
                    {catOf(b.category).emoji} {b.name}
                  </span>
                  <span className="text-[13px]" style={{ color: nextMonth ? 'var(--label-2)' : paid ? GREEN : overdue ? '#ff3b30' : soon ? '#ff9500' : 'var(--label-2)' }}>
                    {nextMonth ? `Starts next month · due on the ${ordinal(b.dueDay)}` : paid ? 'Paid ✓' : overdue ? `Overdue by ${-daysLeft} day${daysLeft === -1 ? '' : 's'}` : daysLeft === 0 ? 'Due today' : `Due on the ${ordinal(b.dueDay)} · in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`}
                  </span>
                </button>
                <span className="text-[16px] tabular-nums">{peso(b.amount)}</span>
                {!paid && !nextMonth && (
                  <motion.button whileTap={{ scale: 0.94 }} onClick={() => (data.accounts.length ? setTxOpen({ kind: 'expense', bill: b }) : setAcct({}))} className="rounded-full px-3.5 py-1.5 text-[15px] font-semibold text-white" style={{ background: BLUE }}>
                    Pay
                  </motion.button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <button onClick={() => setBill({})} className="w-full p-4 text-left text-[16px] text-[#007aff]">
            + Add a bill
          </button>
        )}
      </Section>

      <Section
        title={`${monthName} spending`}
        action={
          <button onClick={() => setBudgetOpen(true)} className="text-[17px] text-[#007aff]">
            Budgets
          </button>
        }
        footer={sum.earned ? `Income this month: ${peso(sum.earned)}` : undefined}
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
                        {catOf(c).emoji} {catOf(c).label}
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

      <Section title="Recent" footer="Swipe-free: tap the trash to delete a wrong entry.">
        {byDay.length ? (
          <div>
            {byDay.map((g) => (
              <div key={g.day}>
                <p className="bg-black/[.03] px-4 py-1.5 text-[13px] font-semibold text-[var(--label-2)]">{g.day}</p>
                {g.list.map((x) => {
                  const sign = x.kind === 'income' ? 1 : x.kind === 'expense' ? -1 : 0
                  return (
                    <div key={x.id} className="flex items-center gap-3 border-b border-black/[.05] px-4 py-2.5">
                      <span className="text-[20px]">{x.kind === 'transfer' ? '🔁' : x.kind === 'payment' ? '💳' : catOf(x.category).emoji}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[16px]">{x.note || (x.kind === 'transfer' ? 'Transfer' : x.kind === 'payment' ? 'Card payment' : catOf(x.category).label)}</span>
                        <span className="text-[13px] text-[var(--label-2)]">{x.kind === 'transfer' || x.kind === 'payment' ? `${name(x.account)} → ${name(x.to)}` : name(x.account)}</span>
                      </span>
                      <span className="tabular-nums text-[16px] font-semibold" style={{ color: sign > 0 ? GREEN : 'var(--label)' }}>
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
          <span className="block text-[16px]">🤖 Log spending from bank & GCash texts</span>
          <span className="text-[14px] text-[var(--label-2)]">How to set it up</span>
        </button>
      </Section>

      <TxSheet open={!!txOpen} init={txOpen} data={data} onClose={() => setTxOpen(null)} onSave={(t) => { actions.addTx(t); setTxOpen(null) }} />
      <AccountSheet open={!!acct} a={acct?.a} onClose={() => setAcct(null)} onSave={(a) => { actions.saveAccount(a, acct?.a?.id); setAcct(null) }} onDelete={acct?.a ? () => { actions.deleteAccount(acct.a!.id); setAcct(null) } : undefined} />
      <BillSheet open={!!bill} b={bill?.b} onClose={() => setBill(null)} onSave={(b) => { actions.saveBill(b, bill?.b?.id); setBill(null) }} onDelete={bill?.b ? () => { actions.deleteBill(bill.b!.id); setBill(null) } : undefined} />
      <BudgetSheet open={budgetOpen} budgets={data.budgets} onClose={() => setBudgetOpen(false)} onSave={(b) => { actions.saveBudgets(b); setBudgetOpen(false) }} />
    </div>
  )
}

const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`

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

function TxSheet({ open, init, data, onClose, onSave }: { open: boolean; init: { kind: TxKind; bill?: Bill } | null; data: MoneyData; onClose: () => void; onSave: (t: Omit<Tx, 'id'>) => void }) {
  const [kind, setKind] = useState<TxKind>('expense')
  const [amount, setAmount] = useState('')
  const [account, setAccount] = useState('')
  const [to, setTo] = useState('')
  const [category, setCategory] = useState('food')
  const [note, setNote] = useState('')
  const [when, setWhen] = useState(toLocalInput(Date.now()))
  useEffect(() => {
    if (!open || !init) return
    const k = init.kind
    setKind(k)
    setAmount(init.bill ? String(init.bill.amount) : '')
    setAccount(init.bill?.account ?? mainAccount(data.accounts)?.id ?? '')
    setTo(k === 'payment' ? data.accounts.find((a) => a.kind === 'credit')?.id ?? '' : '')
    setCategory(init.bill?.category ?? (k === 'income' ? 'salary' : 'food'))
    setNote(init.bill?.name ?? '')
    setWhen(toLocalInput(Date.now()))
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const n = parseFloat(amount.replace(/,/g, ''))
  const valid = n > 0 && account && ((kind !== 'transfer' && kind !== 'payment') || (to && to !== account))
  const cats = CATEGORIES.filter((c) => (kind === 'income' ? c.income : !c.income))
  const opts = data.accounts.map((a) => ({ v: a.id, label: `${KIND_LOOK[a.kind].emoji} ${a.name}` }))
  return (
    <BottomSheet open={open} onOpenChange={(o) => !o && onClose()} snapPoints={[0.92]} className="ios-sheet lg:max-w-[520px]" title={init?.bill ? `Pay ${init.bill.name}` : 'Add money entry'}>
      <div className="space-y-5 pb-10">
        {!init?.bill && (
          <Chips
            value={kind}
            onChange={setKind}
            color={BLUE}
            options={[
              { v: 'expense', label: '➖ Expense' },
              { v: 'income', label: '➕ Income' },
              { v: 'transfer', label: '🔁 Transfer' },
              { v: 'payment', label: '💳 Pay card' },
            ]}
          />
        )}
        <div className="flex items-center gap-2 rounded-[16px] bg-black/[.04] px-4 py-3">
          <span className="text-[32px] font-bold text-[var(--label-2)]">₱</span>
          <input autoFocus inputMode="decimal" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.,]/g, ''))} className="w-full bg-transparent text-[36px] font-bold tabular-nums outline-none" />
        </div>
        <Field label={kind === 'income' ? 'Into' : 'From'}>
          <Chips value={account} onChange={setAccount} options={opts} />
        </Field>
        {(kind === 'transfer' || kind === 'payment') && (
          <Field label="To">
            <Chips value={to} onChange={setTo} options={opts.filter((o) => o.v !== account && (kind !== 'payment' || data.accounts.find((a) => a.id === o.v)?.kind === 'credit'))} />
          </Field>
        )}
        {(kind === 'expense' || kind === 'income') && (
          <Field label="Category">
            <Chips value={category} onChange={setCategory} options={cats.map((c) => ({ v: c.id, label: `${c.emoji} ${c.label}` }))} />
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
            onSave({ kind, amount: Math.round(n * 100) / 100, account, to: kind === 'transfer' || kind === 'payment' ? to : undefined, category: kind === 'transfer' || kind === 'payment' ? 'other' : category, note: note.trim(), at: new Date(when).getTime() || Date.now(), bill: init?.bill?.id })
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

function AccountSheet({ open, a, onClose, onSave, onDelete }: { open: boolean; a?: Account; onClose: () => void; onSave: (a: Omit<Account, 'id'>) => void; onDelete?: () => void }) {
  const [name, setName] = useState('')
  const [kind, setKind] = useState<AccountKind>('bank')
  const [opening, setOpening] = useState('')
  const [limit, setLimit] = useState('')
  const [color, setColor] = useState(ACCOUNT_COLORS[0])
  const [main, setMain] = useState(false)
  useEffect(() => {
    if (!open) return
    setName(a?.name ?? '')
    setKind(a?.kind ?? 'bank')
    setOpening(a ? String(a.opening) : '')
    setLimit(a?.limit ? String(a.limit) : '')
    setColor(a?.color ?? ACCOUNT_COLORS[Math.floor(Math.random() * ACCOUNT_COLORS.length)])
    setMain(!!a?.main)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const presets = MY_ACCOUNTS
  return (
    <BottomSheet open={open} onOpenChange={(o) => !o && onClose()} snapPoints={[0.9]} className="ios-sheet lg:max-w-[520px]" title={a ? 'Edit account' : 'Add account'} description="Only names and amounts. Never enter card or account numbers.">
      <div className="space-y-5 pb-10">
        {!a && (
          <div className="flex flex-wrap gap-2">
            {presets.map((p) => (
              <button
                key={p.name}
                onClick={() => {
                  setName(p.name)
                  setKind(p.kind)
                  setColor(p.color)
                  setMain(!!p.main)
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
          <Chips value={kind} onChange={setKind} options={(Object.keys(KIND_LOOK) as AccountKind[]).map((k) => ({ v: k, label: `${KIND_LOOK[k].emoji} ${KIND_LOOK[k].label}` }))} />
        </Field>
        <Field label={kind === 'credit' ? 'Amount you owe right now' : 'Balance right now'}>
          <input inputMode="decimal" value={opening} onChange={(e) => setOpening(e.target.value.replace(/[^0-9.\-]/g, ''))} placeholder="0" className={inputCls} />
        </Field>
        {kind === 'credit' && (
          <Field label="Credit limit (optional)">
            <input inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value.replace(/[^0-9.]/g, ''))} placeholder="e.g. 30000" className={inputCls} />
          </Field>
        )}
        <div className="flex gap-2.5">
          {ACCOUNT_COLORS.map((c) => (
            <button key={c} aria-label={`Color ${c}`} onClick={() => setColor(c)} className="size-8 rounded-full" style={{ background: c, outline: color === c ? `3px solid ${c}55` : undefined, outlineOffset: 2 }} />
          ))}
        </div>
        {kind !== 'credit' && (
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
          onClick={() => onSave({ name: name.trim(), kind, opening: parseFloat(opening) || 0, limit: kind === 'credit' ? parseFloat(limit) || undefined : undefined, color, main: kind !== 'credit' && main })}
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

function BillSheet({ open, b, onClose, onSave, onDelete }: { open: boolean; b?: Bill; onClose: () => void; onSave: (b: Omit<Bill, 'id'>) => void; onDelete?: () => void }) {
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [due, setDue] = useState('15')
  const [category, setCategory] = useState('bills')
  useEffect(() => {
    if (!open) return
    setName(b?.name ?? '')
    setAmount(b ? String(b.amount) : '')
    setDue(String(b?.dueDay ?? 15))
    setCategory(b?.category ?? 'bills')
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const dueN = Math.min(31, Math.max(1, parseInt(due) || 1))
  return (
    <BottomSheet open={open} onOpenChange={(o) => !o && onClose()} snapPoints={[0.85]} className="ios-sheet lg:max-w-[520px]" title={b ? 'Edit bill' : 'Add monthly bill'}>
      <div className="space-y-5 pb-10">
        <div className="flex flex-wrap gap-2">
          {['Meralco', 'Water', 'Internet', 'Phone plan', 'Rent', 'Netflix', 'Spotify', 'Credit card due'].map((p) => (
            <button key={p} onClick={() => { setName(p); setCategory(/netflix|spotify/i.test(p) ? 'subscriptions' : 'bills') }} className="rounded-full bg-black/[.05] px-3.5 py-2 text-[15px]">
              {p}
            </button>
          ))}
        </div>
        <Field label="Name">
          <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
        </Field>
        <Field label="Usual amount">
          <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} placeholder="0" className={inputCls} />
        </Field>
        <Field label="Due every month on day">
          <input inputMode="numeric" value={due} onChange={(e) => setDue(e.target.value.replace(/\D/g, ''))} className={inputCls} />
        </Field>
        <Field label="Category">
          <Chips value={category} onChange={setCategory} options={CATEGORIES.filter((c) => !c.income).map((c) => ({ v: c.id, label: `${c.emoji} ${c.label}` }))} />
        </Field>
        <motion.button whileTap={{ scale: 0.97 }} disabled={!name.trim() || !(parseFloat(amount) > 0)} onClick={() => onSave({ name: name.trim(), amount: parseFloat(amount), dueDay: dueN, category })} className="w-full rounded-[12px] py-3.5 text-[17px] font-semibold text-white disabled:opacity-40" style={{ background: GREEN }}>
          Save bill
        </motion.button>
        {onDelete && (
          <button onClick={onDelete} className="w-full py-2 text-[16px] text-[#ff3b30]">
            Delete bill
          </button>
        )}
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
              {c.emoji} {c.label}
            </span>
            <span className="text-[var(--label-2)]">₱</span>
            <input inputMode="decimal" value={vals[c.id] ?? ''} onChange={(e) => setVals({ ...vals, [c.id]: e.target.value.replace(/[^0-9.]/g, '') })} placeholder="—" className="w-24 bg-transparent text-right text-[17px] tabular-nums outline-none" />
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
