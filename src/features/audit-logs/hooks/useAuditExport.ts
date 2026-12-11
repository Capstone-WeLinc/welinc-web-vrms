import { useState } from 'react';
import { showToast } from '../../../context/toast';
import { fetchAuditFile, type AuditQuery } from '../../../lib/api/auditApi';
import { downloadFile, exportMessage } from '../../reports/hooks/useReportExport';

/** Spec 0045, AC-15: the CSV (or, QA, the PDF) the Export menu asked for, one export at a time. */
export function useAuditExport() {
  const [busy, setBusy] = useState(false);

  const run = async (params: AuditQuery) => {
    setBusy(true);
    try {
      downloadFile(await fetchAuditFile(params));
      showToast(params.format === 'pdf' ? 'Audit log PDF downloaded' : 'Audit log CSV downloaded', 'success');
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
