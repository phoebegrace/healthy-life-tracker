// Writes today's highlights across food, skin, money, fitness, sleep and habits with Claude.
// Same setup as read-food: the key stays here and only ALLOWED_EMAILS can use it.
import Anthropic from 'npm:@anthropic-ai/sdk@1.22.0'
import { betaZodOutputFormat } from 'npm:@anthropic-ai/sdk@1.22.0/helpers/beta/zod'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { z } from 'npm:zod@4'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const Highlights = z.object({
  headline: z.string().describe('One warm, specific sentence about how things are going overall'),
  areas: z.array(
    z.object({
      area: z.enum(['food', 'skin', 'money', 'fitness', 'sleep', 'habits']),
      status: z.enum(['good', 'okay', 'watch']).describe('good = on track, okay = fine, watch = needs attention'),
      title: z.string().describe('Short headline with a number, e.g. "1,240 kcal so far, protein low"'),
      detail: z.string().describe('One or two sentences explaining, using her real numbers'),
      tip: z.string().describe('One concrete thing to do today'),
    }),
  ).describe('One entry per area that has data; skip areas with nothing logged'),
  focus: z.array(z.string()).describe('Top 3 things to do today, short, most important first'),
})

const SYSTEM = `You are a warm, practical daily coach inside a personal life-journal app for a young woman in the Philippines.
You get a summary of her day and recent days: food, water, skincare, money (pesos), workouts, steps, sleep, habits, journal mood.
Write today's highlights: honest and encouraging, specific, using her real numbers. Keep every line short.
Food: she is a healthy weight; goals are a toned tummy, less bloating, steady energy and better sleep, not weight loss. Never shame food or suggest eating very little.
Money: general budgeting guidance only, not financial advice.
Skin: general skincare guidance, not medical advice.
Skip areas with no data. If almost nothing is logged, say so kindly and suggest one small thing to log.`

const AREA = z.enum(['food', 'skin', 'money', 'fitness', 'sleep', 'habits'])
const Body = z.object({ summary: z.string().max(40000), only: AREA.optional() })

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

  const client = new Anthropic({ apiKey })
  try {
    const response = await client.beta.messages.parse({
      model: 'claude-opus-5-5',
      max_tokens: parsed.data.only ? 1500 : 6000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: betaZodOutputFormat(Highlights) },
      system: parsed.data.only
        ? `${SYSTEM}\n\nThis is a quick update for one area only: ${parsed.data.only}. Return exactly one entry in areas, for ${parsed.data.only}, even if little is logged (then gently say what to log). Keep headline to a short line about that area and focus to at most one item.`
        : SYSTEM,
      messages: [{ role: 'user', content: parsed.data.summary }],
    })
    if (response.stop_reason === 'refusal') return json({ error: 'refused' }, 422)
    if (!response.parsed_output) return json({ error: 'unreadable' }, 422)
    return json(response.parsed_output)
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return json({ error: 'busy' }, 429)
    if (err instanceof Anthropic.AuthenticationError) return json({ error: 'bad-key' }, 500)
    return json({ error: 'claude' }, 502)
  }
})
