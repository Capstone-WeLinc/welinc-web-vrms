export interface Settled<T> {
  requestId: string;
  data: T | null;
  error: string;
}

export function applySettled<T>(
  previous: Settled<T> | null,
  activeRequestId: string,
  incoming: Settled<T>,
): Settled<T> | null {
  if (!activeRequestId || incoming.requestId !== activeRequestId) return previous;
  return incoming;
}

export function readRequestState<T>(settled: Settled<T> | null, requestId: string) {
  if (!requestId) {
    return { data: null, loading: false, error: '' };
  }
  const current = settled?.requestId === requestId ? settled : null;
  return {
    data: current?.data ?? null,
    loading: current === null,
    error: current?.error ?? '',
  };
}
