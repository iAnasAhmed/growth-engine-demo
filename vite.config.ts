import { defineConfig, loadEnv, type Connect } from 'vite';
import react from '@vitejs/plugin-react';
import {
  confirmEvent, counts, emailStatus, feedbackResults, latestPost, sendFollowUp, submitFeedback, track, validateFeedback,
  type Env,
} from './server/services';
import { createIpRateLimiter } from './server/rateLimit';
import { isTestEmail } from './src/engine/adapters';

// Serves /api/* from the dev and preview servers. Every key stays here.
function engineApi(mode: string) {
  const e = loadEnv(mode, process.cwd(), ['POSTIZ_', 'OPENPANEL_', 'USESEND_', 'FORMBRICKS_']);
  const env: Env = {
    postiz: { url: e.POSTIZ_API_URL || 'http://localhost:3000', key: e.POSTIZ_API_KEY },
    openpanel: {
      url: e.OPENPANEL_API_URL || 'http://127.0.0.1:3333', project: e.OPENPANEL_PROJECT_ID,
      writeId: e.OPENPANEL_WRITE_CLIENT_ID, writeSecret: e.OPENPANEL_WRITE_CLIENT_SECRET,
      readId: e.OPENPANEL_READ_CLIENT_ID, readSecret: e.OPENPANEL_READ_CLIENT_SECRET,
    },
    usesend: { url: e.USESEND_API_URL || 'http://localhost:3200', key: e.USESEND_API_KEY, from: e.USESEND_FROM },
    formbricks: {
      url: e.FORMBRICKS_URL || 'http://localhost:3100',
      apiKey: e.FORMBRICKS_API_KEY,
      environmentId: e.FORMBRICKS_ENVIRONMENT_ID,
      surveyId: e.FORMBRICKS_SURVEY_ID,
    },
  };
  const sources = ['bluesky', 'linkedin', 'instagram', 'newsletter'];
  const leadLimit = createIpRateLimiter(8000); // per-IP rate limit on emails
  const feedbackLimit = createIpRateLimiter(5000); // per-IP rate limit on feedback

  const handler: Connect.NextHandleFunction = (req, res, next) => {
    const url = new URL(req.url ?? '/', 'http://x');
    if (!url.pathname.startsWith('/api/')) return next();
    const send = (status: number, body: unknown) => {
      res.statusCode = status;
      res.setHeader('content-type', 'application/json');
      res.setHeader('cache-control', 'no-store');
      res.end(JSON.stringify(body));
    };
    const offline = () => send(503, { error: 'offline' });
    const readBody = (fn: (b: Record<string, unknown>) => void) => {
      let raw = '';
      let tooLarge = false;
      req.on('data', c => {
        if (tooLarge) return;
        raw += c;
        if (raw.length > 4000) {
          tooLarge = true;
          send(413, { error: 'Request body too large.' });
          req.destroy();
        }
      });
      req.on('end', () => {
        if (tooLarge) return;
        try {
          const parsed: unknown = JSON.parse(raw);
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            return send(400, { error: 'Invalid request.' });
          }
          fn(parsed as Record<string, unknown>);
        } catch {
          send(400, { error: 'Invalid request.' });
        }
      });
    };
    const journeyOk = (j: unknown): j is string => typeof j === 'string' && /^[a-z0-9]{12}$/.test(j);
    const ua = String(req.headers['user-agent'] ?? '').slice(0, 300);

    if (url.pathname === '/api/post') return void latestPost(env).then(r => send(200, r), offline);
    if (url.pathname === '/api/counts') return void counts(env).then(r => send(200, r), offline);

    if (url.pathname === '/api/visit' && req.method === 'POST') {
      return readBody(b => {
        const source = String(b.source);
        if (!journeyOk(b.journey) || !sources.includes(source)) return send(400, { error: 'Invalid visit.' });
        track(env, 'engine_visit', { journey: b.journey, utm_source: source, utm_medium: 'social', utm_campaign: 'kiln_launch' }, ua)
          .then(() => send(200, { ok: true }), offline);
      });
    }

    if (url.pathname === '/api/lead' && req.method === 'POST') {
      return readBody(b => {
        const name = String(b.name ?? '').slice(0, 60).trim();
        const email = String(b.email ?? '').trim();
        const source = String(b.source);
        if (!journeyOk(b.journey) || !sources.includes(source)) return send(400, { error: 'Invalid request.' });
        if (!name) return send(400, { error: 'Please enter your name.' });
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) return send(400, { error: 'Please enter a valid email.' });
        if (!isTestEmail(email)) return send(400, { error: 'Demo only: please use a test address (@example.test, @example.com, or @test.local).' });
        const ip = req.socket.remoteAddress ?? '';
        if (!leadLimit.check(ip).allowed) return send(429, { error: 'Please wait a few seconds.' });
        // Track the lead (no personal data in analytics), then send the follow-up. Each step reports on its own.
        Promise.allSettled([
          track(env, 'engine_lead', { journey: b.journey, utm_source: source }, ua),
          sendFollowUp(env, name, email, source),
        ]).then(([t, m]) =>
          send(200, {
            tracked: t.status === 'fulfilled',
            email: m.status === 'fulfilled' ? m.value : null,
          }),
        );
      });
    }

    if (url.pathname === '/api/confirm') {
      const name = url.searchParams.get('event') ?? '';
      const journey = url.searchParams.get('journey');
      if (!['engine_visit', 'engine_lead'].includes(name) || !journeyOk(journey)) return send(400, { error: 'Invalid request.' });
      return void confirmEvent(env, name, journey).then(at => send(200, { at }), offline);
    }

    if (url.pathname === '/api/email') {
      const id = url.searchParams.get('id') ?? '';
      if (!/^[\w-]{6,64}$/.test(id)) return send(400, { error: 'Invalid request.' });
      return void emailStatus(env, id).then(events => send(200, { events }), offline);
    }

    if (url.pathname === '/api/feedback' && req.method === 'POST') {
      return readBody(b => {
        const answer = validateFeedback(b);
        if (typeof answer === 'string') return send(400, { error: answer });
        const ip = req.socket.remoteAddress ?? '';
        if (!feedbackLimit.check(ip).allowed) return send(429, { error: 'Please wait a few seconds.' });
        submitFeedback(env, answer).then(r => send(200, r), offline);
      });
    }

    if (url.pathname === '/api/feedback/results' && req.method === 'GET') {
      return void feedbackResults(env).then(r => send(200, r), offline);
    }
    send(404, { error: 'Not found.' });
  };
  return {
    name: 'growth-engine-api',
    configureServer: (server: { middlewares: Connect.Server }) => { server.middlewares.use(handler); },
    configurePreviewServer: (server: { middlewares: Connect.Server }) => { server.middlewares.use(handler); },
  };
}

export default defineConfig(({ command, mode }) => {
  const providersEnabled = command === 'serve' && mode !== 'synthetic';

  return {
    envDir: providersEnabled ? undefined : false,
    plugins: [react(), ...(providersEnabled ? [engineApi(mode)] : [])],
    server: { host: '127.0.0.1', port: 5183, strictPort: true },
    preview: { host: '127.0.0.1', port: 5183, strictPort: true },
  };
});
