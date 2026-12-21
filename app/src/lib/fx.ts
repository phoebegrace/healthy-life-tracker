import { useEffect, useState } from 'react'

/**
 * USD → PHP rate. Wise converts at the mid-market rate, so we fetch the live mid-market
 * rate from a free public source and keep it for a few hours. You can always type the
 * exact rate Wise shows you; that one is remembered and used instead until you clear it.
 */
const KEY = 'fx-usd-php'
const MINE = 'fx-usd-php-mine'
const MAX_AGE = 3 * 3600_000

type Cached = { rate: number; at: number; source: string }

const read = <T,>(k: string): T | null => {
  try {
    const s = localStorage.getItem(k)
    return s ? (JSON.parse(s) as T) : null
  } catch {
    return null
  }
}
const write = (k: string, v: unknown) => {
  try {
    if (v == null) localStorage.removeItem(k)
    else localStorage.setItem(k, JSON.stringify(v))
  } catch {
    /* private mode */
  }
}

async function fetchRate(): Promise<Cached | null> {
  try {
    const r = await fetch('https://open.er-api.com/v6/latest/USD')
    const j = await r.json()
    if (j?.rates?.PHP) return { rate: Number(j.rates.PHP), at: Date.now(), source: 'mid-market' }
  } catch {
    /* try the next one */
  }
  try {
    const r = await fetch('https://api.frankfurter.app/latest?from=USD&to=PHP')
    const j = await r.json()
    if (j?.rates?.PHP) return { rate: Number(j.rates.PHP), at: Date.now(), source: 'mid-market' }
  } catch {
    /* offline */
  }
  return null
}

export type UsdRate = { rate: number; live: number | null; at: number | null; mine: number | null; setMine: (r: number | null) => void; refresh: () => void }

export function useUsdRate(): UsdRate {
  const [cached, setCached] = useState<Cached | null>(() => read<Cached>(KEY))
  const [mine, setMineState] = useState<number | null>(() => read<number>(MINE))
  const load = () =>
    void fetchRate().then((c) => {
      if (!c) return
      write(KEY, c)
      setCached(c)
    })
  useEffect(() => {
    if (!cached || Date.now() - cached.at > MAX_AGE) load()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const setMine = (r: number | null) => {
    write(MINE, r)
    setMineState(r)
  }
  return { rate: mine ?? cached?.rate ?? 0, live: cached?.rate ?? null, at: cached?.at ?? null, mine, setMine, refresh: load }
}
