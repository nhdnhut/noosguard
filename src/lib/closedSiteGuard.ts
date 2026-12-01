/* "Closing the site signs you out." When a page of this address opens, it asks
   the other open tabs of the same address whether they are still there
   (BroadcastChannel). Open tabs — visible or in the background — answer at
   once. If nobody answers, the site had been closed: the session is ended on
   the server before anything is shown. That also covers tabs a browser
   restores after a restart or crash, which would otherwise come back with the
   old cookie.

   A reload is told apart by a note the page leaves as it unloads (pagehide):
   a page that comes back within a few seconds is the same visit.

   Each address (dash, admin, NoosID) has its own channel and storage. Where
   BroadcastChannel or storage is missing, the browser-session cookie and the
   server's 30-minute idle timeout still apply. */

const ANSWER_MS = 350;
/** A page that opens this soon after one closed is a reload or an in-site navigation. */
const RELOAD_MS = 5_000;
/** The page never waits longer than this for the server to end a stale session. */
const END_MS = 3_000;

const started = new Map<string, Promise<void>>();

/** Resolves once the check for this address has finished (immediately if it never started). */
export function whenGuarded(name: string): Promise<void> {
  return started.get(name) ?? Promise.resolve();
}

function otherTabsAnswer(channel: BroadcastChannel): Promise<boolean> {
  return new Promise((resolve) => {
    const nonce = Math.random().toString(36).slice(2);
    const done = (v: boolean) => {
      channel.removeEventListener('message', onMessage);
      resolve(v);
    };
    const onMessage = (e: MessageEvent) => {
      if (e.data?.type === 'here' && e.data.nonce === nonce) done(true);
    };
    channel.addEventListener('message', onMessage);
    channel.postMessage({ type: 'anyone', nonce });
    window.setTimeout(() => done(false), ANSWER_MS);
  });
}

/**
 * Call once when the app starts, before asking who is signed in. Resolves
 * after a session left over from a closed site has been ended on the server.
 */
export function guardClosedSite(name: string, endSession: () => Promise<unknown>): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  const existing = started.get(name);
  if (existing) return existing;
  const run = check(name, endSession);
  started.set(name, run);
  return run;
}

async function check(name: string, endSession: () => Promise<unknown>): Promise<void> {
  const closedKey = `ng_closed_${name}`;
  let closedAt = 0;
  try {
    closedAt = Number(window.localStorage.getItem(closedKey) ?? 0);
  } catch {
    closedAt = 0;
  }
  const justReloaded = closedAt > 0 && Date.now() - closedAt < RELOAD_MS;

  let channel: BroadcastChannel | null = null;
  try {
    channel = new BroadcastChannel(`ng_site_${name}`);
  } catch {
    channel = null;
  }
  if (channel) {
    const alive = justReloaded || (await otherTabsAnswer(channel));
    if (!alive) {
      // Bounded: a slow answer must not leave the page on its loading screen.
      await Promise.race([endSession().catch(() => undefined), new Promise((r) => window.setTimeout(r, END_MS))]);
    }
    // From now on this tab answers for the visit.
    channel.addEventListener('message', (e: MessageEvent) => {
      if (e.data?.type === 'anyone') channel!.postMessage({ type: 'here', nonce: e.data.nonce });
    });
  }
  window.addEventListener('pagehide', () => {
    try {
      window.localStorage.setItem(closedKey, String(Date.now()));
    } catch {
      /* ignore */
    }
  });
}
