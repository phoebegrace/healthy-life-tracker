/** Little messages for Home: kind words for your head, plus nudges that fit the season and your day. */

export type Nudge = { icon: string; text: string; tone: 'calm' | 'season' | 'money' | 'body' }

const CALM: string[] = [
  'You don’t have to do everything today. Pick one thing and be proud of it.',
  'Rest is part of the work, not a break from it.',
  'Drink some water, roll your shoulders back, unclench your jaw.',
  'You’re allowed to take things slowly. Slow still gets there.',
  'Be as kind to yourself as you are to your friends.',
  'A bad day is not a bad life. Tomorrow resets.',
  'Step outside for five minutes. Sunlight and air help more than you’d think.',
  'Text someone you love just to say hi.',
  'Progress, not perfection. You’re doing better than you think.',
  'It’s okay to say no to things that drain you.',
  'Put the phone down for ten minutes and just breathe.',
  'You’ve handled every hard day so far. That’s a 100% record.',
  'Write down one good thing that happened today, even a tiny one.',
  'Your worth isn’t measured by how productive you were today.',
  'Feeling overwhelmed? Do the next small thing, then the next.',
  'Play a song you love and give yourself three minutes.',
]

const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
const daysUntil = (now: Date, m: number, dd: number) => {
  let t = new Date(now.getFullYear(), m, dd)
  if (day(t) < day(now)) t = new Date(now.getFullYear() + 1, m, dd)
  return Math.round((day(t) - day(now)) / 86_400_000)
}

export type NudgeCtx = {
  afterDues?: number | null
  sleptMins?: number
  glasses?: number
  waterGoal?: number
  workDue?: number
  isWorkDay?: boolean
  name?: string
}

/** Messages that fit today: seasonal ones first, then your day, then calm ones. */
export function nudgesFor(now: Date, c: NudgeCtx): Nudge[] {
  const out: Nudge[] = []
  const xmas = daysUntil(now, 11, 25)
  const m = now.getMonth()
  const d = now.getDate()
  const dow = now.getDay()

  if (m === 11 && d === 24) out.push({ icon: '🎄', tone: 'season', text: 'It’s Noche Buena tonight! Put the phone down and enjoy the people around you.' })
  else if (m === 11 && d === 25) out.push({ icon: '🎁', tone: 'season', text: 'Merry Christmas! Eat well, laugh a lot, and don’t count anything today.' })
  else if (xmas > 0 && xmas <= 30) {
    out.push({ icon: '🎄', tone: 'season', text: `Christmas is ${xmas} day${xmas === 1 ? '' : 's'} away. Why not pick up a small gift for your mom or sister this week, before the rush?` })
    if (c.afterDues != null && c.afterDues > 1500) out.push({ icon: '🎁', tone: 'money', text: 'You’ll still have money left after this month’s dues. A small treat for yourself this Christmas is well earned. Set a budget first.' })
    out.push({ icon: '🛍', tone: 'money', text: 'Christmas sales are tempting. Make a gift list with a peso limit per person so the season doesn’t cost January.' })
  }
  if ((m === 11 && d === 31) || (m === 0 && d === 1)) out.push({ icon: '🌟', tone: 'season', text: 'New year, same lovely you. One small habit beats a long list of resolutions.' })
  if (m === 0 && d <= 15) out.push({ icon: '🐷', tone: 'money', text: 'January is a good month to refill your savings after the holidays. Even ₱500 a week adds up.' })
  if (m === 1 && d <= 14) out.push({ icon: '🌸', tone: 'season', text: `Valentine’s is in ${14 - d || 'less than a'} day${14 - d === 1 ? '' : 's'}. Self-love counts too: plan something nice for yourself.` })
  if (dow === 5) out.push({ icon: '🎉', tone: 'season', text: 'It’s Friday! Plan something fun for the weekend, even if it’s just a long nap.' })
  if (dow === 0) out.push({ icon: '🌿', tone: 'calm', text: 'Sunday reset: tidy one corner, plan your week, then rest.' })

  if (c.sleptMins != null && c.sleptMins > 0 && c.sleptMins < 360) out.push({ icon: '😴', tone: 'body', text: 'You slept under 6 hours. Go easy on yourself today and try to sleep a little earlier tonight.' })
  if (c.waterGoal && c.glasses != null && now.getHours() >= 15 && c.glasses < c.waterGoal / 2) out.push({ icon: '💧', tone: 'body', text: `Only ${c.glasses} glass${c.glasses === 1 ? '' : 'es'} of water so far. Grab one now?` })
  if (c.workDue) out.push({ icon: '💼', tone: 'calm', text: `${c.workDue} work task${c.workDue === 1 ? '' : 's'} due today. Do the hardest one first, then the rest feels lighter.` })
  if (c.isWorkDay && now.getHours() >= 14 && now.getHours() < 16) out.push({ icon: '☀', tone: 'body', text: 'Shift done? Stretch, eat something, and take a real break before your flexible hours.' })

  // A few calm ones, picked by date so they change every day.
  const seed = Math.floor(day(now) / 86_400_000)
  for (let i = 0; i < 4; i++) out.push({ icon: '🤍', tone: 'calm', text: CALM[(seed * 7 + i * 5) % CALM.length] })
  // No repeats.
  return out.filter((n, i) => out.findIndex((x) => x.text === n.text) === i)
}
