export interface ProtectedLinkItem {
  id: string;
  label: string;
  type: 'file' | 'url';
  href: string;
}

export type ContactResult =
  { ok: true } | { ok: false; error: string; fields?: Record<string, string> };

export type UnlockResult = { ok: true; links: ProtectedLinkItem[] } | { ok: false; error: string };

async function readJson(res: Response): Promise<Record<string, unknown>> {
  try {
    const data: unknown = await res.json();
    return typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** Client for the PHP handlers that ship next to each site. */
export function createApi(apiBase: string) {
  const url = (file: string) => new URL(file, new URL(apiBase, document.baseURI)).toString();

  return {
    async formToken(blockId: string): Promise<string | null> {
      try {
        const res = await fetch(`${url('token.php')}?block=${encodeURIComponent(blockId)}`, {
          credentials: 'same-origin',
        });
        const data = await readJson(res);
        return res.ok && typeof data.token === 'string' ? data.token : null;
      } catch {
        return null;
      }
    },

    async submitContact(payload: Record<string, unknown>): Promise<ContactResult> {
      try {
        const res = await fetch(url('contact.php'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify(payload),
        });
        const data = await readJson(res);
        if (res.ok && data.ok === true) return { ok: true };
        return {
          ok: false,
          error: typeof data.error === 'string' ? data.error : 'server_error',
          fields: (data.fields as Record<string, string> | undefined) ?? undefined,
        };
      } catch {
        return { ok: false, error: 'network' };
      }
    },

    async unlock(blockId: string, password: string): Promise<UnlockResult> {
      try {
        const res = await fetch(url('unlock.php'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ block: blockId, password }),
        });
        const data = await readJson(res);
        if (res.ok && data.ok === true && Array.isArray(data.links)) {
          return { ok: true, links: data.links as ProtectedLinkItem[] };
        }
        return { ok: false, error: typeof data.error === 'string' ? data.error : 'server_error' };
      } catch {
        return { ok: false, error: 'network' };
      }
    },

    /** Restores an unlocked state from the access cookie, if still valid. */
    async existingAccess(blockId: string): Promise<ProtectedLinkItem[] | null> {
      try {
        const res = await fetch(`${url('unlock.php')}?block=${encodeURIComponent(blockId)}`, {
          credentials: 'same-origin',
        });
        if (!res.ok) return null;
        const data = await readJson(res);
        return data.ok === true && Array.isArray(data.links)
          ? (data.links as ProtectedLinkItem[])
          : null;
      } catch {
        return null;
      }
    },
  };
}

export type Api = ReturnType<typeof createApi>;
