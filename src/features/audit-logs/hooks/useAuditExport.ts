import { useState } from 'react';
import { showToast } from '../../../context/toast';
import { fetchAuditFile, type AuditQuery } from '../../../lib/api/auditApi';
import { downloadFile, exportMessage } from '../../reports/hooks/useReportExport';

/** Spec 0045, AC-15: the CSV of what the filters match, one export at a time. */
export function useAuditExport() {
  const [busy, setBusy] = useState(false);

  const run = async (params: AuditQuery) => {
    setBusy(true);
    try {
      downloadFile(await fetchAuditFile(params));
      showToast('Audit log exported', 'success');
    } catch (err) {
      showToast(await exportMessage(err), 'error', {
        action: { label: 'Retry', onClick: () => void run(params) },
      });
    } finally {
      setBusy(false);
    }
  };

  return { busy, run };
}
