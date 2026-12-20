// Reads a face photo for skincare tips with Claude. Same setup as read-food:
// the Claude key stays here (ANTHROPIC_API_KEY), only ALLOWED_EMAILS can use it,
// and the photo is never stored, only read and discarded.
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

const SkinReading = z.object({
  is_face: z.boolean().describe('false when the photo does not clearly show a face'),
  photo_ok: z.boolean().describe('false when lighting, blur, filters or makeup make the skin hard to judge'),
  concerns: z.array(z.enum(['calm', 'pimple', 'oily', 'dry', 'irritated', 'marks'])).describe('What is visible. Use calm only if nothing else applies.'),
  observations: z.array(z.object({ area: z.string().describe('e.g. Forehead, Chin, Cheeks, Nose, T-zone'), note: z.string().describe('Short and neutral, e.g. "2 small red bumps"') })).describe('2 to 5 things you can see'),
  summary: z.string().describe('One or two kind sentences on how the skin looks today'),
  tonight: z.enum(['exfoliate', 'brighten', 'clear', 'recovery']).describe('Best night routine for tonight given what you see'),
  tips: z.array(z.string()).describe('2 to 4 short, practical tips using her own products by name'),
  see_derm: z.boolean().describe('true only for things worth a dermatologist: deep painful or cystic acne, signs of infection, a rash, or an unusual mole'),
})

const SYSTEM = `You look at a selfie to help with a personal skincare routine. You are a calm, kind skincare guide, not a doctor.

Her products:
- Cetaphil cleansing foam
- The Ordinary Glycolic Acid 7% Toning Solution (night only, 2-3x a week, never with the Belo cream)
- The Ordinary Niacinamide 10% + Zinc 1% (oil, pimples, redness)
- The Ordinary Alpha Arbutin 2% + HA (dark spots, marks)
- Aqua whitening moisturizer
- Espoir sun cream (every morning)
- Belo face & neck cream with kojic acid + tranexamic acid (brighten nights, not with glycolic)
- Luxe Organix aloe vera soothing gel (calming, irritation, sun)

Night routines you can pick: exfoliate (glycolic), brighten (arbutin + Belo cream), clear (niacinamide + aloe on spots), recovery (aloe + moisturizer, no actives).

Describe only what is visible: pimples or bumps, blackheads, shine or oil, dry or flaky patches, redness or irritation, dark spots or post-pimple marks, texture. Be specific about where. Never comment on attractiveness, face shape, weight or natural skin tone, and never suggest making her skin lighter: talk about evening out marks and spots instead. Do not diagnose conditions. If the photo is poor (dark, blurry, filtered, heavy makeup), set photo_ok to false and say what would help, but still share what you can. If no face is visible, set is_face false with empty lists.`

const Body = z.object({ image: z.string().max(4_000_000), media_type: z.enum(['image/jpeg', 'image/png']), context: z.string().max(1500) })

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
  const b = parsed.data

  const client = new Anthropic({ apiKey })
  try {
    const response = await client.beta.messages.parse({
      model: 'claude-opus-5-5',
      max_tokens: 4000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: betaZodOutputFormat(SkinReading) },
      system: SYSTEM,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: b.media_type, data: b.image } },
            { type: 'text', text: b.context || 'Here is my face today.' },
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
