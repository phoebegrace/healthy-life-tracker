// Reads a credit card or pay-later statement PDF with Claude and breaks it down.
// Same setup as read-food: the key stays here, only ALLOWED_EMAILS can use it, and the PDF is never stored.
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

const CATS = ['food', 'groceries', 'transport', 'bills', 'family', 'shopping', 'beauty', 'health', 'fun', 'subscriptions', 'loans', 'other'] as const

const Statement = z.object({
  readable: z.boolean().describe('false if this is not a card/pay-later statement or cannot be read'),
  issuer: z.string().describe('e.g. MariBank Credit Card, SPayLater'),
  statement_date: z.string().describe('YYYY-MM-DD, or empty'),
  due_date: z.string().describe('Payment due date YYYY-MM-DD, or empty'),
  total_due: z.number().describe('Total amount due / statement balance in PHP'),
  minimum_due: z.number().describe('Minimum amount due, 0 if not shown'),
  credit_limit: z.number().describe('Credit limit, 0 if not shown'),
  previous_balance: z.number(),
  payments_credits: z.number().describe('Total payments and credits this period'),
  new_charges: z.number().describe('Total new purchases, fees and interest this period'),
  cashback: z.number().describe('Cashback or rewards earned this period in PHP, 0 if none'),
  fees_interest: z.number().describe('Total fees, interest and finance charges this period'),
  transactions: z.array(
    z.object({
      date: z.string().describe('YYYY-MM-DD'),
      description: z.string().describe('Merchant or description, cleaned up and short'),
      amount: z.number().describe('Positive number in PHP'),
      type: z.enum(['purchase', 'payment', 'fee', 'interest', 'cashback', 'refund', 'installment']),
      category: z.enum(CATS),
      installment_current: z.number().describe('For installment lines like 2/6, the 2; else 0'),
      installment_total: z.number().describe('For installment lines like 2/6, the 6; else 0'),
    }),
  ),
  summary: z.string().describe('2-3 short sentences: what is owed, by when, and the main things it was spent on'),
  insights: z.array(z.string()).describe('2-4 specific observations with numbers (top categories, repeated merchants, fees, installments still running)'),
  tips: z.array(z.string()).describe('1-3 practical tips, e.g. pay the full balance before the due date to avoid interest'),
})

const SYSTEM = `You read a Philippine credit card or pay-later statement (PDF) for a personal budgeting app. Amounts are in pesos (PHP).
Extract the statement totals and every transaction line accurately. Purchases, fees and interest are charges; payments, refunds and cashback are credits. For installment lines (e.g. "INSTALLMENT 2/6" or "2 of 6"), fill installment_current and installment_total.
Never output card numbers, account numbers or the cardholder's address. Keep descriptions short (merchant names).
Then write a short, friendly summary, insights with real numbers, and practical tips. General budgeting guidance only, not financial advice.
If the document is not a statement or is unreadable, set readable to false and leave the rest empty or 0.`

const Body = z.object({ pdf: z.string().max(12_000_000), card: z.string().max(80) })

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
      model: 'claude-sonnet-5-6',
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: betaZodOutputFormat(Statement) },
      system: SYSTEM,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: parsed.data.pdf } },
            { type: 'text', text: `This is my ${parsed.data.card} statement. Please read and break it down.` },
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
    if (err instanceof Anthropic.BadRequestError) return json({ error: 'pdf' }, 422)
    return json({ error: 'claude' }, 502)
  }
})
