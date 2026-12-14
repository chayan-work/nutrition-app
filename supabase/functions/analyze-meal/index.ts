// Photo -> *candidate* foods. Output is an estimate that the user must confirm/edit before anything is logged.
import { corsHeaders, json } from '../_shared/cors.ts';

const PROMPT = `Identify the foods visible in this meal photo, focusing on Indian home-style dishes.
Return ONLY JSON: {"items":[{"name":string,"estimatedGrams":number,"confidence":"low"|"medium"|"high"}]}.
Use common names (e.g. "roti", "dal", "rice cooked", "paneer bhurji"). Estimate the edible weight in grams of each item as served.
Portion estimates from a photo are rough; use "low" confidence when unsure. Do not include drinks you cannot see. Max 10 items.`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const key = Deno.env.get('ANTHROPIC_API_KEY');
  if (!key) return json({ error: 'AI is not configured on the server.' }, 503);

  let imageBase64: string;
  try { ({ imageBase64 } = await req.json()); } catch { return json({ error: 'Invalid JSON' }, 400); }
  if (typeof imageBase64 !== 'string' || imageBase64.length < 100 || imageBase64.length > 6_000_000) {
    return json({ error: 'Image missing or too large' }, 400);
  }

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: Deno.env.get('ANTHROPIC_MODEL') ?? 'claude-sonnet-5-5',
      max_tokens: 600,
      messages: [{
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: imageBase64 } },
          { type: 'text', text: PROMPT },
        ],
      }],
    }),
  });
  if (!res.ok) { console.error('anthropic error', res.status, await res.text()); return json({ error: 'Photo analysis unavailable.' }, 502); }
  const data = await res.json();
  const text: string = (data.content ?? []).filter((b: { type: string }) => b.type === 'text').map((b: { text: string }) => b.text).join('');
  const match = text.match(/\{[\s\S]*\}/);
  try {
    const parsed = JSON.parse(match ? match[0] : '{}');
    const items = (Array.isArray(parsed.items) ? parsed.items : [])
      .filter((i: { name?: unknown; estimatedGrams?: unknown }) => typeof i.name === 'string' && Number(i.estimatedGrams) > 0)
      .slice(0, 10)
      .map((i: { name: string; estimatedGrams: number; confidence?: string }) => ({
        name: i.name.slice(0, 60),
        estimatedGrams: Math.min(1500, Math.round(Number(i.estimatedGrams))),
        confidence: ['low', 'medium', 'high'].includes(i.confidence ?? '') ? i.confidence : 'low',
      }));
    return json({ items });
  } catch {
    return json({ items: [] });
  }
});
