import { withSupabase } from 'npm:@supabase/server@1';

const allowedOrigins = new Set((Deno.env.get('WARA_ALLOWED_ORIGINS') || 'https://enpoll.github.io')
  .split(',').map(value => value.trim()).filter(Boolean));
const headersFor = (origin: string | null) => ({
  'Access-Control-Allow-Origin': origin && allowedOrigins.has(origin) ? origin : 'null',
  'Access-Control-Allow-Headers': 'content-type, apikey',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Vary': 'Origin',
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
});
const reply = (status: number, body: unknown, origin: string | null) =>
  new Response(JSON.stringify(body), { status, headers: headersFor(origin) });

export default {
fetch: withSupabase({ auth: 'none', cors: 'disabled' }, async (request, ctx) => {
  const origin = request.headers.get('origin');
  if (request.method === 'OPTIONS') {
    if (!origin || !allowedOrigins.has(origin)) return reply(403, { error: 'Origin not allowed' }, origin);
    return new Response(null, { status: 204, headers: headersFor(origin) });
  }
  if (request.method !== 'POST') return reply(405, { error: 'Method not allowed' }, origin);
  if (!origin || !allowedOrigins.has(origin)) return reply(403, { error: 'Origin not allowed' }, origin);
  const length = Number(request.headers.get('content-length') || 0);
  if (length > 12000) return reply(413, { error: 'Payload too large' }, origin);

  let input: Record<string, unknown>;
  try {
    const body = await request.text();
    if (body.length > 12000) return reply(413, { error: 'Payload too large' }, origin);
    input = JSON.parse(body);
  } catch { return reply(400, { error: 'Invalid JSON' }, origin); }
  if (typeof input.website === 'string' && input.website.trim()) return reply(202, { ok: true }, origin);
  const kinds = new Set(['Error', 'Sugerencia', 'Comentario']);
  const kind = typeof input.kind === 'string' ? input.kind : '';
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  const details = typeof input.details === 'string' ? input.details.trim() : '';
  const email = typeof input.email === 'string' ? input.email.trim() : '';
  if (!kinds.has(kind) || title.length < 1 || title.length > 100 || details.length < 1 || details.length > 3000 || email.length > 254) {
    return reply(400, { error: 'Invalid feedback fields' }, origin);
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(400, { error: 'Invalid email' }, origin);

  const forwardedFor = request.headers.get('cf-connecting-ip')?.trim()
    || request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim();
  const salt = Deno.env.get('FEEDBACK_RATE_SALT') || '';
  if (!forwardedFor || salt.length < 24) {
    console.error('Feedback configuration missing', { hasIp: Boolean(forwardedFor), hasSalt: salt.length >= 24 });
    return reply(503, { error: 'Submission service unavailable', code: 'configuration' }, origin);
  }
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${forwardedFor}`));
  const ipHash = [...new Uint8Array(hash)].map(byte => byte.toString(16).padStart(2, '0')).join('');
  const db = ctx.supabaseAdmin;
  const { data: allowed, error: rateError } = await db.rpc('feedback_allow_submission', { p_ip_hash: ipHash });
  if (rateError) {
    console.error('Feedback rate limit failed', rateError);
    return reply(503, { error: 'Submission service unavailable', code: 'rate_limit' }, origin);
  }
  if (!allowed) return reply(429, { error: 'Too many submissions' }, origin);
  const { error } = await db.from('feedback').insert({ kind, title, details, email: email || null, version: 'Wara' });
  if (error) {
    console.error('Feedback insert failed', error);
    return reply(503, { error: 'Submission service unavailable', code: 'insert' }, origin);
  }
  return reply(201, { ok: true }, origin);
}),
};
