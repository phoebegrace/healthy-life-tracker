// Workout picks: real follow-along YouTube videos (all checked as embeddable),
// chosen for the person from their fitness survey, plus a few moves to try.

export type Style = 'pilates' | 'hiit' | 'walk' | 'dance' | 'strength' | 'yoga' | 'stretch'
export type Focus = 'core' | 'glutes' | 'arms' | 'full' | 'cardio' | 'calm'
export type Equip = 'none' | 'dumbbells' | 'band' | 'rope'

export type Video = {
  id: string
  title: string
  channel: string
  mins: number
  style: Style
  focus: Focus[]
  equip: Equip
  /** 1 beginner, 2 some experience, 3 advanced */
  level: 1 | 2 | 3
  /** No jumping, gentle on knees and neighbours. */
  lowImpact: boolean
  /** Mostly on the floor (needs a mat or soft floor). */
  floor?: boolean
}

export const VIDEOS: Video[] = [
  // Pilates and core
  { id: 'K3GLIs6yNp4', title: '15 min Abs and Hip Workout · Pilates for Beginners', channel: 'Flow with Mira', mins: 16, style: 'pilates', focus: ['core', 'glutes'], equip: 'none', level: 1, lowImpact: true, floor: true },
  { id: 'm5DJMRYDSc0', title: 'Ab Blast · Beginner Pilates Abs', channel: 'blogilates', mins: 17, style: 'pilates', focus: ['core'], equip: 'none', level: 1, lowImpact: true, floor: true },
  { id: 'Oa-xdUN3x08', title: '15 min Beginner Ab Workout', channel: 'MadFit', mins: 18, style: 'pilates', focus: ['core'], equip: 'none', level: 1, lowImpact: true, floor: true },
  { id: 'uH0JkK2mcWQ', title: '15 min Pilates Ab Workout · No Repeats', channel: 'Lidia Mera', mins: 16, style: 'pilates', focus: ['core'], equip: 'none', level: 2, lowImpact: true, floor: true },
  { id: 'FE2qri37Zac', title: '15 min Deep Core Pilates', channel: 'Courtney Watts', mins: 19, style: 'pilates', focus: ['core'], equip: 'none', level: 2, lowImpact: true, floor: true },
  { id: '6ZD4d3_q9Ns', title: '15 min Pilates Workout for Beginners', channel: 'Flow with Mira', mins: 17, style: 'pilates', focus: ['full', 'core'], equip: 'none', level: 1, lowImpact: true, floor: true },
  { id: 'X_WnzMvHT3o', title: '15 min Full Body Hourglass Pilates', channel: 'Lidia Mera', mins: 16, style: 'pilates', focus: ['full', 'core', 'glutes'], equip: 'none', level: 2, lowImpact: true, floor: true },
  { id: 'wtVyZmHnlxM', title: '30 min Pilates · Beginner to Moderate', channel: 'Move With Nicole', mins: 30, style: 'pilates', focus: ['full', 'core'], equip: 'none', level: 1, lowImpact: true, floor: true },
  { id: 'C2HX2pNbUCM', title: '30 min Full Body At-Home Pilates', channel: 'Move With Nicole', mins: 33, style: 'pilates', focus: ['full', 'core', 'glutes'], equip: 'none', level: 2, lowImpact: true, floor: true },
  { id: 'x33O9qGN_us', title: '20 min Killer Abs + Core', channel: 'Train with GainsByBrains', mins: 20, style: 'pilates', focus: ['core'], equip: 'none', level: 3, lowImpact: true, floor: true },
  { id: 'ntS0-44ONHE', title: '20 min Total Abs + Core · Advanced', channel: 'growingannanas', mins: 25, style: 'pilates', focus: ['core'], equip: 'none', level: 3, lowImpact: true, floor: true },
  // Standing abs (no floor)
  { id: 'DNqkPbglnjU', title: '10 min Standing Abs', channel: 'MadFit', mins: 12, style: 'hiit', focus: ['core'], equip: 'none', level: 1, lowImpact: true },
  { id: 'qfWx1EPdhwE', title: '15 min Standing Abs · No Jumping', channel: 'MrandMrsMuscle', mins: 17, style: 'hiit', focus: ['core', 'cardio'], equip: 'none', level: 1, lowImpact: true },
  { id: 'kvR9ZDO-_Yo', title: '15 min All Standing Cardio Abs', channel: 'Eleni Fit', mins: 16, style: 'hiit', focus: ['core', 'cardio'], equip: 'none', level: 2, lowImpact: true },
  // Cardio and HIIT
  { id: 'yUUD_lNTt9o', title: '10 min Happy HIIT · No Jumping', channel: 'MonikaFit', mins: 11, style: 'hiit', focus: ['cardio', 'full'], equip: 'none', level: 1, lowImpact: true },
  { id: 'PwXUHMKamP8', title: '10 min Cardio HIIT · All Standing', channel: 'Nobadaddiction', mins: 11, style: 'hiit', focus: ['cardio', 'full'], equip: 'none', level: 2, lowImpact: false },
  { id: 'IT94xC35u6k', title: '20 min Fat Burning Workout for Total Beginners', channel: 'MadFit', mins: 22, style: 'hiit', focus: ['cardio', 'full'], equip: 'none', level: 1, lowImpact: false },
  { id: 'J8EeluUr4ak', title: '20 min No Jumping Full Body HIIT', channel: 'growingannanas', mins: 24, style: 'hiit', focus: ['cardio', 'full'], equip: 'none', level: 1, lowImpact: true },
  { id: 'HhdYlniTjvg', title: '20 min Full Body HIIT · All Standing', channel: 'MadFit', mins: 22, style: 'hiit', focus: ['cardio', 'full'], equip: 'none', level: 2, lowImpact: false },
  { id: 'cbKkB3POqaY', title: '25 min Full Body HIIT for Beginners', channel: 'growingannanas', mins: 28, style: 'hiit', focus: ['cardio', 'full'], equip: 'none', level: 2, lowImpact: false },
  // Walking
  { id: 'm1DBJhxKmiU', title: 'Do This Every Morning · 20 min Low Impact', channel: 'growwithjo', mins: 22, style: 'walk', focus: ['cardio', 'full'], equip: 'none', level: 1, lowImpact: true },
  { id: 'g6umVcct5Sw', title: '20 min Walk at Home', channel: 'Lucy Wyndham-Read', mins: 22, style: 'walk', focus: ['cardio'], equip: 'none', level: 1, lowImpact: true },
  // Dance
  { id: 'xnDhDaVxNng', title: '2000s Dance Workout · 15 min', channel: 'growwithjo', mins: 18, style: 'dance', focus: ['cardio', 'full'], equip: 'none', level: 1, lowImpact: false },
  { id: 'xpzXQgBDFaQ', title: '20 min Dance Cardio · Knee Friendly, No Jumping', channel: 'BurpeeGirl', mins: 22, style: 'dance', focus: ['cardio'], equip: 'none', level: 1, lowImpact: true },
  { id: '571lzh-dPCI', title: '20 min Diet Dance Workout', channel: 'Sunny Funny Fitness', mins: 23, style: 'dance', focus: ['cardio', 'full'], equip: 'none', level: 2, lowImpact: false },
  { id: 'v3SGmJPDNVw', title: '20 min Sweaty Cardio Dance · All Standing', channel: 'Eleni Fit', mins: 20, style: 'dance', focus: ['cardio', 'full'], equip: 'none', level: 2, lowImpact: false },
  // Glutes and legs
  { id: 'p-uUnrCdhR8', title: '15 min Booty Workout · Low Impact, Knee Friendly', channel: 'Pamela Reif', mins: 16, style: 'strength', focus: ['glutes'], equip: 'none', level: 1, lowImpact: true, floor: true },
  { id: '5jRjsuRbs60', title: '15 min Beginner Booty · No Squats or Jumps', channel: 'Eylem Abaci', mins: 16, style: 'strength', focus: ['glutes'], equip: 'none', level: 1, lowImpact: true, floor: true },
  { id: 'igg_i3m7xmE', title: '15 min Booty Burn', channel: 'MadFit', mins: 17, style: 'strength', focus: ['glutes'], equip: 'none', level: 2, lowImpact: true },
  { id: '8t_NloVDljo', title: '20 min Booty / Leg Workout with Dumbbells', channel: 'MadFit', mins: 22, style: 'strength', focus: ['glutes'], equip: 'dumbbells', level: 2, lowImpact: true },
  { id: 'LA5iYbPuaG0', title: '20 min Lower Body Strength with Dumbbells', channel: 'Kaleigh Cohen Strength', mins: 24, style: 'strength', focus: ['glutes'], equip: 'dumbbells', level: 2, lowImpact: true },
  { id: '1T3v_leyDIE', title: '20 min Glutes & Hamstrings with Dumbbells', channel: 'Caroline Girvan', mins: 24, style: 'strength', focus: ['glutes'], equip: 'dumbbells', level: 3, lowImpact: true },
  // Arms and full-body strength
  { id: 'd7j9p9JpLaE', title: '15 min Standing Arm Workout with Dumbbells', channel: 'fitbymik', mins: 16, style: 'strength', focus: ['arms'], equip: 'dumbbells', level: 1, lowImpact: true },
  { id: 'X6gWQ1Lcvjg', title: '15 min Dumbbell Arms & Shoulders', channel: 'Caroline Girvan', mins: 17, style: 'strength', focus: ['arms'], equip: 'dumbbells', level: 2, lowImpact: true },
  { id: 'NtgpX9twRmg', title: '20 min Full Body Resistance Band · Beginners', channel: 'HASfit', mins: 29, style: 'strength', focus: ['full', 'arms', 'glutes'], equip: 'band', level: 1, lowImpact: true },
  { id: 'mdFM2msfsbw', title: '20 min Full Body Resistance Band Strength', channel: 'Juice & Toya', mins: 26, style: 'strength', focus: ['full', 'arms', 'glutes'], equip: 'band', level: 2, lowImpact: true },
  { id: '0yYiErHenzs', title: 'Full Body Beginner Dumbbell Workout', channel: 'growwithjo', mins: 30, style: 'strength', focus: ['full', 'arms', 'glutes'], equip: 'dumbbells', level: 1, lowImpact: true },
  { id: 'HlMjGJBLYY0', title: '30 min Full Body Dumbbell · No Jumping', channel: 'MIZI', mins: 31, style: 'strength', focus: ['full', 'arms', 'glutes', 'cardio'], equip: 'dumbbells', level: 2, lowImpact: true },
  { id: 'GViX8riaHX4', title: '30 min Full Body Dumbbell Workout', channel: 'Caroline Girvan', mins: 36, style: 'strength', focus: ['full', 'arms', 'glutes'], equip: 'dumbbells', level: 3, lowImpact: true },
  // Yoga, stretching and recovery
  { id: 'IvAx7q2LKqk', title: 'Yoga for Bloating & Digestion', channel: 'SarahBethYoga', mins: 12, style: 'yoga', focus: ['calm', 'core'], equip: 'none', level: 1, lowImpact: true, floor: true },
  { id: 'hbguV_f6XOo', title: 'Yoga for Digestion', channel: 'Yoga With Adriene', mins: 14, style: 'yoga', focus: ['calm'], equip: 'none', level: 1, lowImpact: true, floor: true },
  { id: 'CLDHeV9OI5U', title: '10-Minute Bedtime Yoga', channel: 'Yoga With Adriene', mins: 13, style: 'yoga', focus: ['calm'], equip: 'none', level: 1, lowImpact: true, floor: true },
  { id: 'q-76wcHi9GM', title: 'Bedtime Yoga Stretch for Good Sleep', channel: 'Yoga with Kassandra', mins: 11, style: 'yoga', focus: ['calm'], equip: 'none', level: 1, lowImpact: true, floor: true },
  { id: 'ihba9Lw0tv4', title: '10 min Morning Stretch for Every Day', channel: 'Mady Morrison', mins: 12, style: 'stretch', focus: ['calm', 'full'], equip: 'none', level: 1, lowImpact: true, floor: true },
  { id: 'COO2S7lPBzA', title: '10 min Total Body Stretch', channel: 'Tone and Tighten', mins: 11, style: 'stretch', focus: ['calm', 'full'], equip: 'none', level: 1, lowImpact: true },
  { id: 's-1vMbAgYWU', title: '20 min Yoga for Flexibility', channel: 'Yoga with Kassandra', mins: 19, style: 'yoga', focus: ['calm', 'full'], equip: 'none', level: 1, lowImpact: true, floor: true },
  { id: 'CM43AZaRXNw', title: '20 min Strength & Energy Yoga Flow', channel: 'Yoga with Kassandra', mins: 19, style: 'yoga', focus: ['full', 'core'], equip: 'none', level: 2, lowImpact: true, floor: true },
]

/* ───────── survey ───────── */

export type Goal = 'tummy' | 'glutes' | 'arms' | 'energy' | 'bloat' | 'sleep'
export type FitnessProfile = {
  goals: Goal[]
  level: 1 | 2 | 3
  minutes: 10 | 20 | 30
  equipment: Equip[]
  styles: Style[]
  /** Things to go easy on. */
  easy: ('knees' | 'back' | 'nojump')[]
  days: 3 | 5 | 7
  stepGoal: number
}

export const DEFAULT_PROFILE: FitnessProfile = {
  goals: ['tummy', 'bloat'],
  level: 1,
  minutes: 20,
  equipment: ['none'],
  styles: ['pilates', 'dance', 'yoga'],
  easy: [],
  days: 5,
  stepGoal: 8000,
}

export const SURVEY = {
  goals: [
    { v: 'tummy', label: 'Toned tummy & core', emoji: '🎯' },
    { v: 'glutes', label: 'Glutes & legs', emoji: '🍑' },
    { v: 'arms', label: 'Toned arms', emoji: '💪' },
    { v: 'energy', label: 'More energy & cardio', emoji: '⚡️' },
    { v: 'bloat', label: 'Less bloating', emoji: '🌿' },
    { v: 'sleep', label: 'Better sleep & flexibility', emoji: '🌙' },
  ],
  level: [
    { v: 1, label: 'Just starting' },
    { v: 2, label: 'Some experience' },
    { v: 3, label: 'Very active' },
  ],
  minutes: [
    { v: 10, label: '10 min' },
    { v: 20, label: '15–20 min' },
    { v: 30, label: '30 min' },
  ],
  equipment: [
    { v: 'none', label: 'Nothing, just me' },
    { v: 'dumbbells', label: 'Dumbbells' },
    { v: 'band', label: 'Resistance band' },
    { v: 'rope', label: 'Jump rope (now and then)' },
  ],
  styles: [
    { v: 'pilates', label: 'Pilates' },
    { v: 'hiit', label: 'HIIT' },
    { v: 'dance', label: 'Dance' },
    { v: 'yoga', label: 'Yoga' },
    { v: 'walk', label: 'Walking' },
    { v: 'strength', label: 'Strength' },
  ],
  easy: [
    { v: 'knees', label: 'Knees' },
    { v: 'back', label: 'Lower back' },
    { v: 'nojump', label: 'No jumping' },
  ],
  days: [
    { v: 3, label: '2–3 days' },
    { v: 5, label: '4–5 days' },
    { v: 7, label: 'Every day' },
  ],
  stepGoal: [
    { v: 6000, label: '6,000' },
    { v: 8000, label: '8,000' },
    { v: 10000, label: '10,000' },
  ],
} as const

/* ───────── picking ───────── */

const GOAL_FOCUS: Record<Goal, Focus[]> = {
  tummy: ['core'],
  glutes: ['glutes'],
  arms: ['arms'],
  energy: ['cardio'],
  bloat: ['calm', 'core'],
  sleep: ['calm'],
}

/** What today is for, so the week has variety: hard days, easy days, and rest. */
export type Energy = 'low' | 'ok' | 'high'

export function dayPlan(p: FitnessProfile, date: Date, energy?: Energy): { kind: 'train' | 'cardio' | 'recover'; label: string } {
  const dow = (date.getDay() + 6) % 7 // Monday = 0
  const weeks: Record<FitnessProfile['days'], ('train' | 'cardio' | 'recover')[]> = {
    3: ['train', 'recover', 'cardio', 'recover', 'train', 'recover', 'recover'],
    5: ['train', 'cardio', 'train', 'recover', 'train', 'cardio', 'recover'],
    7: ['train', 'cardio', 'train', 'recover', 'train', 'cardio', 'recover'],
  }
  const planned = weeks[p.days][dow]
  if (energy === 'low' && planned !== 'recover') return { kind: 'recover', label: 'Low-energy day: go gentle' }
  if (energy === 'high' && planned === 'recover') return { kind: 'cardio', label: 'Feeling good: light cardio' }
  const kind = planned
  return { kind, label: kind === 'train' ? 'Strength & tone day' : kind === 'cardio' ? 'Move & sweat day' : 'Easy recovery day' }
}

function score(v: Video, p: FitnessProfile, kind: 'train' | 'cardio' | 'recover', energy?: Energy) {
  if (!p.equipment.includes(v.equip) && v.equip !== 'none') return -Infinity
  if ((p.easy.includes('knees') || p.easy.includes('nojump')) && !v.lowImpact) return -Infinity
  let s = 0
  const wanted = new Set(p.goals.flatMap((g) => GOAL_FOCUS[g]))
  for (const f of v.focus) if (wanted.has(f)) s += 3
  if (p.styles.includes(v.style)) s += 4
  s -= Math.abs(v.level - p.level) * 3
  s -= Math.abs(v.mins - p.minutes) / 4
  if (p.easy.includes('back') && v.focus.includes('core') && v.level === 3) s -= 4
  if (kind === 'recover') s += v.focus.includes('calm') ? 8 : v.style === 'walk' ? 4 : -8
  if (kind === 'cardio') s += v.focus.includes('cardio') ? 6 : -3
  if (kind === 'train') s += v.style === 'strength' || v.style === 'pilates' ? 5 : v.focus.includes('calm') ? -6 : 0
  if (v.equip !== 'none' && p.equipment.includes(v.equip)) s += 2 // use the gear they own
  if (energy === 'low') s -= v.mins > 20 ? 4 : 0
  if (energy === 'high' && kind !== 'recover') s += v.level >= p.level ? 2 : 0
  return s
}

/** Videos for today, best first. `day` keeps picks steady through the day but varied across days. */
export function picksFor(p: FitnessProfile, date: Date, energy?: Energy): { video: Video; why: string }[] {
  const { kind } = dayPlan(p, date, energy)
  const seed = Math.floor(date.getTime() / 86_400_000)
  const ranked = VIDEOS.map((v, i) => ({ v, s: score(v, p, kind, energy) + (((seed * 31 + i * 17) % 7) / 7) * 2.5 }))
    .filter((x) => x.s > -Infinity)
    .sort((a, b) => b.s - a.s)
    .slice(0, 6)
  return ranked.map(({ v }) => ({ video: v, why: reason(v, p, kind) }))
}

function reason(v: Video, p: FitnessProfile, kind: 'train' | 'cardio' | 'recover') {
  const bits: string[] = []
  const hit = p.goals.find((g) => GOAL_FOCUS[g].some((f) => v.focus.includes(f)))
  const goalText: Record<Goal, string> = { tummy: 'works your core', glutes: 'targets glutes and legs', arms: 'tones your arms', energy: 'gets your heart up', bloat: 'helps with bloating', sleep: 'helps you unwind' }
  if (hit) bits.push(goalText[hit])
  if (v.lowImpact && p.easy.length) bits.push('easy on the joints')
  if (v.level === 1 && p.level === 1) bits.push('beginner friendly')
  if (v.equip !== 'none') bits.push(`uses your ${v.equip === 'band' ? 'band' : 'dumbbells'}`)
  const start = kind === 'recover' ? 'A gentle one for today: ' : kind === 'cardio' ? 'Cardio for today: ' : 'For today: '
  return start + (bits.length ? bits.join(', ') : `${v.mins} minutes of ${v.style}`) + '.'
}

/* ───────── moves to try (no video needed) ───────── */

type Move = { name: string; dose: string; tip: string; focus: Focus; equip?: Equip; lowImpact: boolean; floor?: boolean }

const MOVES: Move[] = [
  { name: 'Dead bug', dose: '3 × 10 each side', tip: 'Press your lower back into the floor the whole time.', focus: 'core', lowImpact: true, floor: true },
  { name: 'Forearm plank', dose: '3 × 30 sec', tip: 'Squeeze glutes, breathe slowly.', focus: 'core', lowImpact: true, floor: true },
  { name: 'Standing side crunch', dose: '3 × 12 each side', tip: 'Elbow to knee, stay tall.', focus: 'core', lowImpact: true },
  { name: 'Glute bridge', dose: '3 × 15', tip: 'Pause 2 seconds at the top.', focus: 'glutes', lowImpact: true, floor: true },
  { name: 'Donkey kick', dose: '3 × 12 each side', tip: 'Keep hips square to the floor.', focus: 'glutes', lowImpact: true, floor: true },
  { name: 'Goblet squat', dose: '3 × 12', tip: 'Sit back like into a chair.', focus: 'glutes', equip: 'dumbbells', lowImpact: true },
  { name: 'Banded side steps', dose: '3 × 15 steps each way', tip: 'Band above the knees, stay low.', focus: 'glutes', equip: 'band', lowImpact: true },
  { name: 'Wall push-up', dose: '3 × 12', tip: 'Body in one straight line.', focus: 'arms', lowImpact: true },
  { name: 'Dumbbell shoulder press', dose: '3 × 10', tip: 'Ribs down, don’t arch.', focus: 'arms', equip: 'dumbbells', lowImpact: true },
  { name: 'Band row', dose: '3 × 12', tip: 'Squeeze shoulder blades together.', focus: 'arms', equip: 'band', lowImpact: true },
  { name: 'Marching high knees', dose: '3 × 45 sec', tip: 'Swing your arms, no jumping needed.', focus: 'cardio', lowImpact: true },
  { name: 'Jumping jacks', dose: '3 × 40 sec', tip: 'Land softly.', focus: 'cardio', lowImpact: false },
  { name: 'Jump rope intervals', dose: '6 × 30 sec on, 30 sec rest', tip: 'Small hops on the balls of your feet. No rope? Do it without one.', focus: 'cardio', equip: 'rope', lowImpact: false },
  { name: 'Cat–cow', dose: '10 slow rounds', tip: 'Move with your breath.', focus: 'calm', lowImpact: true, floor: true },
  { name: 'Child’s pose with side reach', dose: '1 min each side', tip: 'Great for bloating.', focus: 'calm', lowImpact: true, floor: true },
  { name: 'Legs up the wall', dose: '3–5 min', tip: 'Calms you before sleep.', focus: 'calm', lowImpact: true, floor: true },
]

export function movesFor(p: FitnessProfile, date: Date, energy?: Energy): Move[] {
  const { kind } = dayPlan(p, date, energy)
  const wanted = kind === 'recover' ? ['calm'] : kind === 'cardio' ? ['cardio', ...p.goals.flatMap((g) => GOAL_FOCUS[g])] : p.goals.flatMap((g) => GOAL_FOCUS[g]).concat('core')
  // The jump rope is a now-and-then treat: only on about one cardio day in five.
  const seed = Math.floor(date.getTime() / 86_400_000)
  const ropeDay = kind === 'cardio' && seed % 5 === 0
  const ok = MOVES.filter((m) => (!m.equip || p.equipment.includes(m.equip)) && (m.equip !== 'rope' || ropeDay) && (m.lowImpact || !(p.easy.includes('knees') || p.easy.includes('nojump'))))
  const picked: Move[] = ok.filter((m) => m.equip === 'rope')
  for (const f of wanted) for (const m of ok) if (m.focus === f && !picked.includes(m) && picked.length < 4) picked.push(m)
  for (const m of ok) if (picked.length < 4 && !picked.includes(m) && (kind !== 'recover' || m.focus === 'calm')) picked.push(m)
  return picked.slice(0, 4)
}
