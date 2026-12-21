import { motion } from 'motion/react'
import { useEffect, useState } from 'react'

import { BottomSheet } from '@/components/motion/bottom-sheet'
import { catOf, isOwed, mainAccount, peso, type Account, type ReceiptReading } from '@/lib/money'
import { haptic } from './ios'
import { Glyph } from '@/components/app/glyph'

export type ReceiptSave = { account: string; split: boolean; at: number }

/** Shows what AI read from a receipt, a spending breakdown, and saves it to Money. */
export function ReceiptSheet({ open, url, reading, loading, accounts, onSave, onClose }: { open: boolean; url: string | null; reading: ReceiptReading | null; loading: boolean; accounts: Account[]; onSave: (s: ReceiptSave) => void; onClose: () => void }) {
  const [account, setAccount] = useState('')
  const [split, setSplit] = useState(false)
  useEffect(() => {
    if (!open) return
    setAccount(mainAccount(accounts)?.id ?? '')
    setSplit(false)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  // Guess the account from how it was paid.
  useEffect(() => {
    if (!reading?.payment) return
    const p = reading.payment.toLowerCase()
    const hit = accounts.find((a) => p.includes(a.name.toLowerCase().split(' ')[0])) ?? (p.includes('card') ? accounts.find((a) => a.kind === 'credit') : undefined)
    if (hit) setAccount(hit.id)
  }, [reading]) // eslint-disable-line react-hooks/exhaustive-deps

  const byCat: Record<string, number> = {}
  for (const i of reading?.items ?? []) byCat[i.category] = (byCat[i.category] ?? 0) + i.amount
  const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1])
  const itemsTotal = cats.reduce((s, [, v]) => s + v, 0)
  const at = (() => {
    if (!reading?.date) return Date.now()
    const t = new Date(`${reading.date}T${reading.time || '12:00'}`).getTime()
    return Number.isFinite(t) && t <= Date.now() + 86_400_000 ? t : Date.now()
  })()

  return (
    <BottomSheet open={open} onOpenChange={(o) => !o && onClose()} snapPoints={[0.94]} className="ios-sheet lg:max-w-[540px]" title="Receipt" description="AI reads it and breaks down the spending. The photo is kept on that day in your Journal.">
      <div className="space-y-4 pb-10">
        {url && <img src={url} alt="Receipt" className="mx-auto max-h-[220px] rounded-[14px] object-contain shadow-[0_4px_16px_rgba(0,0,0,.12)]" />}
        {loading ? (
          <div className="flex items-center justify-center gap-3 py-6">
            <span className="size-5 animate-spin rounded-full border-2 border-[#34c759] border-t-transparent" />
            <span className="text-[16px]">AI is reading your receipt…</span>
          </div>
        ) : !reading ? null : !reading.is_receipt ? (
          <p className="py-4 text-center text-[16px]">That doesn’t look like a receipt. Try a clearer, straight-on photo.</p>
        ) : (
          <>
            <div className="rounded-[16px] bg-black/[.04] p-4">
              <p className="text-[14px] text-[var(--label-2)]">
                {reading.merchant || 'Receipt'}
                {reading.date ? ` · ${new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : ''}
                {reading.payment ? ` · ${reading.payment}` : ''}
              </p>
              <p className="text-[32px] leading-tight font-bold tabular-nums">{peso(reading.total)}</p>
              {reading.discounts > 0 && <p className="text-[13px] font-semibold text-[#248a3d]">You saved {peso(reading.discounts)} in discounts</p>}
              <p className="mt-1.5 text-[14px] leading-snug">{reading.summary}</p>
            </div>

            {cats.length > 0 && (
              <div>
                <p className="mb-1.5 text-[13px] font-semibold text-[var(--label-2)] uppercase">Breakdown</p>
                <div className="space-y-2">
                  {cats.map(([c, v]) => (
                    <div key={c}>
                      <div className="flex justify-between text-[15px]">
                        <span>
                          <Glyph e={catOf(c).emoji} /> {catOf(c).label}
                        </span>
                        <span className="tabular-nums">
                          {peso(v)} <span className="text-[var(--label-2)]">· {Math.round((v / (itemsTotal || 1)) * 100)}%</span>
                        </span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-black/[.06]">
                        <motion.div className="h-full rounded-full bg-[#34c759]" initial={{ width: 0 }} animate={{ width: `${(v / (itemsTotal || 1)) * 100}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <details className="rounded-[14px] bg-black/[.03] px-3.5 py-2.5">
              <summary className="cursor-pointer text-[15px] font-semibold">{reading.items.length} items</summary>
              <ul className="mt-2 space-y-1">
                {reading.items.map((i, n) => (
                  <li key={n} className="flex justify-between gap-3 text-[14px]">
                    <span className="min-w-0 truncate">
                      <Glyph e={catOf(i.category).emoji} /> {i.name}
                    </span>
                    <span className="tabular-nums">{peso(i.amount)}</span>
                  </li>
                ))}
              </ul>
            </details>

            {reading.tip && <p className="text-[14px] leading-snug"><Glyph e="💡" /> {reading.tip}</p>}

            <div>
              <p className="mb-1.5 text-[13px] font-semibold text-[var(--label-2)] uppercase">Paid from</p>
              <div className="flex flex-wrap gap-2">
                {accounts
                  .filter((a) => a.kind !== 'loan' || a.limit)
                  .map((a) => (
                    <button key={a.id} onClick={() => setAccount(a.id)} className={`rounded-full px-3.5 py-2 text-[15px] ${account === a.id ? 'bg-[#34c759] font-semibold text-white' : 'bg-black/[.05]'}`}>
                      {a.name}
                      {isOwed(a.kind) ? ' ' : ''}
                    </button>
                  ))}
              </div>
            </div>

            {cats.length > 1 && (
              <label className="flex items-center justify-between rounded-[12px] bg-black/[.04] px-3.5 py-3">
                <span>
                  <span className="block text-[16px]">Split by category</span>
                  <span className="text-[13px] text-[var(--label-2)]">{cats.length} entries instead of one, so budgets stay accurate</span>
                </span>
                <input type="checkbox" checked={split} onChange={(e) => setSplit(e.target.checked)} className="size-6 accent-[#34c759]" />
              </label>
            )}

            <motion.button
              whileTap={{ scale: 0.97 }}
              disabled={!account}
              onClick={() => {
                haptic()
                onSave({ account, split: split && cats.length > 1, at })
              }}
              className="w-full rounded-[12px] py-3.5 text-[17px] font-semibold text-white disabled:opacity-40"
              style={{ background: '#34c759' }}
            >
              Save {peso(reading.total)} to Money
            </motion.button>
            {!accounts.length && <p className="text-center text-[13px] text-[var(--label-2)]">Add your accounts in Money first.</p>}
          </>
        )}
      </div>
    </BottomSheet>
  )
}
