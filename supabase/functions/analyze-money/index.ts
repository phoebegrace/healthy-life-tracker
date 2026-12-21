// Reviews a personal money summary with Claude. Same setup as read-food:
// the Claude key stays here, only ALLOWED_EMAILS can use it, nothing is stored.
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

const Analysis = z.object({
  score: z.number().describe('Money health 0-100: cash cushion, debt load, saving rate, spending vs income, bills on time'),
  headline: z.string().describe('One short, warm sentence summing up where they stand'),
  wins: z.array(z.string()).describe('1-3 specific things going well, with numbers'),
  concerns: z.array(z.string()).describe('1-3 specific risks, with numbers. Empty if none.'),
  actions: z.array(z.object({ title: z.string(), detail: z.string().describe('Concrete steps with peso amounts and which of their accounts to use'), impact: z.string().describe('e.g. "Saves about ₱1,200 a month" or "Debt-free 4 months sooner"') })).describe('3-5 prioritized actions, most important first'),
  budgets: z.array(z.object({ category: z.string().describe('One of the category ids given'), amount: z.number() })).describe('Suggested monthly budget per spending category, realistic for their income'),
  savings_plan: z.string().describe('How much to set aside each payday and where (which of their accounts), in one or two sentences'),
})

const SYSTEM = `You are a friendly, practical budgeting coach for a young professional in the Philippines. Amounts are in Philippine pesos (₱).
You get a summary of the person's accounts, income schedule, bills, subscriptions, loans, budgets and recent spending from their own budgeting app.

Give clear, specific, encouraging guidance using their real numbers: spending vs income, saving rate (50/30/20 is a useful guide), emergency fund (3-6 months of expenses), credit card use (pay in full, under 30% of limit), loans (debt payments ideally under ~30% of income; pay highest-interest first if known), subscriptions to cut, categories to trim, bills to prepare for.
Refer to their accounts by name (the main account is marked). Keep each item short.
This is general budgeting education, not professional financial advice: do not recommend specific investment products, stocks, crypto or lenders, and do not tell them to take new loans. If data is thin (few entries), say so and keep advice general.`

const Body = z.object({ summary: z.string().max(60000) })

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
      max_tokens: 8000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: betaZodOutputFormat(Analysis) },
      system: SYSTEM,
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
