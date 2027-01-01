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
const htmlEntities: Record<string, string> = {
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
};
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, character => htmlEntities[character] || character);

async function notifyAdmin(feedback: { id: string; kind: string; title: string; details: string; email: string | null; created_at: string }) {
  const apiKey = Deno.env.get('RESEND_API_KEY');
  if (!apiKey) {
    console.error('Feedback email notification skipped: RESEND_API_KEY is not configured');
    return false;
  }
  const inboxUrl = 'https://enpoll.github.io/wara/';
  const from = Deno.env.get('WARA_FEEDBACK_FROM') || 'Wara <onboarding@resend.dev>';
  const safeTitle = escapeHtml(feedback.title);
  const safeDetails = escapeHtml(feedback.details);
  const text = [
    `Nuevo ${feedback.kind.toLowerCase()} en Wara`,
    '',
    feedback.title,
    '',
    feedback.details,
    '',
    feedback.email ? `Correo para responder: ${feedback.email}` : 'El remitente no dejó correo para responder.',
    `Fecha: ${new Date(feedback.created_at).toLocaleString('es')}`,
    '',
    `Revisar y organizar en la bandeja privada: ${inboxUrl}`,
  ].join('\n');
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from,
      to: ['jtpoll205@gmail.com'],
      ...(feedback.email ? { reply_to: feedback.email } : {}),
      subject: `[Wara] ${feedback.kind}: ${feedback.title}`,
      text,
      html: `<div style="background:#f4f5f3;padding:28px;font-family:Arial,sans-serif;color:#242628"><div style="max-width:600px;margin:auto;background:white;border:1px solid #dedfdb;border-radius:16px;padding:24px"><p style="font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#66706d">Nuevo mensaje · ${escapeHtml(feedback.kind)}</p><h1 style="font-size:23px;margin:12px 0">${safeTitle}</h1><p style="white-space:pre-wrap;line-height:1.6">${safeDetails}</p><p style="font-size:13px;color:#68706e">${feedback.email ? `Responder a: ${escapeHtml(feedback.email)}` : 'El remitente no dejó correo para responder.'}<br>${escapeHtml(new Date(feedback.created_at).toLocaleString('es'))}</p><a href="${inboxUrl}" style="display:inline-block;background:#25292a;color:white;text-decoration:none;padding:11px 16px;border-radius:9px">Abrir bandeja de Wara</a></div></div>`,
    }),
  });
  if (!response.ok) {
    console.error('Feedback email notification failed', { status: response.status, body: await response.text() });
    return false;
  }
  return true;
}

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
  const { data: saved, error } = await db.from('feedback')
    .insert({ kind, title, details, email: email || null, version: 'Wara' })
    .select('id,kind,title,details,email,created_at').single();
  if (error || !saved) {
    console.error('Feedback insert failed', error);
    return reply(503, { error: 'Submission service unavailable', code: 'insert' }, origin);
  }
  const emailSent = await notifyAdmin(saved);
  return reply(201, { ok: true, emailSent }, origin);
}),
};
