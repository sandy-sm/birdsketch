// Birdsketch "smart check" Worker: picks the best species among the top candidates.
// Runs a small open model on Cloudflare Workers AI, so no external API key is needed.

const MODEL = '@cf/meta/llama-3.1-8b-instruct';
const MAX_CANDIDATES = 6;
const MAX_FIELD = 400;

const clip = (v, n = MAX_FIELD) => String(v ?? '').slice(0, n);

function cors(env, req) {
  const allowed = (env.ALLOWED_ORIGIN || '*');
  const origin = req.headers.get('Origin') || '';
  return {
    'Access-Control-Allow-Origin': allowed === '*' ? '*' : (origin === allowed ? origin : allowed),
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type',
    'Vary': 'Origin',
  };
}

const json = (obj, status, headers) =>
  new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', ...headers } });

export default {
  async fetch(req, env) {
    const h = cors(env, req);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    if (req.method !== 'POST') return json({ error: 'POST only' }, 405, h);

    // Rate limit per client IP (binding defined in wrangler.toml)
    if (env.RATE_LIMITER) {
      const ip = req.headers.get('CF-Connecting-IP') || 'anon';
      const { success } = await env.RATE_LIMITER.limit({ key: ip });
      if (!success) return json({ error: 'rate_limited' }, 429, h);
    }

    let body;
    try {
      const text = await req.text();
      if (text.length > 6000) return json({ error: 'too large' }, 413, h);
      body = JSON.parse(text);
    } catch { return json({ error: 'bad json' }, 400, h); }

    const cands = (Array.isArray(body.candidates) ? body.candidates : []).slice(0, MAX_CANDIDATES)
      .map(c => ({ name: clip(c.name, 80), sci: clip(c.sci, 80), note: clip(c.note), marks: clip(c.marks) }))
      .filter(c => c.name);
    if (!cands.length) return json({ error: 'no candidates' }, 400, h);

    const prompt = `You are an expert ornithologist helping a bird-identification app.
User's description, in their own words: ${clip(body.query, 600) || '(none, traits only)'}
Traits the app parsed: ${clip(body.traits, 600) || 'none'}
Candidates retrieved from the app's field guide, best first:
${cands.map((x, n) => `${n + 1}. ${x.name} (${x.sci}): ${x.note} Field marks: ${x.marks}.`).join('\n')}

Pick the candidate that best fits the description. If none fits well, set pick to "none" and name the species you think it is in suggestion.
Reply with JSON only, no other text:
{"pick":"exact candidate name or none","suggestion":"species name or empty","confidence":0-100,"reason":"one or two short sentences"}`;

    try {
      const out = await env.AI.run(MODEL, { messages: [{ role: 'user', content: prompt }], max_tokens: 200, temperature: 0.1 });
      const text = typeof out.response === 'string' ? out.response : JSON.stringify(out.response ?? {});
      const s = text.indexOf('{'), e = text.lastIndexOf('}');
      const v = JSON.parse(text.slice(s, e + 1));
      return json({
        pick: clip(v.pick, 80), suggestion: clip(v.suggestion, 80),
        confidence: Math.max(0, Math.min(100, Math.round(+v.confidence || 0))), reason: clip(v.reason),
      }, 200, h);
    } catch (err) {
      return json({ error: 'model_failed' }, 502, h);
    }
  },
};
