import { useState } from 'react';
import { showToast } from '@/context/toast';
import { getApiErrorMessage } from '@/lib/api/errors';
import { fetchReportFile, type ExportFormat } from '@/lib/api/reportsApi';

export const FORMAT_LABELS: Record<ExportFormat, string> = { csv: 'CSV', xlsx: 'Excel', pdf: 'PDF' };

/** An error body asked for as a blob arrives as one: read the server's reason out of it. */
export async function exportMessage(err: unknown): Promise<string> {
  const data = (err as { response?: { data?: unknown } }).response?.data;
  if (data instanceof Blob) {
    try {
      const body = JSON.parse(await data.text()) as { message?: unknown };
      if (typeof body.message === 'string') return body.message;
    } catch {
      // Not JSON: the general message below
    }
  }
  return getApiErrorMessage(err, 'The export failed.');
}

export function downloadFile({ blob, fileName }: { blob: Blob; fileName: string }) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

/** AC-24: one export at a time, a failure toast with Retry, no toast on success. */
export function useReportExport(onSettled: () => void) {
  const [busy, setBusy] = useState<string | null>(null);

  const run = async (id: string, key: string, format: ExportFormat, query?: string) => {
    setBusy(id);
    try {
      downloadFile(await fetchReportFile(key, format, query));
    } catch (err) {
      showToast(await exportMessage(err), 'error', {
        action: { label: 'Retry', onClick: () => void run(id, key, format, query) },
      });
    } finally {
      setBusy(null);
      onSettled();
    }
  };

  return { busy, run };
}
