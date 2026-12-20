// Server-side clients for the self-hosted tools. Keys never reach the browser.
export type Env = {
  postiz: { url: string; key: string };
  openpanel: { url: string; project: string; writeId: string; writeSecret: string; readId: string; readSecret: string };
  usesend: { url: string; key: string; from: string };
  formbricks?: { url: string; apiKey: string; environmentId: string; surveyId: string };
};

const json = async (res: Response, label: string) => {
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`${label} ${res.status}`);
  return body;
};

// ---- Postiz: the post that starts the journey ----
export async function latestPost(env: Env) {
  if (!env.postiz.key) throw new Error('not configured');
  const start = new Date(Date.now() - 30 * 864e5).toISOString();
  const end = new Date(Date.now() + 7 * 864e5).toISOString();
  const url = new URL('/public/v1/posts', env.postiz.url);
  url.search = new URLSearchParams({ startDate: start, endDate: end }).toString();
  const r = (await json(await fetch(url, { headers: { authorization: env.postiz.key }, signal: AbortSignal.timeout(8000) }), 'Postiz')) as {
    posts: { id: string; content: string; publishDate: string; state: string; releaseURL?: string | null; integration?: { name?: string; providerIdentifier?: string } }[];
  };
  const posts = (r.posts ?? []).sort((a, b) => b.publishDate.localeCompare(a.publishDate));
  const p = posts.find(x => x.state === 'PUBLISHED') ?? posts[0];
  return {
    total: posts.length,
    post: p
      ? {
          text: p.content.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim(),
          at: p.publishDate,
          state: p.state,
          network: p.integration?.providerIdentifier ?? 'social',
          url: p.releaseURL?.startsWith('https://') ? p.releaseURL : null,
        }
      : null,
  };
}

// ---- OpenPanel: the visit and the lead ----
export async function track(env: Env, name: string, properties: Record<string, string>, ua: string) {
  const o = env.openpanel;
  if (!o.writeId || !o.writeSecret) throw new Error('not configured');
  const res = await fetch(new URL('/track', o.url), {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'openpanel-client-id': o.writeId,
      'openpanel-client-secret': o.writeSecret,
      'user-agent': ua,
    },
    body: JSON.stringify({ type: 'track', payload: { name, properties } }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`OpenPanel ${res.status}`);
}

type ExportEvent = { name: string; createdAt: string; properties?: Record<string, unknown> };

async function exportEvents(env: Env, params: Record<string, string>) {
  const o = env.openpanel;
  const url = new URL('/export/events', o.url);
  url.search = new URLSearchParams({ projectId: o.project, ...params }).toString();
  return json(
    await fetch(url, { headers: { 'openpanel-client-id': o.readId, 'openpanel-client-secret': o.readSecret }, signal: AbortSignal.timeout(8000) }),
    'OpenPanel',
  ) as Promise<{ meta: { totalCount: number }; data: ExportEvent[] }>;
}

// Has this journey's event been stored? Proves the event really landed, not just that we sent it.
export async function confirmEvent(env: Env, name: string, journey: string) {
  const start = new Date(Date.now() - 3600_000).toISOString();
  const r = await exportEvents(env, { event: name, start, limit: '50', includes: 'properties' });
  const hit = r.data.find(e => e.properties?.journey === journey);
  return hit ? hit.createdAt : null;
}

export async function counts(env: Env) {
  const start = new Date(Date.now() - 24 * 3600_000).toISOString();
  const [visits, leads] = await Promise.all(
    ['engine_visit', 'engine_lead'].map(event => exportEvents(env, { event, start, limit: '1' }).then(r => r.meta.totalCount)),
  );
  return { visits, leads };
}

// ---- useSend: the follow-up ----
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export async function sendFollowUp(env: Env, name: string, email: string, source: string) {
  const u = env.usesend;
  if (!u.key || !u.from) throw new Error('not configured');
  const first = esc(name.trim().split(/\s+/)[0] || 'there');
  const subject = `${first}, here's 10% off your first bag`;
  const html = `<!doctype html><html><body style="margin:0;background:#f5f1e8;font-family:Georgia,serif;color:#1f1c18">
<div style="max-width:520px;margin:0 auto;padding:32px 24px">
  <p style="font:700 26px Georgia,serif;margin:0 0 24px">Kiln<span style="color:#b5651d">.</span></p>
  <h1 style="font:400 30px/1.15 Georgia,serif;margin:0 0 16px">Welcome, ${first}.</h1>
  <p style="font:16px/1.6 system-ui,sans-serif;color:#4a443c">You found us through ${esc(source)}. Here's 10% off your first bag: use <b>KILN10</b> at checkout.</p>
  <p style="font:12px system-ui,sans-serif;color:#9a9286;margin-top:32px">Demo email sent by a self-hosted useSend. The code is not real.</p>
</div></body></html>`;
  const res = await fetch(new URL('/api/v1/emails', u.url), {
    method: 'POST',
    headers: { authorization: `Bearer ${u.key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ to: email, from: u.from, subject, html, text: `Welcome, ${first}. Use KILN10 for 10% off. (Demo email.)` }),
    signal: AbortSignal.timeout(20000),
  });
  const r = (await json(res, 'useSend')) as { emailId: string };
  return { id: r.emailId, subject };
}

export async function emailStatus(env: Env, id: string) {
  const u = env.usesend;
  const r = (await json(
    await fetch(new URL(`/api/v1/emails/${encodeURIComponent(id)}`, u.url), { headers: { authorization: `Bearer ${u.key}` }, signal: AbortSignal.timeout(8000) }),
    'useSend',
  )) as { emailEvents?: { status: string; createdAt: string }[] };
  return (r.emailEvents ?? []).map(e => ({ status: e.status, at: e.createdAt })).sort((a, b) => a.at.localeCompare(b.at));
}

// ---- Formbricks (optional): post-delivery feedback ----
export const FEEDBACK_REASONS = ['Taste', 'Freshness', 'Delivery speed', 'Price', 'Packaging'] as const;
export type FeedbackAnswer = { nps: number; reason: string; comment: string };

export function validateFeedback(input: unknown): FeedbackAnswer | string {
  const b = (input ?? {}) as Record<string, unknown>;
  const nps = Number(b.nps);
  if (!Number.isInteger(nps) || nps < 0 || nps > 10) return 'Please pick a score from 0 to 10.';
  const reason = String(b.reason ?? '');
  if (!(FEEDBACK_REASONS as readonly string[]).includes(reason)) return 'Please pick what mattered most.';
  const comment = String(b.comment ?? '').replace(/\s+/g, ' ').trim().slice(0, 280);
  return { nps, reason, comment };
}

function formbricksConfig(env: Env) {
  const f = env.formbricks;
  if (!f?.apiKey || !f.environmentId || !f.surveyId) throw new Error('Formbricks not configured');
  return f;
}

export async function submitFeedback(env: Env, answer: FeedbackAnswer) {
  const f = formbricksConfig(env);
  const res = await fetch(new URL(`/api/v1/client/${encodeURIComponent(f.environmentId)}/responses`, f.url), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      surveyId: f.surveyId,
      finished: true,
      data: { nps: answer.nps, reason: answer.reason, comment: answer.comment },
    }),
    signal: AbortSignal.timeout(20000),
  });
  const r = (await json(res, 'Formbricks')) as { data: { id: string } };
  return { id: r.data.id };
}

type FeedbackRow = { id: string; createdAt: string; data: { nps?: number; reason?: string; comment?: string } };

export async function feedbackResults(env: Env) {
  const f = formbricksConfig(env);
  const rows: FeedbackRow[] = [];
  for (let skip = 0; skip < 5000; skip += 250) {
    const url = new URL('/api/v1/management/responses', f.url);
    url.search = new URLSearchParams({ surveyId: f.surveyId, limit: '250', skip: String(skip) }).toString();
    const r = (await json(
      await fetch(url, { headers: { 'x-api-key': f.apiKey }, signal: AbortSignal.timeout(20000) }),
      'Formbricks',
    )) as { data: FeedbackRow[] };
    rows.push(...r.data);
    if (r.data.length < 250) break;
  }
  const scored = rows.filter(r => typeof r.data.nps === 'number');
  const promoters = scored.filter(r => r.data.nps! >= 9).length;
  const detractors = scored.filter(r => r.data.nps! <= 6).length;
  const passives = scored.length - promoters - detractors;
  const n = scored.length;
  return {
    total: rows.length,
    nps: n ? Math.round(((promoters - detractors) / n) * 100) : null,
    split: { promoters, passives, detractors },
    reasons: FEEDBACK_REASONS.map(label => ({ label, value: rows.filter(r => r.data.reason === label).length })),
    comments: rows
      .filter(r => r.data.comment)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 5)
      .map(r => ({ id: r.id, nps: r.data.nps ?? null, reason: r.data.reason ?? '', text: r.data.comment!, at: r.createdAt })),
  };
}
