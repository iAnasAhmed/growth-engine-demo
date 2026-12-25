import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';

import { ShopperJourney } from './ShopperJourney';
import { COPY, type Lang, type StoryScenarioId, type ViewMode } from './i18n';

const VALID_SCENARIOS: readonly StoryScenarioId[] = [
  'confirmed', 'silent', 'blocked_shopify', 'refused_rto', 'damaged',
];

const VALID_LANGS: readonly Lang[] = ['en', 'ar', 'sq'];
const LANG_LABELS: Record<Lang, string> = { en: 'EN', ar: 'عربي', sq: 'SQ' };

function readInitialUrlState(): { lang: Lang; mode: ViewMode; scenario: StoryScenarioId } {
  if (typeof window === 'undefined') return { lang: 'en', mode: 'story', scenario: 'confirmed' };
  const params = new URLSearchParams(window.location.search);
  const rawLang = params.get('lang');
  const lang: Lang = rawLang && (VALID_LANGS as readonly string[]).includes(rawLang) ? (rawLang as Lang) : 'en';
  const mode: ViewMode = params.get('mode') === 'engineer' ? 'engineer' : 'story';
  const rawScenario = params.get('scenario');
  const scenario: StoryScenarioId =
    rawScenario && (VALID_SCENARIOS as readonly string[]).includes(rawScenario)
      ? (rawScenario as StoryScenarioId)
      : 'confirmed';
  return { lang, mode, scenario };
}

type NodeState = 'idle' | 'working' | 'done' | 'offline';
type Node = { state: NodeState; detail: string; at?: string };
type Post = { text: string; at: string; state: string; network: string; url: string | null };

const sources = [
  { key: 'bluesky', label: 'Bluesky' },
  { key: 'linkedin', label: 'LinkedIn' },
  { key: 'instagram', label: 'Instagram' },
  { key: 'newsletter', label: 'Newsletter' },
];
const stages = [
  { key: 'post', title: 'Post', tool: 'Postiz' },
  { key: 'visit', title: 'Visit', tool: 'OpenPanel' },
  { key: 'lead', title: 'Lead', tool: 'OpenPanel' },
  { key: 'email', title: 'Follow-up', tool: 'useSend' },
] as const;
type StageKey = (typeof stages)[number]['key'];

const newJourney = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
const time = (iso: string) => new Date(iso).toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const idle = (detail: string): Node => ({ state: 'idle', detail });
const initial = (): Record<StageKey, Node> => ({
  post: { state: 'working', detail: 'Loading the latest post…' },
  visit: idle('Waiting for a click'),
  lead: idle('Waiting for a sign-up'),
  email: idle('Waiting for a lead'),
});

// Poll fn() until it returns a value, or give up after `ms`.
async function waitFor<T>(fn: () => Promise<T | null>, alive: () => boolean, ms = 30000, every = 1500): Promise<T | null> {
  const end = Date.now() + ms;
  while (alive() && Date.now() < end) {
    try { const v = await fn(); if (v) return v; } catch { /* retry */ }
    await new Promise(r => setTimeout(r, every));
  }
  return null;
}

function ProviderDemo() {
  const [journey, setJourney] = useState(newJourney);
  const [nodes, setNodes] = useState(initial);
  const [post, setPost] = useState<Post | null>(null);
  const [source, setSource] = useState('bluesky');
  const [visited, setVisited] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [stats, setStats] = useState<{ visits: number; leads: number } | null>(null);
  const run = useRef(0);

  const set = (k: StageKey, n: Node) => setNodes(prev => ({ ...prev, [k]: n }));
  const loadStats = useCallback(() => {
    fetch('/api/counts').then(r => (r.ok ? r.json() : null)).then(setStats).catch(() => setStats(null));
  }, []);

  useEffect(() => {
    fetch('/api/post').then(async r => {
      if (!r.ok) throw new Error();
      const j = await r.json();
      setPost(j.post);
      set('post', j.post
        ? { state: 'done', detail: `${j.post.state === 'PUBLISHED' ? 'Published' : 'Scheduled'} on ${j.post.network}`, at: j.post.at }
        : { state: 'idle', detail: 'No posts yet. Schedule one in Postiz.' });
    }).catch(() => set('post', { state: 'offline', detail: 'Postiz is not running' }));
    loadStats();
  }, [loadStats]);

  async function visit() {
    const me = ++run.current;
    const alive = () => run.current === me;
    setError('');
    set('visit', { state: 'working', detail: 'Sending the visit…' });
    const r = await fetch('/api/visit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ journey, source }) }).catch(() => null);
    if (!r?.ok) return set('visit', { state: 'offline', detail: 'OpenPanel is not running' });
    setVisited(true);
    set('visit', { state: 'working', detail: 'Waiting for OpenPanel to store it…' });
    const at = await waitFor(() => fetch(`/api/confirm?event=engine_visit&journey=${journey}`).then(r => r.json()).then(j => j.at as string | null), alive);
    if (!alive()) return;
    set('visit', at ? { state: 'done', detail: `Stored with utm_source=${source}`, at } : { state: 'offline', detail: 'Sent, but not confirmed yet' });
    loadStats();
  }

  async function lead(e: FormEvent) {
    e.preventDefault();
    const me = run.current;
    const alive = () => run.current === me;
    setBusy(true); setError('');
    try {
      const r = await fetch('/api/lead', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ journey, source, name, email }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? 'Something went wrong.');
      set('lead', j.tracked ? { state: 'working', detail: 'Waiting for OpenPanel to store it…' } : { state: 'offline', detail: 'OpenPanel is not running' });
      set('email', j.email ? { state: 'working', detail: `Accepted: “${j.email.subject}”` } : { state: 'offline', detail: 'useSend is not running' });

      const jobs: Promise<void>[] = [];
      if (j.tracked) jobs.push(waitFor(() => fetch(`/api/confirm?event=engine_lead&journey=${journey}`).then(r => r.json()).then(x => x.at as string | null), alive).then(at => {
        if (alive()) set('lead', at ? { state: 'done', detail: 'Lead stored (no personal data)', at } : { state: 'offline', detail: 'Sent, but not confirmed yet' });
      }));
      if (j.email) jobs.push(waitFor(() => fetch(`/api/email?id=${encodeURIComponent(j.email.id)}`).then(r => r.json()).then(x => {
        const done = (x.events as { status: string; at: string }[] | undefined)?.find(ev => ev.status === 'DELIVERED' || ['BOUNCED', 'REJECTED', 'FAILED'].includes(ev.status));
        return done ?? null;
      }), alive, 60000).then(ev => {
        if (!alive()) return;
        set('email', ev ? { state: ev.status === 'DELIVERED' ? 'done' : 'offline', detail: ev.status === 'DELIVERED' ? 'Delivered' : ev.status.toLowerCase(), at: ev.at } : { state: 'offline', detail: 'Accepted, delivery not confirmed yet' });
      }));
      await Promise.all(jobs);
      loadStats();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    run.current++;
    setJourney(newJourney());
    setNodes(prev => ({ ...initial(), post: prev.post }));
    setVisited(false); setName(''); setEmail(''); setError('');
  }

  const doneCount = stages.filter(s => nodes[s.key].state === 'done').length;

  return (
    <>
      <div>
        <section className="intro">
          <p className="eyebrow">Provider demo</p>
          <h1>One journey.<br /><em>Three tools I host myself.</em></h1>
          <p className="lead">Follow a customer from a social post to a follow-up email. Each step runs on a real self-hosted tool, and the engine lights up only when that tool confirms it.</p>
        </section>

        <section className="engine card" aria-label="Engine status">
          <ol className="nodes">
            {stages.map((s, i) => {
              const n = nodes[s.key];
              return (
                <li key={s.key} className={`node ${n.state}`}>
                  <span className="dot" aria-hidden="true">{i + 1}</span>
                  <div>
                    <b>{s.title}</b><small className="tool">{s.tool}</small>
                    <p>{n.detail}{n.at && <time> · {time(n.at)}</time>}</p>
                  </div>
                </li>
              );
            })}
          </ol>
          <p className="progress" aria-live="polite">{doneCount} of 4 steps confirmed</p>
        </section>

        <div className="grid">
          <section className="card">
            <h2>1 · The post</h2>
            {post ? (
              <blockquote className="post">
                <p>{post.text}</p>
                <footer>{post.network} · {new Date(post.at).toLocaleString('en', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}{post.url && <> · <a href={post.url} target="_blank" rel="noopener noreferrer">View post ↗</a></>}</footer>
              </blockquote>
            ) : (
              <p className="muted">{nodes.post.state === 'offline' ? 'Postiz is not running, so there is no post to show. You can still continue.' : nodes.post.detail}</p>
            )}
            <fieldset>
              <legend>Where the visitor comes from</legend>
              <div className="chips">
                {sources.map(s => (
                  <label key={s.key} className={`chip ${source === s.key ? 'on' : ''}`}>
                    <input type="radio" name="source" checked={source === s.key} disabled={visited} onChange={() => setSource(s.key)} />{s.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <button className="primary" onClick={visit} disabled={visited}>{visited ? 'Visited ✓' : 'Click the link in the post'}</button>
          </section>

          <section className="card">
            <h2>2 · The landing page</h2>
            {!visited ? (
              <p className="muted">Click the link in the post first.</p>
            ) : (
              <form className="form landing" onSubmit={lead} noValidate>
                <p className="offer">10% off your first bag.<span>Join the list and we’ll email you a code.</span></p>
                <label>Name<input value={name} onChange={e => setName(e.target.value)} placeholder="Sara" autoComplete="given-name" maxLength={60} /></label>
                <label>Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" maxLength={120} /></label>
                {error && <p className="error" role="alert">{error}</p>}
                <button className="primary" disabled={busy || nodes.lead.state !== 'idle'}>{busy ? 'Sending…' : 'Send me the code'}</button>
                <p className="fine">Local demo: the email is caught by a test mail server and never reaches a real inbox.</p>
              </form>
            )}
          </section>
        </div>

        <div className="footer-row">
          <p className="stats">
            {stats ? <>Last 24 hours in OpenPanel: <b>{stats.visits}</b> visits · <b>{stats.leads}</b> leads</> : 'OpenPanel numbers unavailable.'}
          </p>
          <button className="ghost" onClick={reset}>Start a new journey</button>
        </div>
      </div>
    </>
  );
}

export function App() {
  const initial = readInitialUrlState();
  const [showProviders, setShowProviders] = useState(false);
  const [lang, setLang] = useState<Lang>(initial.lang);
  const [mode, setMode] = useState<ViewMode>(initial.mode);
  const [scenario, setScenario] = useState<StoryScenarioId>(initial.scenario);
  const simulationOnly = import.meta.env.MODE === 'synthetic';
  const t = COPY[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams();
    if (lang !== 'en') params.set('lang', lang);
    if (mode !== 'story') params.set('mode', mode);
    if (mode === 'story' && scenario !== 'confirmed') params.set('scenario', scenario);
    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}`;
    window.history.replaceState(null, '', nextUrl);
  }, [lang, mode, scenario]);

  return (
    <>
      <header className="top">
        <a
          className="brand"
          href="#"
          onClick={e => {
            e.preventDefault();
            setShowProviders(false);
            setMode('story');
          }}
        >
          <span className="brand-mark" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <circle cx="3.5" cy="12" r="2" fill="currentColor" />
              <circle cx="12.5" cy="4" r="2" fill="currentColor" />
              <path d="M5 10.6C7 8.5 8.8 7.5 11 5.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <path d="M9.4 4H12.5V7.1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="brand-stack">
            <span className="brand-title">{t.brandName}</span>
            <span className="brand-by">{t.brandBy}</span>
          </span>
        </a>

        {!showProviders && (
          <nav className="mode-switch" aria-label="View mode">
            <button
              type="button"
              className={`mode-btn ${mode === 'story' ? 'active' : ''}`}
              onClick={() => setMode('story')}
              aria-pressed={mode === 'story'}
            >
              {t.modeStory}
            </button>
            <button
              type="button"
              className={`mode-btn ${mode === 'engineer' ? 'active' : ''}`}
              onClick={() => setMode('engineer')}
              aria-pressed={mode === 'engineer'}
            >
              {t.modeEngineer}
            </button>
          </nav>
        )}

        <div className="top-actions">
          <div className="lang-switch" role="group" aria-label="Display language">
            {VALID_LANGS.map(code => (
              <button
                key={code}
                type="button"
                className={`lang-btn ${lang === code ? 'active' : ''}`}
                onClick={() => setLang(code)}
                aria-pressed={lang === code}
              >
                {LANG_LABELS[code]}
              </button>
            ))}
          </div>
          {!simulationOnly && (
            <button
              type="button"
              className="ghost switch-demo"
              onClick={() => setShowProviders(current => !current)}
            >
              {showProviders ? t.backToEngine : t.openProviderDemo}
            </button>
          )}
        </div>
      </header>

      <main className="wrap">
        {!simulationOnly && showProviders ? (
          <ProviderDemo />
        ) : (
          <ShopperJourney
            lang={lang}
            mode={mode}
            scenario={scenario}
            onScenarioChange={setScenario}
            onModeChange={setMode}
          />
        )}
      </main>

      <footer className="foot">
        <p>
          {t.footerNote}{' '}
          <a href="https://ianasahmed.com" target="_blank" rel="noopener noreferrer" dir="ltr">
            {t.portfolioLink}
          </a>
        </p>
      </footer>
    </>
  );
}
