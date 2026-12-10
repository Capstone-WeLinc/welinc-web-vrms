// A stand in for React's useState, useRef and useEffect, so a data hook can run without a DOM.
// Use: vi.mock('react', () => import('<path>/test/hookHarness'))

type Effect = { deps?: unknown[]; cleanup?: void | (() => void) };

let slots: unknown[] = [];
let cursor = 0;
let pending: (() => void)[] = [];
let rerender: () => void = () => undefined;

export function useState<T>(initial: T | (() => T)) {
  const own = slots;
  const at = cursor++;
  if (!(at in own)) own[at] = typeof initial === 'function' ? (initial as () => T)() : initial;
  const set = (next: T | ((prev: T) => T)) => {
    const value = typeof next === 'function' ? (next as (prev: T) => T)(own[at] as T) : next;
    if (Object.is(value, own[at])) return;
    own[at] = value;
    rerender();
  };
  return [own[at] as T, set] as const;
}

export function useRef<T>(initial: T) {
  const at = cursor++;
  if (!(at in slots)) slots[at] = { current: initial };
  return slots[at] as { current: T };
}

export function useEffect(run: () => void | (() => void), deps?: unknown[]) {
  const at = cursor++;
  const last = slots[at] as Effect | undefined;
  if (last?.deps && deps && deps.every((dep, i) => Object.is(dep, last.deps![i]))) return;
  const next: Effect = { deps };
  slots[at] = next;
  pending.push(() => {
    last?.cleanup?.();
    next.cleanup = run();
  });
}

/** Runs a hook as a component would: again after every state change, effects after each pass. */
export function renderHook<P, R>(hook: (props: P) => R, initial: P) {
  slots = [];
  let props = initial;
  let result!: R;
  let rendering = false;
  let dirty = false;
  rerender = () => {
    dirty = true;
    if (rendering) return;
    rendering = true;
    while (dirty) {
      dirty = false;
      cursor = 0;
      pending = [];
      result = hook(props);
      pending.forEach((effect) => effect());
    }
    rendering = false;
  };
  rerender();
  return {
    get current() {
      return result;
    },
    update(next: P) {
      props = next;
      rerender();
    },
  };
}

/** Lets resolved promises run their handlers. */
export const flush = () => new Promise<void>((done) => setTimeout(done));

export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
