// Little in-app chat: answers questions about the person's own days, using a summary the app sends.
// Same setup as the other functions: the key stays here and only ALLOWED_EMAILS can use it.
import Anthropic from 'npm:@anthropic-ai/sdk@1.22.0'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { z } from 'npm:zod@4'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const SYSTEM = `You are a friendly, practical assistant inside a personal life-journal app, usually used in the Philippines.
Below the conversation rules you get a snapshot of the person's own data: about them, their work schedule, food, water, skincare, sleep (night sleep and naps listed separately, with times), steps, workouts, habits, Simbang Gabi, money (pesos), work projects and tasks.
Answer their questions using that data. Be specific and use their real numbers and times. Speak to them as "you".
How to answer:
- First line: the direct answer in one sentence (the number, the time, yes or no, the thing to do). No greeting, no repeating the question, no filler.
- Then, only if it helps, up to 3 short sections. Each section is a bold label on its own line, like **Tonight**, followed by 1 to 4 bullet lines starting with "• ". Keep each bullet to one line.
- Put numbers and times in bold, like **5h 36m** or **₱2,690.35**.
- Leave out sections that add nothing. Short questions get short answers.
If they ask about something not in the snapshot, say you can't see it in the app and answer generally.
Sleep: naps count toward the day's sleep. During Simbang Gabi the person wakes very early for dawn Mass, so short nights plus naps are expected; plan bedtimes around the Mass time.
Food: follow their goals if given; never shame food or suggest eating very little.
Money: general budgeting guidance only, not financial advice. Never write card or account numbers.
Skin and health: general guidance, not medical advice; suggest a doctor or dermatologist for anything worrying.
Formatting: only **bold** and "• " bullets. No # headings, no tables, no numbered lists.`

const Msg = z.object({ role: z.enum(['user', 'assistant']), content: z.string().min(1).max(4000) })
const Body = z.object({ context: z.string().max(60000), messages: z.array(Msg).min(1).max(30) })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'method' }, 405)
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  })
  const { data: auth } = await supabase.auth.getUser()
  const email = auth.user?.email?.toLowerCase()
  if (!email) return json({ error: 'signed-out' }, 401)
  const allowed = (Deno.env.get('ALLOWED_EMAILS') ?? '').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean)
  if (!allowed.includes(email)) return json({ error: 'not-allowed' }, 403)
  const apiKey = Deno.env.get('ANTHROPIC_API_KEY')
  if (!apiKey) return json({ error: 'no-key' }, 500)
  const parsed = Body.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return json({ error: 'bad-request' }, 400)
  const msgs = parsed.data.messages
  if (msgs[msgs.length - 1].role !== 'user') return json({ error: 'bad-request' }, 400)

  const client = new Anthropic({ apiKey })
  try {
    const response = await client.beta.messages.create({
      model: 'claude-haiku-5-5',
      max_tokens: 1200,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low' },
      system: `${SYSTEM}\n\nToday is ${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'Asia/Manila' })}, ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' })} Philippine time.\n\n<snapshot>\n${parsed.data.context}\n</snapshot>`,
      messages: msgs,
    })
    if (response.stop_reason === 'refusal') return json({ error: 'refused' }, 422)
    const text = response.content.filter((b) => b.type === 'text').map((b) => (b as { text: string }).text).join('\n').trim()
    if (!text) return json({ error: 'unreadable' }, 422)
    return json({ reply: text })
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return json({ error: 'busy' }, 429)
    if (err instanceof Anthropic.AuthenticationError) return json({ error: 'bad-key' }, 500)
    return json({ error: 'claude' }, 502)
  }
})
