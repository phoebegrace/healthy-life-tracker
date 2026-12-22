import Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'

import { FOODS, GUIDE_KCAL } from './foods'
import { supabase } from './sync'

/**
 * Food reading with AI. When signed in, the photo goes to the `read-food`
 * function on Supabase, which holds the AI key as a secret, so the app
 * never sees it. A key saved on this device by an older version still works
 * as a fallback when signed out.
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
Use what you're told about the person (age, height, weight, goals). If nothing is given, assume a healthy adult in the Philippines who often eats Filipino home food, and don't assume weight loss is a goal.

Identify what is in the photo and estimate calories for the portion you can see. Calories are rough guides, so give a sensible single number rather than a range.

Write the recommendation like a supportive friend who knows nutrition: concrete and short (at most two sentences), about this meal and the rest of the day. Good topics: protein, fibre and vegetables, water, salt or bloating, sugar, eating earlier in the evening for sleep. Never shame food, never suggest skipping meals or eating very little, and do not give medical advice.

If the photo shows no food or drink, set is_food to false, use empty strings and empty lists, and 0 calories.`

/** AI can read photos: signed in (through Supabase), or an older on-device key. */
export const canRead = (signedIn: boolean) => (signedIn && !!supabase) || hasApiKey()

class ReadError extends Error {}

export async function readFood(photo: Blob, context: { eatenToday: number; time: Date; about?: string }, signedIn = false): Promise<FoodReading> {
  const data = await blobToBase64(photo)
  const media_type = (photo.type === 'image/png' ? 'image/png' : 'image/jpeg') as 'image/png' | 'image/jpeg'
  const foodList = FOODS.map((f) => `${f.id}: ${f.name} (~${f.kcal} kcal)`).join('\n')
  const time = context.time.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })

  if (signedIn && supabase) {
    const { data: out, error } = await supabase.functions.invoke('read-food', {
      body: { image: data, media_type, time, eaten_today: context.eatenToday, guide_kcal: GUIDE_KCAL, foods: foodList, ...(context.about ? { about: context.about } : {}) },
    })
    if (error) {
      let code = 'claude'
      const res = (error as { context?: Response }).context
      if (res && typeof res.json === 'function') code = (await res.json().catch(() => ({})))?.error ?? code
      else if (error.name === 'FunctionsFetchError') code = 'offline'
      throw new ReadError(code)
    }
    return FoodReading.parse(out)
  }

  const apiKey = getApiKey()
  if (!apiKey) throw new ReadError('signed-out')
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true })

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
            text: `${context.about ? `About me: ${context.about}\n` : ''}Time now: ${time}.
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
  if (err instanceof ReadError) {
    switch (err.message) {
      case 'signed-out': return 'Sign in to have AI name your food.'
      case 'not-allowed': return 'AI isn’t turned on for this account yet. Ask the app owner to add your email.'
      case 'busy': return 'Too many reads at once. Try again in a minute.'
      case 'offline': return 'Offline. The photo is kept; reading needs a connection.'
      case 'no-key': case 'bad-key': return 'AI isn’t set up on the server yet.'
      case 'not-deployed': return 'Face scan isn’t switched on on the server yet.'
      case 'refused': return 'AI couldn’t read this one. Try another photo.'
      case 'pdf': return 'Couldn’t open that PDF. If it has a password, open it and save a copy without one, then upload that.'
      default: return 'AI could not read this photo right now.'
    }
  }
  if (err instanceof Anthropic.AuthenticationError) return 'The saved AI key was not accepted.'
  if (err instanceof Anthropic.RateLimitError) return 'Too many reads at once. Try again in a minute.'
  if (err instanceof Anthropic.APIConnectionError) return 'Offline. The photo is kept; reading needs a connection.'
  if (err instanceof Anthropic.APIError) return 'AI could not read this photo right now.'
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

/** Reads a selfie for skincare tips (signed in only). The photo is not stored anywhere. */
export async function readSkin(photo: Blob, context: string): Promise<import('./skincare').SkinReading> {
  if (!supabase) throw new ReadError('signed-out')
  const image = await blobToBase64(photo)
  const media_type = photo.type === 'image/png' ? 'image/png' : 'image/jpeg'
  const { data: out, error } = await supabase.functions.invoke('read-skin', { body: { image, media_type, context } })
  if (error) {
    let code = 'claude'
    const res = (error as { context?: Response }).context
    if (res && typeof res.json === 'function') code = (await res.json().catch(() => ({})))?.error ?? code
    else if (error.name === 'FunctionsFetchError') code = 'offline'
    if (res && res.status === 404) code = 'not-deployed'
    throw new ReadError(code)
  }
  return out as import('./skincare').SkinReading
}

/** Asks AI to review the money summary (signed in only). */
export async function analyzeMoney(summary: string): Promise<import('./money').MoneyAnalysis> {
  if (!supabase) throw new ReadError('signed-out')
  const { data: out, error } = await supabase.functions.invoke('analyze-money', { body: { summary } })
  if (error) {
    let code = 'claude'
    const res = (error as { context?: Response }).context
    if (res && typeof res.json === 'function') code = (await res.json().catch(() => ({})))?.error ?? code
    else if (error.name === 'FunctionsFetchError') code = 'offline'
    if (res && res.status === 404) code = 'not-deployed'
    throw new ReadError(code)
  }
  return out as import('./money').MoneyAnalysis
}

/** Sends a statement PDF to be read and broken down (signed in only). The PDF isn't stored. */
export async function readStatement(pdf: Blob, card: string): Promise<import('./money').StatementReading> {
  if (!supabase) throw new ReadError('signed-out')
  const data = await blobToBase64(pdf)
  const { data: out, error } = await supabase.functions.invoke('read-statement', { body: { pdf: data, card } })
  if (error) {
    let code = 'claude'
    const res = (error as { context?: Response }).context
    if (res && typeof res.json === 'function') code = (await res.json().catch(() => ({})))?.error ?? code
    else if (error.name === 'FunctionsFetchError') code = 'offline'
    if (res && res.status === 404) code = 'not-deployed'
    throw new ReadError(code)
  }
  return out as import('./money').StatementReading
}

/** Today's highlights across every area (signed in only). */
export async function dailyHighlights(summary: string, only?: string): Promise<import('./highlights').Highlights> {
  if (!supabase) throw new ReadError('signed-out')
  const { data: out, error } = await supabase.functions.invoke('daily-highlights', { body: only ? { summary, only } : { summary } })
  if (error) {
    let code = 'claude'
    const res = (error as { context?: Response }).context
    if (res && typeof res.json === 'function') code = (await res.json().catch(() => ({})))?.error ?? code
    else if (error.name === 'FunctionsFetchError') code = 'offline'
    if (res && res.status === 404) code = 'not-deployed'
    throw new ReadError(code)
  }
  return out as import('./highlights').Highlights
}

/** Reads a receipt photo and breaks down the spending (signed in only). */
export async function readReceipt(photo: Blob): Promise<import('./money').ReceiptReading> {
  if (!supabase) throw new ReadError('signed-out')
  const image = await blobToBase64(photo)
  const media_type = photo.type === 'image/png' ? 'image/png' : 'image/jpeg'
  const { data: out, error } = await supabase.functions.invoke('read-receipt', { body: { image, media_type } })
  if (error) {
    let code = 'claude'
    const res = (error as { context?: Response }).context
    if (res && typeof res.json === 'function') code = (await res.json().catch(() => ({})))?.error ?? code
    else if (error.name === 'FunctionsFetchError') code = 'offline'
    if (res && res.status === 404) code = 'not-deployed'
    throw new ReadError(code)
  }
  return out as import('./money').ReceiptReading
}

export type ChatMsg = { role: 'user' | 'assistant'; content: string }

/** Asks the in-app assistant a question about your own data (signed in only). */
export async function chatAsk(context: string, messages: ChatMsg[]): Promise<string> {
  if (!supabase) throw new ReadError('signed-out')
  const { data: out, error } = await supabase.functions.invoke('chat', { body: { context: context.slice(0, 20000), messages: messages.slice(-10) } })
  if (error) {
    let code = 'claude'
    const res = (error as { context?: Response }).context
    if (res && typeof res.json === 'function') code = (await res.json().catch(() => ({})))?.error ?? code
    else if (error.name === 'FunctionsFetchError') code = 'offline'
    if (res && res.status === 404) code = 'not-deployed'
    throw new ReadError(code)
  }
  return (out as { reply: string }).reply
}

/** A short message for a failed chat reply. */
export function chatErrorMessage(err: unknown): string {
  if (err instanceof ReadError) {
    switch (err.message) {
      case 'signed-out': return 'Sign in (Settings) to chat.'
      case 'not-allowed': return 'AI isn’t turned on for this account yet.'
      case 'busy': return 'Lots of questions at once. Try again in a minute.'
      case 'offline': return 'You’re offline. Try again when you’re connected.'
      case 'no-key': case 'bad-key': return 'AI isn’t set up on the server yet.'
      case 'not-deployed': return 'Chat isn’t switched on on the server yet.'
      default: return 'Couldn’t get an answer right now. Try again.'
    }
  }
  return 'Couldn’t get an answer right now. Try again.'
}
