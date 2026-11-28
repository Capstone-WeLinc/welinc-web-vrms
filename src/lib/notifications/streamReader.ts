import { createParser, type EventSourceMessage } from 'eventsource-parser';

// Spec 0031, Stream lifecycle: the browser reads the stream with `fetch` and a ReadableStream
// parsed by eventsource-parser, because the token lives in memory and a plain EventSource can't
// send headers. The one exception to "every backend call goes through the axios instance":
// axios can't hand back a streaming body in the browser.

/** How a stream ended: the server closed it (planned, AC-13), or it failed. */
export type StreamEnd =
  | { kind: 'ended' }
  | { kind: 'status'; status: number }
  | { kind: 'error' }
  | { kind: 'aborted' };

export async function readStream(
  url: string,
  token: string,
  onMessage: (message: EventSourceMessage) => void,
  signal: AbortSignal,
  onOpen?: () => void,
): Promise<StreamEnd> {
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' },
      cache: 'no-store',
      signal,
    });
  } catch {
    return signal.aborted ? { kind: 'aborted' } : { kind: 'error' };
  }
  if (!response.ok || !response.body) {
    return { kind: 'status', status: response.status };
  }
  onOpen?.();
  const parser = createParser({ onEvent: onMessage });
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return { kind: 'ended' };
      parser.feed(value);
    }
  } catch {
    return signal.aborted ? { kind: 'aborted' } : { kind: 'error' };
  } finally {
    reader.releaseLock();
  }
}
