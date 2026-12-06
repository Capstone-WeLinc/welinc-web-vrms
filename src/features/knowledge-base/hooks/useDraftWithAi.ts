import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../../../context/toast';
import { draftGuide, getExistingDraft } from '../../../lib/api/aiApi';
import { getApiErrorMessage } from '../../../lib/api/errors';
import { refreshNavCounts } from '../../../lib/navCounts';

/** Draft with AI (spec 0042, AC-20): one AI call, then the draft, or the one already made, opens in the editor. */
export function useDraftWithAi() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [drafting, setDrafting] = useState(false);
  const draft = async (issueIds: string[]) => {
    setDrafting(true);
    try {
      const made = await draftGuide(issueIds);
      refreshNavCounts();
      navigate(`/knowledge-base/${made.entryId}/edit`);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'AI is unavailable right now. Try again in a moment.'), 'error');
      const existing = getExistingDraft(err);
      if (existing) navigate(`/knowledge-base/${existing}/edit`);
      else setDrafting(false);
    }
  };
  return { drafting, draft };
}
