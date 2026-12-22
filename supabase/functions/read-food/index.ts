// Reads a food photo with Claude. Runs on Supabase, so the Claude API key
// stays here as a secret (ANTHROPIC_API_KEY) and never reaches the app.
// Only signed-in accounts listed in ALLOWED_EMAILS can use it.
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

const FoodReading = z.object({
  is_food: z.boolean().describe('false when the photo shows no food or drink'),
  name: z.string().describe('Short name for the whole plate, e.g. "Chicken adobo with rice". Empty if not food.'),
  dishes: z.array(z.object({ name: z.string(), kcal: z.number().describe('Rough calories for the portion visible') })).describe('Each separate dish or drink visible'),
  cuisine: z.string().describe('e.g. Filipino, Japanese, Italian; empty if unsure'),
  tags: z.array(z.string()).describe('2 to 4 short lowercase tags, e.g. fried, high-protein, sweet, veggies'),
  total_kcal: z.number().describe('Rough total calories for everything visible'),
  closest_food_id: z.string().describe('The id from the list given that is closest, or "custom"'),
  recommendation: z.string().describe('One or two short, kind, practical sentences tailored to this meal and the day so far'),
})

const SYSTEM = `You read food photos for a personal food journal.
Use what you're told about the person (age, height, weight, goals). If nothing is given, assume a healthy adult in the Philippines who often eats Filipino home food, and don't assume weight loss is a goal.

Identify what is in the photo and estimate calories for the portion you can see. Calories are rough guides, so give a sensible single number rather than a range.

Write the recommendation like a supportive friend who knows nutrition: concrete and short (at most two sentences), about this meal and the rest of the day. Good topics: protein, fibre and vegetables, water, salt or bloating, sugar, eating earlier in the evening for sleep. Never shame food, never suggest skipping meals or eating very little, and do not give medical advice.

If the photo shows no food or drink, set is_food to false, use empty strings and empty lists, and 0 calories.`

const Body = z.object({
  image: z.string().max(4_000_000),
  media_type: z.enum(['image/jpeg', 'image/png']),
  time: z.string().max(40),
  eaten_today: z.number(),
  guide_kcal: z.number(),
  foods: z.string().max(5000),
  about: z.string().max(1500).optional(),
})

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'method' }, 405)

  // Who is asking: only signed-in accounts on the allow list.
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
  const b = parsed.data

  const client = new Anthropic({ apiKey })
  try {
    const response = await client.beta.messages.parse({
      model: 'claude-haiku-5-5',
      max_tokens: 4000,
      // If a request is ever declined, the API retries it on a fallback model in the same call.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: betaZodOutputFormat(FoodReading) },
      system: SYSTEM,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: b.media_type, data: b.image } },
            {
              type: 'text',
              text: `${b.about ? `About me: ${b.about}\n` : ''}Time now: ${b.time}.
Eaten so far today: about ${Math.round(b.eaten_today)} kcal, against a daily guide of about ${b.guide_kcal} kcal.

Foods list for closest_food_id:
${b.foods}`,
            },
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
