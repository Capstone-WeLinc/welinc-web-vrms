import { describe, expect, it } from 'vitest';
import { joinTabs, LOCK_NAME, type RelayHost, type RelayMessage } from './tabRelay';

// covers: spec 0031 AC-12 (one stream per browser, takeover), AC-15 and AC-17 (whether any tab is
// visible)

type Listener = (event: MessageEvent) => void;

/** One browser: a lock queue and a channel bus shared by every fake tab. */
function fakeBrowser() {
  const queue: { run: () => Promise<unknown>; signal?: AbortSignal; release?: () => void }[] = [];
  let held = false;
  const lockNames: string[] = [];
  const next = () => {
    if (held) return;
    const waiting = queue.shift();
    if (!waiting) return;
    if (waiting.signal?.aborted) return next();
    held = true;
    void Promise.resolve(waiting.run()).finally(() => {
      held = false;
      next();
    });
  };
  const locks = {
    request: ((name: string, options: { signal?: AbortSignal }, run: () => Promise<unknown>) => {
      lockNames.push(name);
      return new Promise((resolve, reject) => {
        options.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        queue.push({ run: () => Promise.resolve(run()).then(resolve, reject), signal: options.signal });
        next();
      });
    }) as unknown as LockManager['request'],
  };
  const channels = new Set<{ onmessage: Listener | null }>();
  const openChannel = () => {
    const channel = {
      onmessage: null as Listener | null,
      postMessage(data: unknown) {
        for (const other of channels) {
          if (other !== channel) other.onmessage?.({ data } as MessageEvent);
        }
      },
      close() {
        channels.delete(channel);
      },
    };
    channels.add(channel);
    return channel;
  };

  function tab(visible = true) {
    const state = { visible, onVis: null as (() => void) | null, onHide: null as (() => void) | null };
    const host: RelayHost = {
      locks,
      openChannel,
      isVisible: () => state.visible,
      onVisibilityChange: (fn) => {
        state.onVis = fn;
        return () => (state.onVis = null);
      },
      onPageHide: (fn) => {
        state.onHide = fn;
        return () => (state.onHide = null);
      },
    };
    const heard: RelayMessage[] = [];
    let leads = 0;
    let finish: (() => void) | null = null;
    const relay = joinTabs(
      {
        lead: (signal) => {
          leads += 1;
          return new Promise<void>((resolve) => {
            finish = resolve;
            signal.addEventListener('abort', () => resolve());
          });
        },
        receive: (message) => heard.push(message),
      },
      host,
    );
    return {
      relay,
      heard,
      get leads() {
        return leads;
      },
      setVisible(next: boolean) {
        state.visible = next;
        state.onVis?.();
      },
      endLead() {
        finish?.();
      },
    };
  }
  return { tab, lockNames };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('joinTabs', () => {
  it('lets one tab lead and hands the lock to a waiting tab when it closes', async () => {
    const browser = fakeBrowser();
    const first = browser.tab();
    const second = browser.tab();
    await flush();
    expect(browser.lockNames).toEqual([LOCK_NAME, LOCK_NAME]);
    expect(first.leads).toBe(1);
    expect(second.leads).toBe(0);
    expect(first.relay.leading).toBe(true);

    first.relay.close();
    await flush();
    expect(second.leads).toBe(1);
    expect(second.relay.leading).toBe(true);
  });

  it('relays messages to the other tabs only', async () => {
    const browser = fakeBrowser();
    const first = browser.tab();
    const second = browser.tab();
    await flush();
    first.relay.post({ t: 'counts', user: 'u1', counts: { unread: 2, unreadGroups: 1 } });
    expect(second.heard).toContainEqual({ t: 'counts', user: 'u1', counts: { unread: 2, unreadGroups: 1 } });
    expect(first.heard).not.toContainEqual(expect.objectContaining({ t: 'counts' }));
  });

  it('knows whether any tab is visible, and forgets a closed one', async () => {
    const browser = fakeBrowser();
    const leader = browser.tab(false);
    const other = browser.tab(true);
    await flush();
    expect(leader.relay.anyVisible()).toBe(true);

    other.setVisible(false);
    expect(leader.relay.anyVisible()).toBe(false);

    other.setVisible(true);
    expect(leader.relay.anyVisible()).toBe(true);
    other.relay.close();
    expect(leader.relay.anyVisible()).toBe(false);
  });

  it('asks every tab for its visibility when a new tab takes the lead', async () => {
    const browser = fakeBrowser();
    const first = browser.tab(false);
    const second = browser.tab(false);
    const third = browser.tab(true);
    await flush();
    first.relay.close();
    await flush();
    // The new stream tab rebuilt its map from the roll call
    expect(second.relay.leading).toBe(true);
    expect(second.relay.anyVisible()).toBe(true);
    expect(third.heard).toContainEqual({ t: 'roll' });
  });

  it('leads at once in every tab where Web Locks is missing', async () => {
    let leads = 0;
    const host: RelayHost = {
      locks: undefined,
      openChannel: undefined,
      isVisible: () => true,
      onVisibilityChange: () => () => undefined,
      onPageHide: () => () => undefined,
    };
    const lead = () => {
      leads += 1;
      return Promise.resolve();
    };
    const a = joinTabs({ lead, receive: () => undefined }, host);
    const b = joinTabs({ lead, receive: () => undefined }, host);
    await flush();
    expect(leads).toBe(2);
    expect(a.shared).toBe(false);
    expect(b.shared).toBe(false);
  });

  it('gives the lock up when the lead ends, so a waiting tab can take it', async () => {
    const browser = fakeBrowser();
    const first = browser.tab();
    const second = browser.tab();
    await flush();
    first.endLead();
    await flush();
    expect(first.relay.leading).toBe(false);
    expect(second.leads).toBe(1);
  });
});
