/* Skincare: your shelf, the routines built from it, and how a skin check changes tonight.
   Routine steps name a product TYPE (cleanser, exfoliant…); your shelf decides which product fills it. */

export type ProductId = 'cleanser' | 'glycolic' | 'niacinamide' | 'arbutin' | 'moisturizer' | 'sunscreen' | 'belo' | 'aloe' | 'vaseline'

export type Product = { id: ProductId; name: string; brand: string; emoji: string; color: string; does: string; when: string; careful?: string }

export const PRODUCTS: Record<ProductId, Product> = {
  cleanser: { id: 'cleanser', brand: 'Cetaphil', name: 'Cleansing Foam', emoji: '🫧', color: '#5ac8fa', does: 'Washes off oil, sunscreen and dirt without stripping.', when: 'Morning and night' },
  glycolic: {
    id: 'glycolic',
    brand: 'The Ordinary',
    name: 'Glycolic Acid 7% Toning Solution',
    emoji: '✨',
    color: '#ff9f0a',
    does: 'Exfoliates dead skin for glow, smoother texture and fewer clogged pores.',
    when: 'Night only, 2–3× a week (face); body: see Body care',
    careful: 'Makes skin more sun-sensitive, so sunscreen the next morning is a must. Not on the same night as the Belo cream. Skip on broken, stinging or sunburned skin.',
  },
  niacinamide: { id: 'niacinamide', brand: 'The Ordinary', name: 'Niacinamide 10% + Zinc 1%', emoji: '💧', color: '#30b0c7', does: 'Calms oil and redness, helps pimples and pores, supports the skin barrier.', when: 'Mornings (and clear-skin nights)', careful: 'A few drops is enough. Too much can pill under sunscreen.' },
  arbutin: { id: 'arbutin', brand: 'The Ordinary', name: 'Alpha Arbutin 2% + HA', emoji: '🌙', color: '#bf5af2', does: 'Fades dark spots and pimple marks; evens tone over time.', when: 'Mornings and brighten nights', careful: 'Results take 8–12 weeks of steady use plus daily sunscreen.' },
  moisturizer: { id: 'moisturizer', brand: 'Aqua', name: 'Whitening Moisturizer', emoji: '🧴', color: '#64d2ff', does: 'Locks in hydration and seals the serums underneath.', when: 'Morning and night' },
  sunscreen: { id: 'sunscreen', brand: 'Espoir', name: 'Sun Cream', emoji: '☀️', color: '#ffcc00', does: 'Protects from UV, the main cause of dark spots and early aging.', when: 'Every morning, last step', careful: 'Use about two finger-lengths for face and neck. Reapply every 2 hours outdoors.' },
  belo: {
    id: 'belo',
    brand: 'Belo',
    name: 'Face & Neck Cream (Kojic + Tranexamic)',
    emoji: '🤍',
    color: '#ff6482',
    does: 'Brightens and targets dark patches with kojic acid and tranexamic acid.',
    when: 'Brighten nights',
    careful: 'Kojic acid can irritate. Never with glycolic on the same night; pause it if skin stings.',
  },
  vaseline: {
    id: 'vaseline',
    brand: 'Vaseline',
    name: 'Petroleum Jelly',
    emoji: '💋',
    color: '#ff8fab',
    does: 'Seals in moisture. Best for lips, and for dry, flaky patches (sides of the nose, around the mouth).',
    when: 'Night, last step: lips + dry spots',
    careful: 'It has no SPF, so in the daytime use a lip balm with SPF. Skip it over pimple areas, and don’t layer it on top of glycolic or the Belo cream, where it can make them sting more.',
  },
  aloe: { id: 'aloe', brand: 'Luxe Organix', name: 'Aloe Vera Soothing Gel', emoji: '🌿', color: '#34c759', does: 'Cools and soothes redness, irritation, sun and angry pimples.', when: 'Recovery nights or whenever skin feels hot' },
}

export type Step = { product: ProductId; how: string }

/* ───────── your shelf ───────── */

/** What each product type is for. Steps use these types; your shelf fills them. */
export const SLOTS: Record<ProductId, { label: string; emoji: string; color: string; does: string; when: string; careful?: string; hint: string }> = {
  cleanser: { label: 'Cleanser', emoji: '🫧', color: '#5ac8fa', does: 'Washes off oil, sunscreen and dirt.', when: 'Morning and night', hint: 'e.g. Cetaphil Cleansing Foam' },
  glycolic: { label: 'Exfoliant (AHA/BHA)', emoji: '✨', color: '#ff9f0a', does: 'Clears dead skin for glow and smoother texture.', when: 'Night only, 2–3× a week', careful: 'Makes skin more sun-sensitive: sunscreen the next morning is a must. Not the same night as a spot cream.', hint: 'e.g. glycolic or salicylic acid toner' },
  niacinamide: { label: 'Calming serum', emoji: '💧', color: '#30b0c7', does: 'Calms oil and redness, helps pimples and pores.', when: 'Mornings and clear-skin nights', hint: 'e.g. niacinamide serum' },
  arbutin: { label: 'Brightening serum', emoji: '🌙', color: '#bf5af2', does: 'Fades dark spots and marks over time.', when: 'Mornings and brighten nights', careful: 'Results take 8–12 weeks with daily sunscreen.', hint: 'e.g. alpha arbutin, vitamin C' },
  moisturizer: { label: 'Moisturizer', emoji: '🧴', color: '#64d2ff', does: 'Locks in hydration and seals the serums underneath.', when: 'Morning and night', hint: 'e.g. a gel or cream moisturizer' },
  sunscreen: { label: 'Sunscreen', emoji: '☀️', color: '#ffcc00', does: 'Protects from UV, the main cause of dark spots and early aging.', when: 'Every morning, last step', careful: 'About two finger-lengths for face and neck. Reapply every 2 hours outdoors.', hint: 'SPF 30 or higher' },
  belo: { label: 'Spot / treatment cream', emoji: '🤍', color: '#ff6482', does: 'Targets dark patches or other concerns.', when: 'Brighten nights', careful: 'Strong creams can irritate. Never the same night as an exfoliant; pause if it stings.', hint: 'e.g. kojic or tranexamic cream' },
  aloe: { label: 'Soothing gel', emoji: '🌿', color: '#34c759', does: 'Cools and soothes redness and irritation.', when: 'Recovery nights or when skin feels hot', hint: 'e.g. aloe vera gel' },
  vaseline: { label: 'Lip balm / ointment', emoji: '💋', color: '#ff8fab', does: 'Seals in moisture on lips and dry patches.', when: 'Night, last step', careful: 'No SPF: in the daytime use a lip balm with SPF.', hint: 'e.g. Vaseline' },
}
export const SLOT_ORDER: ProductId[] = ['cleanser', 'glycolic', 'niacinamide', 'arbutin', 'belo', 'moisturizer', 'sunscreen', 'aloe', 'vaseline']

export const SKIN_SHELF = 'skin-shelf'
export type ShelfProduct = { id: string; slot: ProductId | 'other'; brand: string; name: string; out?: boolean; note?: string }
export type Shelf = ShelfProduct[]

/** The shelf this app started with, kept for whoever already used it. */
export const STARTER_SHELF: Shelf = (Object.keys(PRODUCTS) as ProductId[]).map((id) => ({ id: `sp-${id}`, slot: id, brand: PRODUCTS[id].brand, name: PRODUCTS[id].name }))

/** The product filling a type, if you have one that isn't used up. */
export const inUse = (shelf: Shelf, slot: ProductId) => shelf.find((p) => p.slot === slot && !p.out)
/** Steps you can actually do with what's on your shelf. An empty shelf shows every step by type. */
export const doable = (steps: Step[], shelf: Shelf) => (shelf.length ? steps.filter((s) => inUse(shelf, s.product)) : steps)
export const productName = (shelf: Shelf, slot: ProductId) => {
  const p = inUse(shelf, slot)
  return p ? `${p.brand} ${p.name}`.trim() : SLOTS[slot].label
}
/** A night your shelf can actually do: without the key product, fall back to a gentler night. */
export function fitNight(kind: NightKind, shelf: Shelf): NightKind {
  if (!shelf.length) return kind
  const has = (s: ProductId) => !!inUse(shelf, s)
  if (kind === 'exfoliate' && !has('glycolic')) return has('arbutin') || has('belo') ? 'brighten' : has('niacinamide') ? 'clear' : 'recovery'
  if (kind === 'brighten' && !has('arbutin') && !has('belo')) return has('niacinamide') ? 'clear' : 'recovery'
  if (kind === 'clear' && !has('niacinamide') && !has('aloe')) return 'recovery'
  return kind
}

/** For the AI face scan: what's on the shelf, by type. */
export const shelfText = (shelf: Shelf) =>
  (shelf.length ? shelf.filter((p) => !p.out) : [])
    .map((p) => `- ${`${p.brand} ${p.name}`.trim()} (${p.slot === 'other' ? 'other' : SLOTS[p.slot].label})`)
    .join('\n') || '(no products listed yet)'

export const AM_ROUTINE: Step[] = [
  { product: 'cleanser', how: 'Wash with lukewarm water, pat dry.' },
  { product: 'arbutin', how: 'A few drops on dry skin, face and neck.' },
  { product: 'niacinamide', how: 'A few drops, press in.' },
  { product: 'moisturizer', how: 'A thin layer.' },
  { product: 'sunscreen', how: 'Two finger-lengths, face and neck, even indoors.' },
]

export type NightKind = 'exfoliate' | 'brighten' | 'clear' | 'recovery'

export const NIGHTS: Record<NightKind, { label: string; emoji: string; color: string; blurb: string; steps: Step[]; skip?: string }> = {
  exfoliate: {
    label: 'Exfoliate night',
    emoji: '✨',
    color: '#ff9f0a',
    blurb: 'Your exfoliant clears dead skin so everything else works better.',
    steps: [
      { product: 'cleanser', how: 'Wash and dry your face completely.' },
      { product: 'glycolic', how: 'Apply as directed (e.g. on a cotton pad over face and neck). Skip eyes and lips.' },
      { product: 'moisturizer', how: 'Wait a few minutes, then moisturize.' },
      { product: 'vaseline', how: 'Lips only tonight. Keep it off the exfoliated areas.' },
    ],
    skip: 'No spot cream or other serums tonight.',
  },
  brighten: {
    label: 'Brighten night',
    emoji: '🤍',
    color: '#ff6482',
    blurb: 'Your spot-fading night: brightening serum plus spot cream.',
    steps: [
      { product: 'cleanser', how: 'Wash and pat dry.' },
      { product: 'arbutin', how: 'A few drops, face and neck.' },
      { product: 'belo', how: 'A pea-sized amount on face and neck.' },
      { product: 'moisturizer', how: 'Only if skin still feels dry.' },
      { product: 'vaseline', how: 'Lips only. Keep it off the spot cream areas.' },
    ],
    skip: 'No exfoliant tonight.',
  },
  clear: {
    label: 'Clear-skin night',
    emoji: '💧',
    color: '#30b0c7',
    blurb: 'Calm oil and pimples without stripping your skin.',
    steps: [
      { product: 'cleanser', how: 'Wash gently. No scrubbing.' },
      { product: 'niacinamide', how: 'A few drops all over.' },
      { product: 'aloe', how: 'Dab a little on red or sore spots.' },
      { product: 'moisturizer', how: 'A light layer.' },
      { product: 'vaseline', how: 'Lips only. Not on pimple areas.' },
    ],
  },
  recovery: {
    label: 'Recovery night',
    emoji: '🌿',
    color: '#34c759',
    blurb: 'No actives. Let your skin rest and repair.',
    steps: [
      { product: 'cleanser', how: 'Wash gently with cool water.' },
      { product: 'aloe', how: 'A thin layer all over.' },
      { product: 'moisturizer', how: 'Seal it in.' },
      { product: 'vaseline', how: 'Lips, plus a thin layer on any dry or flaky patches.' },
    ],
    skip: 'No exfoliant, spot cream or brightening serum tonight.',
  },
}

/* ───────── survey ───────── */

export type SkinProfile = {
  type: 'oily' | 'combo' | 'normal' | 'dry'
  sensitive: 'yes' | 'sometimes' | 'no'
  goals: ('acne' | 'spots' | 'glow' | 'oil' | 'hydration')[]
  sun: 'indoors' | 'some' | 'lots'
  breakouts: 'rarely' | 'monthly' | 'often'
}

export const DEFAULT_SKIN: SkinProfile = { type: 'combo', sensitive: 'sometimes', goals: ['spots', 'glow'], sun: 'some', breakouts: 'monthly' }

export const SKIN_SURVEY = {
  type: [
    { v: 'oily', label: 'Oily all over', emoji: '💦' },
    { v: 'combo', label: 'Oily T-zone, normal cheeks', emoji: '🌗' },
    { v: 'normal', label: 'Balanced', emoji: '😌' },
    { v: 'dry', label: 'Dry or tight', emoji: '🏜️' },
  ],
  sensitive: [
    { v: 'yes', label: 'Yes, stings easily' },
    { v: 'sometimes', label: 'Sometimes' },
    { v: 'no', label: 'Not really' },
  ],
  goals: [
    { v: 'acne', label: 'Clear pimples', emoji: '🔴' },
    { v: 'spots', label: 'Fade dark spots and marks', emoji: '🟤' },
    { v: 'glow', label: 'Glow and even tone', emoji: '✨' },
    { v: 'oil', label: 'Less oil', emoji: '💧' },
    { v: 'hydration', label: 'More hydration', emoji: '🫧' },
  ],
  sun: [
    { v: 'indoors', label: 'Mostly indoors' },
    { v: 'some', label: 'Commute and errands' },
    { v: 'lots', label: 'Outdoors a lot' },
  ],
  breakouts: [
    { v: 'rarely', label: 'Rarely' },
    { v: 'monthly', label: 'Around my period or stress' },
    { v: 'often', label: 'Often' },
  ],
} as const

/* ───────── skin check (today) ───────── */

export type Concern = 'calm' | 'pimple' | 'oily' | 'dry' | 'irritated' | 'sun' | 'marks'

export const CONCERNS: { v: Concern; label: string; emoji: string }[] = [
  { v: 'calm', label: 'Feeling good', emoji: '😌' },
  { v: 'pimple', label: 'New pimple', emoji: '🔴' },
  { v: 'oily', label: 'Extra oily', emoji: '💦' },
  { v: 'dry', label: 'Dry or tight', emoji: '🏜️' },
  { v: 'irritated', label: 'Red or stinging', emoji: '🔥' },
  { v: 'sun', label: 'Lots of sun today', emoji: '☀️' },
  { v: 'marks', label: 'Dark marks bug me', emoji: '🟤' },
]

export const concernItem = (c: Concern) => `skin:${c}`

export const ADVICE: Record<Concern, { title: string; tips: string[] }> = {
  calm: { title: 'Keep doing what works', tips: ['Stick to tonight’s plan. Consistency beats new products.', 'Sunscreen every morning keeps progress from undoing itself.'] },
  pimple: {
    title: 'For the new pimple',
    tips: [
      'Don’t pop or pick it. That is what leaves dark marks.',
      'Dab aloe gel on it tonight to calm the redness, or cover it with a pimple patch (hydrocolloid) overnight.',
      'Niacinamide morning and night helps. If it’s your glycolic night, it’s fine to keep it as long as the spot isn’t raw.',
      'When it fades, alpha arbutin and sunscreen help the mark fade faster.',
    ],
  },
  oily: {
    title: 'For extra oil',
    tips: ['Niacinamide in the morning is your best oil-control step.', 'Don’t skip moisturizer. Dehydrated skin makes more oil. Use a thin layer.', 'Blot with oil-control sheets during the day instead of washing again.'],
  },
  dry: {
    title: 'For dry or tight skin',
    tips: ['Skip glycolic tonight. Exfoliating dry skin makes it worse.', 'Layer aloe gel under your moisturizer, morning and night.', 'At night, a thin layer of Vaseline over dry patches as the very last step locks moisture in.', 'Wash with lukewarm, not hot, water and keep it short.'],
  },
  irritated: {
    title: 'For red or stinging skin',
    tips: ['Pause glycolic and the Belo cream for 3–5 days, until it stops stinging.', 'Recovery routine only: cleanser, aloe, moisturizer, then sunscreen in the morning.', 'If it burns, swells, or doesn’t settle within a week, stop the new or strong products and see a dermatologist.'],
  },
  sun: {
    title: 'After a sunny day',
    tips: ['No glycolic or Belo cream tonight. Sun-stressed skin needs calm.', 'Cool your face with aloe gel; keep it in the fridge for extra relief.', 'Tomorrow: reapply sunscreen every 2 hours outdoors, and add a cap or umbrella.'],
  },
  marks: {
    title: 'For dark marks',
    tips: ['Sunscreen is the #1 spot fader. Without it, nothing else works.', 'Alpha arbutin every morning, plus brighten nights with the Belo cream.', 'Give it 8–12 weeks. Take a photo today to compare later.'],
  },
}

/* ───────── planning ───────── */

/** Weekly night rotation, Sunday first. */
export function weekPlan(p: SkinProfile): NightKind[] {
  const brightenOrClear: NightKind = p.goals.includes('acne') && !p.goals.includes('spots') && !p.goals.includes('glow') ? 'clear' : 'brighten'
  const alt: NightKind = p.breakouts === 'often' || p.goals.includes('acne') ? 'clear' : brightenOrClear
  if (p.sensitive === 'yes' || p.type === 'dry') return ['recovery', 'exfoliate', brightenOrClear, 'recovery', 'exfoliate', alt, 'recovery']
  return ['recovery', 'exfoliate', brightenOrClear, 'exfoliate', alt, 'exfoliate', brightenOrClear]
}

/** Tonight's routine, adjusted by today's skin check. */
export function tonight(p: SkinProfile, date: Date, concerns: Concern[], scanPick?: NightKind): { kind: NightKind; planned: NightKind; reason?: string } {
  const planned = weekPlan(p)[date.getDay()]
  const has = (c: Concern) => concerns.includes(c)
  if (has('irritated')) return { kind: 'recovery', planned, reason: 'Your skin is red or stinging, so tonight is a rest night.' }
  if (scanPick) return { kind: scanPick, planned, reason: scanPick === planned ? 'Your face scan agrees with tonight’s plan.' : 'Picked from your face scan.' }
  if (has('sun') && (planned === 'exfoliate' || planned === 'brighten')) return { kind: 'recovery', planned, reason: 'Lots of sun today, so no strong actives tonight.' }
  if (has('dry') && planned === 'exfoliate') return { kind: 'recovery', planned, reason: 'Your skin feels dry, so glycolic waits for another night.' }
  if (has('pimple') && planned !== 'exfoliate') return { kind: 'clear', planned, reason: 'Switched to a clear-skin night for the new pimple.' }
  return { kind: planned, planned }
}

/** Gaps worth filling, based on the survey. */
export function shelfTips(p: SkinProfile): { title: string; body: string }[] {
  const out: { title: string; body: string }[] = []
  if (p.breakouts !== 'rarely' || p.goals.includes('acne'))
    out.push({ title: 'Add a pimple fighter', body: 'A 2% salicylic acid (BHA) product unclogs pores. Use it on a clear-skin night, never the same night as glycolic. For a single angry pimple, hydrocolloid pimple patches are cheap and work overnight.' })
  if (p.sun === 'lots') out.push({ title: 'Make reapplying easy', body: 'Outdoors a lot? Carry a sunscreen stick or cushion with SPF to reapply over makeup every 2 hours.' })
  if (p.type === 'dry' || p.goals.includes('hydration')) out.push({ title: 'A richer night moisturizer', body: 'If your skin still feels tight, a ceramide cream at night (over your usual moisturizer) helps repair your barrier.' })
  if (p.sensitive === 'yes') out.push({ title: 'Go slow with actives', body: 'Start glycolic at twice a week. Patch-test anything new behind your ear for 2–3 days first.' })
  if (p.goals.includes('spots') && p.sun !== 'indoors') out.push({ title: 'Protect your progress', body: 'Dark spots come back fast with sun. A wide-brim cap or umbrella on top of sunscreen makes a real difference here.' })
  out.push({ title: 'One change at a time', body: 'Add only one new product every 2 weeks, so you can tell what helps and what breaks you out.' })
  return out
}

export const RULES = [
  'Sunscreen every morning, even on cloudy or indoor days.',
  'Exfoliant and spot cream never on the same night.',
  'Exfoliate at night only. It makes skin more sun-sensitive.',
  'Thinnest to thickest: serums, then cream, then sunscreen.',
  'Stinging that lasts? Rest your skin with recovery nights.',
]

/* ───────── face scan ───────── */

export type SkinReading = {
  is_face: boolean
  photo_ok: boolean
  concerns: Exclude<Concern, 'sun'>[]
  observations: { area: string; note: string }[]
  summary: string
  tonight: NightKind
  tips: string[]
  see_derm: boolean
  at?: number
}

/* ───────── body care (glycolic, a few nights a week) ───────── */

export type BodyArea = { id: 'underarm' | 'bikini'; label: string; emoji: string; days: number[]; how: string; does: string }

/** days: 0 = Sunday. Spread out so skin gets rest nights in between. */
export const BODY_AREAS: BodyArea[] = [
  { id: 'underarm', label: 'Underarms', emoji: '💪', days: [1, 3, 5], does: 'Evens out darkening and helps with odor.', how: 'Glycolic on a cotton pad over clean, dry underarms at night. Let it dry. No deodorant until morning.' },
  { id: 'bikini', label: 'Bikini line', emoji: '🩲', days: [2, 6], does: 'Helps ingrown hairs, bumps and dark spots from shaving.', how: 'Glycolic on a cotton pad along the bikini line and inner thighs only, on the outer skin. Let it dry before clothes.' },
]

export const bodyItem = (id: BodyArea['id']) => `body:${id}`
export const bodyDue = (date: Date) => BODY_AREAS.filter((a) => a.days.includes(date.getDay()))

export const BODY_RULES = [
  'Outer skin only. Never inside or on the most sensitive inner areas.',
  'Wait 24–48 hours after shaving or waxing, and skip any cuts, bumps that are open, or irritated skin.',
  'If it stings a lot or turns red, rinse it off and skip that area for a few days.',
  'Try a small patch first the first time.',
]
