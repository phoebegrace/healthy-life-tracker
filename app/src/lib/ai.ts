import Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'

import { FOODS, GUIDE_KCAL } from './foods'

/**
 * Food reading with Claude. The app has no server, so the request goes from
 * this device straight to the Claude API with the user's own key, which is
 * saved only on this device (localStorage), never in the code.
 */

const KEY = 'hlt:claude-key'
export const getApiKey = () => localStorage.getItem(KEY) ?? ''
export const setApiKey = (k: string) => (k ? localStorage.setItem(KEY, k.trim()) : localStorage.removeItem(KEY))
export const hasApiKey = () => getApiKey().length > 0

export const FoodReading = z.object({
  is_food: z.boolean().describe('false when the photo shows no food or drink'),
  name: z.string().describe('Short name for the whole plate, e.g. "Chicken adobo with rice". Empty if not food.'),
  dishes: z
    .array(
      z.object({
        name: z.string(),
        kcal: z.number().describe('Rough calories for the portion visible'),
      }),
    )
    .describe('Each separate dish or drink visible'),
  cuisine: z.string().describe('e.g. Filipino, Japanese, Italian; empty if unsure'),
  tags: z.array(z.string()).describe('2 to 4 short lowercase tags, e.g. fried, high-protein, sweet, veggies'),
  total_kcal: z.number().describe('Rough total calories for everything visible'),
  closest_food_id: z.string().describe('The id from the list given that is closest, or "custom"'),
  recommendation: z
    .string()
    .describe('One or two short, kind, practical sentences tailored to this meal and the day so far'),
})
export type FoodReading = z.infer<typeof FoodReading>

const SYSTEM = `You read food photos for a personal food journal.
The person is 24, about 156 cm and 49 kg (a healthy weight). Their goals are a flatter, toned tummy, less bloating, steadier energy and better sleep, not weight loss. They live in the Philippines and often eat Filipino home food.

Identify what is in the photo and estimate calories for the portion you can see. Calories are rough guides, so give a sensible single number rather than a range.

Write the recommendation like a supportive friend who knows nutrition: concrete and short (at most two sentences), about this meal and the rest of the day. Good topics: protein, fibre and vegetables, water, salt or bloating, sugar, eating earlier in the evening for sleep. Never shame food, never suggest skipping meals or eating very little, and do not give medical advice.

If the photo shows no food or drink, set is_food to false, use empty strings and empty lists, and 0 calories.`

export async function readFood(photo: Blob, context: { eatenToday: number; time: Date }): Promise<FoodReading> {
  const apiKey = getApiKey()
  if (!apiKey) throw new Error('no-key')
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true })

  const data = await blobToBase64(photo)
  const media_type = (photo.type === 'image/png' ? 'image/png' : 'image/jpeg') as 'image/png' | 'image/jpeg'
  const foodList = FOODS.map((f) => `${f.id}: ${f.name} (~${f.kcal} kcal)`).join('\n')

  const response = await client.beta.messages.parse({
    model: 'claude-opus-5-5',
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
          { type: 'image', source: { type: 'base64', media_type, data } },
          {
            type: 'text',
            text: `Time now: ${context.time.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}.
Eaten so far today: about ${Math.round(context.eatenToday)} kcal, against a daily guide of about ${GUIDE_KCAL} kcal.

Foods list for closest_food_id:
${foodList}`,
          },
        ],
      },
    ],
  })

  if (response.stop_reason === 'refusal') throw new Error('refused')
  if (!response.parsed_output) throw new Error('unreadable')
  return response.parsed_output
}

/** A short, human message for a failed reading. */
export function aiErrorMessage(err: unknown): string {
  if (err instanceof Error && err.message === 'no-key') return 'Add your Claude API key in Settings to read photos.'
  if (err instanceof Anthropic.AuthenticationError) return 'Your Claude API key was not accepted. Check it in Settings.'
  if (err instanceof Anthropic.RateLimitError) return 'Too many reads at once. Try again in a minute.'
  if (err instanceof Anthropic.APIConnectionError) return 'Offline. The photo is kept; reading needs a connection.'
  if (err instanceof Anthropic.APIError) return 'Claude could not read this photo right now.'
  return 'Could not read this photo.'
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '')
    r.onerror = reject
    r.readAsDataURL(blob)
  })
}
