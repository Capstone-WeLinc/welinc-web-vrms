import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { History } from 'lucide-react';
import { EmptyState } from '../../../components/shared/EmptyState';
import { ErrorState } from '../../../components/shared/ErrorState';
import { showToast } from '../../../context/toast';
import { dismissDelivery, retryDelivery, type DeliveryDetail, type DeliveryFilters } from '../../../lib/api/deliveriesApi';
import { getApiErrorMessage } from '../../../lib/api/errors';
import type { useDeliveries } from '../hooks/useDeliveries';
import { useDelivery } from '../hooks/useDelivery';
import { usePanelKeys } from '../hooks/usePanelKeys';
import {
  DELIVERY_KIND_LABEL,
  DELIVERY_KINDS,
  DELIVERY_STATUS_LABEL,
  DELIVERY_STATUSES,
  DELIVERY_TARGET_LABEL,
  DELIVERY_TARGETS,
} from '../lib/deliveries';
import { TableSkeleton } from './AuditStates';
import { DeliveriesTable } from './DeliveriesTable';
import { DeliveryPanel } from './DeliveryPanel';

const ANY = 'any';

function Filter<T extends string>({
  label,
  any,
  value,
  options,
  names,
  onChange,
}: {
  label: string;
  any: string;
  value: T | undefined;
  options: T[];
  names: Record<T, string>;
  onChange: (value: T | undefined) => void;
}) {
  // QA: a long list gets a search box
  if (options.length > 8) {
    return (
      <Combobox
        aria-label={label}
        className="w-auto min-w-48 max-md:h-11"
        options={[{ value: ANY, label: any }, ...options.map((option) => ({ value: option, label: names[option] }))]}
        value={value ?? ANY}
        onValueChange={(next) => onChange(next === ANY ? undefined : (next as T))}
        searchPlaceholder={`Search ${label.toLowerCase()}s`}
        emptyText="No match"
      />
    );
  }
  return (
    <Select value={value ?? ANY} onValueChange={(next) => onChange(next === ANY ? undefined : (next as T))}>
      <SelectTrigger aria-label={label} className="w-auto max-md:h-11">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ANY}>{any}</SelectItem>
        {options.map((option) => (
          <SelectItem key={option} value={option}>
            {names[option]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function DeliveryToolbar({ filters, onChange }: { filters: DeliveryFilters; onChange: (next: DeliveryFilters) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Filter label="Result" any="Any result" value={filters.status} options={DELIVERY_STATUSES} names={DELIVERY_STATUS_LABEL}
        onChange={(status) => onChange({ ...filters, status })} />
      <Filter label="System" any="All systems" value={filters.target} options={DELIVERY_TARGETS} names={DELIVERY_TARGET_LABEL}
        onChange={(target) => onChange({ ...filters, target })} />
      <Filter label="Message" any="All messages" value={filters.kind} options={DELIVERY_KINDS} names={DELIVERY_KIND_LABEL}
        onChange={(kind) => onChange({ ...filters, kind })} />
      {(filters.status || filters.target || filters.kind) && (
        <Button variant="link" size="sm" className="max-md:h-11" onClick={() => onChange({})}>
          Clear all
        </Button>
      )}
    </div>
  );
}

interface DeliveriesTabProps {
  data: ReturnType<typeof useDeliveries>;
  filters: DeliveryFilters;
  openId: string | null;
  canRespond: boolean;
  phone: boolean;
  onFilter: (next: DeliveryFilters) => void;
  onOpen: (id: string | null) => void;
}

export function DeliveriesTab({ data, filters, openId, canRespond, phone, onFilter, onOpen }: DeliveriesTabProps) {
  const listed = data.rows.find((row) => row.id === openId);
  const { state: open, replace } = useDelivery(openId, listed ? `${listed.status}:${listed.attempts}` : '');
  const index = data.rows.findIndex((row) => row.id === openId);
  const previous = index > 0 ? data.rows[index - 1].id : undefined;
  const next = index >= 0 ? data.rows[index + 1]?.id : undefined;
  const nav = {
    onPrevious: previous ? () => onOpen(previous) : undefined,
    onNext: next ? () => onOpen(next) : undefined,
    onClose: () => onOpen(null),
  };
  const headingRef = usePanelKeys({ openId, ...nav });

  const [busy, setBusy] = useState(false);
  /** Retry and Dismiss: the answer fills the panel and the list reads again, a refusal included. */
  const act = async (id: string, call: () => Promise<DeliveryDetail>, done: string) => {
    setBusy(true);
    try {
      const answer = await call();
      if (id === openId) replace(answer);
      showToast(done, 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'That didn’t go through. Try again.'), 'error');
    } finally {
      setBusy(false);
      data.refresh();
    }
  };
  const retry = (id: string) => void act(id, () => retryDelivery(id), 'Sending again');
  const dismiss = (id: string, reason: string) => void act(id, () => dismissDelivery(id, reason), 'Message dismissed');

  const filtered = !!(filters.status || filters.target || filters.kind);
  let body;
  if (data.status === 'loading') body = <TableSkeleton />;
  else if (data.status === 'error') {
    body = <ErrorState kind="page" title="Deliveries didn’t load" message="Check your connection, then try again." onRetry={data.reload} reassure={false} />;
  } else if (!data.rows.length) {
    body = (
      <EmptyState
        icon={History}
        title={filtered ? 'No messages match these filters' : 'No messages yet'}
        description={filtered ? 'Remove a filter to see more.' : undefined}
      />
    );
  } else {
    body = (
      <DeliveriesTable rows={data.rows} openId={openId} phone={phone} onOpen={onOpen} onRetry={canRespond && !busy ? retry : undefined} />
    );
  }

  return (
    <>
      {/* QA: one line so people know what this tab is */}
      <p className="text-small text-muted-foreground">
        Messages VRMS sends to VMMMS and BMS, plus notification emails and phone alerts, and whether each one arrived. Failed ones can be sent again.
      </p>
      <DeliveryToolbar filters={filters} onChange={onFilter} />
      <div className="flex min-h-0 flex-1 gap-3.5">
        <section aria-label="Messages" className="flex min-h-0 min-w-0 flex-1 flex-col rounded-xl border bg-card md:overflow-hidden">
          {body}
          {data.rows.length >= 100 && (
            <p className="px-4 py-3 text-center text-small text-muted-foreground">Showing 100 messages. Use the filters to find others.</p>
          )}
        </section>
        {openId && (
          <DeliveryPanel
            {...nav}
            openId={openId}
            state={open}
            headingRef={headingRef}
            busy={busy}
            onRetry={canRespond ? () => retry(openId) : undefined}
            onDismiss={canRespond ? (reason) => dismiss(openId, reason) : undefined}
          />
        )}
      </div>
    </>
  );
}
