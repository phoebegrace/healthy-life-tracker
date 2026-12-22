// Reads a receipt photo with Claude and breaks down the spending.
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

const CATS = ['food', 'groceries', 'transport', 'bills', 'family', 'shopping', 'beauty', 'health', 'fun', 'subscriptions', 'other'] as const

const Receipt = z.object({
  is_receipt: z.boolean().describe('false if the photo is not a receipt or invoice'),
  merchant: z.string().describe('Store or restaurant name, short'),
  date: z.string().describe('YYYY-MM-DD if printed, else empty'),
  time: z.string().describe('HH:MM 24h if printed, else empty'),
  total: z.number().describe('Grand total paid in PHP'),
  items: z.array(z.object({ name: z.string().describe('Short, readable item name'), amount: z.number().describe('Line total in PHP'), category: z.enum(CATS) })),
  discounts: z.number().describe('Total discounts, 0 if none'),
  payment: z.string().describe('How it was paid if shown, e.g. Cash, GCash, Maya, card; else empty'),
  summary: z.string().describe('One short sentence about this purchase'),
  tip: z.string().describe('One short, kind money tip about it, or empty'),
})

const SYSTEM = `You read a receipt photo (usually from the Philippines, amounts in pesos) for a personal budgeting app.
Extract the merchant, date, grand total and each item with its line total, and give each item a spending category.
Make item names short and readable (expand cryptic abbreviations when obvious). If there are too many items, group similar small ones.
Never include card numbers, TIN, addresses or loyalty numbers. If it is not a receipt, set is_receipt to false and leave the rest empty or 0.
Keep the summary and tip short and kind. General budgeting guidance only.`

const Body = z.object({ image: z.string().max(6_000_000), media_type: z.enum(['image/jpeg', 'image/png']) })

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
      model: 'claude-haiku-5-5',
      max_tokens: 6000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: betaZodOutputFormat(Receipt) },
      system: SYSTEM,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: parsed.data.media_type, data: parsed.data.image } },
            { type: 'text', text: 'Here is my receipt.' },
          ],
        },
      ],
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
