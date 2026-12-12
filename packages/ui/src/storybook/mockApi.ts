/** The password accepted by the mocked unlock endpoint in Storybook and tests. */
export const MOCK_PASSWORD = 'demo';

const links = [
  { id: 'l1', label: 'Community rules and regulations', type: 'file', href: '#rules.pdf' },
  { id: 'l2', label: 'HOA meeting calendar', type: 'url', href: 'https://example.com/calendar' },
];

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/**
 * Replaces window.fetch for requests to the PHP handlers (`*.php`) with in-memory answers, so the
 * contact form and the password section can be exercised without a server.
 * Returns a function that restores the original fetch.
 */
export function installMockApi(): () => void {
  const original = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const file = /\/(token|contact|unlock)\.php/.exec(url)?.[1];
    if (!file) return original(input, init);
    const method = (init?.method ?? 'GET').toUpperCase();
    const body =
      typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : {};

    await new Promise((r) => setTimeout(r, 250));
    if (file === 'token') return json(200, { ok: true, token: 'story-token', minSeconds: 0 });
    if (file === 'contact') {
      return body.email && body.message
        ? json(200, { ok: true })
        : json(422, { ok: false, error: 'validation_failed', fields: { message: 'required' } });
    }
    if (method === 'GET') return json(401, { ok: false, error: 'locked' });
    return body.password === MOCK_PASSWORD
      ? json(200, { ok: true, links })
      : json(401, { ok: false, error: 'invalid_password' });
  };
  return () => {
    window.fetch = original;
  };
}
