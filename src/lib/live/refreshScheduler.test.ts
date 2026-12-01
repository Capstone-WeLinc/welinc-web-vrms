import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRefreshScheduler, DETAIL_WINDOW_MS, LIST_INTERVAL_MS } from './refreshScheduler';

// covers: spec 0037 AC-6, AC-7

describe('createRefreshScheduler', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const make = (mode: 'detail' | 'list', hidden = { value: false }) => {
    const run = vi.fn(() => Promise.resolve());
    const scheduler = createRefreshScheduler({ run, mode, isHidden: () => hidden.value });
    return { run, scheduler, hidden };
  };

  it('detail: merges signals inside the window into one refetch', async () => {
    const { run, scheduler } = make('detail');
    scheduler.signal();
    vi.advanceTimersByTime(100);
    scheduler.signal();
    expect(run).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(DETAIL_WINDOW_MS);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('list: the first signal refetches at once, later ones at most every 1.5 s with one trailing refetch', async () => {
    const { run, scheduler } = make('list');
    scheduler.signal();
    expect(run).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(200);
    scheduler.signal();
    scheduler.signal();
    expect(run).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(LIST_INTERVAL_MS);
    expect(run).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(LIST_INTERVAL_MS * 2);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('a hidden tab only marks the page stale, and refetches once when visible again', async () => {
    const { run, scheduler, hidden } = make('list');
    hidden.value = true;
    scheduler.signal();
    scheduler.signal();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(run).not.toHaveBeenCalled();
    hidden.value = false;
    scheduler.becameVisible();
    expect(run).toHaveBeenCalledTimes(1);
    scheduler.becameVisible();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('a signal during a running refetch triggers one more afterwards', async () => {
    let finish: () => void = () => undefined;
    const run = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const scheduler = createRefreshScheduler({ run, mode: 'detail', isHidden: () => false });
    scheduler.signal();
    await vi.advanceTimersByTimeAsync(DETAIL_WINDOW_MS);
    scheduler.signal();
    await vi.advanceTimersByTimeAsync(DETAIL_WINDOW_MS);
    expect(run).toHaveBeenCalledTimes(1);
    finish();
    await vi.advanceTimersByTimeAsync(DETAIL_WINDOW_MS + 10);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('stop cancels a waiting refetch', async () => {
    const { run, scheduler } = make('detail');
    scheduler.signal();
    scheduler.stop();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(run).not.toHaveBeenCalled();
  });
});
