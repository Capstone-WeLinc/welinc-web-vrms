import { useEffect, useState } from 'react';
import {
  getIssueHints,
  HINT_MIN_CHARS,
  HINT_TEXT_MAX,
  type HintsRequest,
  type IssueHintsResult,
} from '../../../lib/api/aiApi';
import { useCan, useModuleOn } from '../../../lib/permissions/usePermissions';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';

const HINT_DELAY_MS = 700;

/**
 * Spec 0042, AC-15 and AC-16: the hints for a typed issue, null until there are some. A failed call
 * is null too, so it never blocks a save. A form with several issues passes `scope`, so one issue's
 * answer never shows under another.
 */
export function useIssueHints(request: HintsRequest, scope = ''): IssueHintsResult | null {
  const aiOn = useModuleOn('ai');
  const usesAi = useCan('ai.use');
  const text = request.text.trim().slice(0, HINT_TEXT_MAX);
  const enabled = aiOn && usesAi && text.length >= HINT_MIN_CHARS;
  const asked = enabled
    ? JSON.stringify({
        scope,
        body: { ...request, text, draftIssues: request.draftIssues?.map((d) => d.slice(0, HINT_TEXT_MAX)) },
      })
    : '';
  const settled = useDebouncedValue(asked, HINT_DELAY_MS);
  const [answer, setAnswer] = useState<{ scope: string; hints: IssueHintsResult } | null>(null);

  useEffect(() => {
    if (!settled) return;
    const { scope: askedScope, body } = JSON.parse(settled) as { scope: string; body: HintsRequest };
    const abort = new AbortController();
    getIssueHints(body, abort.signal)
      .then((hints) => setAnswer({ scope: askedScope, hints }))
      .catch(() => {
        if (!abort.signal.aborted) setAnswer(null);
      });
    return () => abort.abort();
  }, [settled]);

  return enabled && answer?.scope === scope ? answer.hints : null;
}
