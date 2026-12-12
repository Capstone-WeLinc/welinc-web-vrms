import { useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { Info, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '../../../components/shared/ErrorState';
import { showToast } from '../../../context/toast';
import { useLeaveGuard } from '../../../hooks/useLeaveGuard';
import { getApiErrorMessage, getApiErrorStatus } from '../../../lib/api/errors';
import { updateSettings, type Setting } from '../../../lib/api/settingsApi';
import { MODULE_LABELS } from '../../../lib/permissions/keys';
import { usePermissions } from '../../../lib/permissions/usePermissions';
import { useSettingAnchor } from '../hooks/useSettingAnchor';
import { useSettings } from '../hooks/useSettings';
import { useSettingsSlots } from '../hooks/useSettingsSlots';
import { timeKeysOf, unitsByKey } from '../lib/changes';
import { STALE_SETTINGS_TOAST } from '../lib/sections';
import { arrangeGroups, countSettings, duePriority, findSettings, splitDueTimes, type SettingGroup } from '../lib/settingGroups';
import {
  changeSummary,
  hasInvalidEdit,
  inScope,
  isFamilySwitch,
  pendingChanges,
  shiftEndWarning,
  type ThresholdEdit,
  type ThresholdEdits,
  type ValuesScope,
} from '../lib/thresholds';
import { RecentChanges } from './RecentChanges';
import { DueTimesRow, SettingRow } from './SettingField';
import { SettingsJumpLinks } from './SettingsJumpLinks';
import { UnsavedBar } from './UnsavedBar';

const WORDS: Record<ValuesScope, { name: string; plural: string }> = {
  thresholds: { name: 'Thresholds', plural: 'thresholds' },
  notifications: { name: 'Notifications', plural: 'notification settings' },
};

/**
 * Spec 0012, AC-23 and AC-27: values grouped by catalog group. Edits collect into one Save and
 * Discard bar; a 409 reloads, drops the edits and says so. The Notifications section (spec 0031,
 * AC-20) is the same editor over the `notifications.*` keys.
 */
export function ThresholdsSection({ scope = 'thresholds' }: { scope?: ValuesScope }) {
  const words = WORDS[scope];
  const { state, data, errorMessage, retry, replace } = useSettings();
  const [edits, setEdits] = useState<ThresholdEdits>({});
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const submittedRef = useRef(false);
  const slots = useSettingsSlots();
  // `?find=` carries the words over from the other settings page
  const [searchParams] = useSearchParams();
  const [query, setQuery] = useState(() => searchParams.get('find') ?? '');
  useSettingAnchor(state === 'ready' && data !== null);

  const settings = (data?.settings ?? []).filter((s) => inScope(s, scope));
  const changes = pendingChanges(settings, edits);
  const invalid = hasInvalidEdit(settings, edits);
  const dirty = changes.length > 0 || invalid;

  useLeaveGuard({
    isDirty: dirty,
    submittedRef,
    savingRef,
    title: 'Discard your changes?',
    description: `The values you changed in ${words.name} are not saved yet.`,
  });

  const discard = () => {
    setEdits({});
    setNote('');
  };

  const save = async () => {
    if (!data || changes.length === 0 || invalid) return;
    savingRef.current = true;
    setSaving(true);
    try {
      const saved = await updateSettings({ version: data.version, changes, note: note.trim() || undefined });
      replace(saved);
      discard();
      showToast(changes.length === 1 ? 'Saved 1 change.' : `Saved ${changes.length} changes.`);
    } catch (err) {
      if (getApiErrorStatus(err) === 409) {
        discard();
        retry();
        showToast(STALE_SETTINGS_TOAST, 'error');
      } else {
        showToast(getApiErrorMessage(err, `Could not save the ${words.plural}.`), 'error');
      }
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  if (state === 'loading') {
    return (
      <div className="flex flex-col gap-3" aria-busy="true" aria-label={`Loading ${words.plural}`}>
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>
    );
  }
  if (state === 'error' || !data) {
    return <ErrorState kind="page" title={`Couldn’t load the ${words.plural}.`} message={errorMessage ?? 'Check your connection, then try again.'} onRetry={retry} retryText="Retry" />;
  }

  const groups = arrangeGroups(settings);
  if (groups.length === 0) {
    return <p className="text-body text-muted-foreground">There are no {words.plural} to show.</p>;
  }

  const endWarning = shiftEndWarning(settings, edits);
  const found = findSettings(groups, query, (s) => hasInvalidEdit([s], edits));
  const other: ValuesScope = scope === 'thresholds' ? 'notifications' : 'thresholds';
  const elsewhere = query.trim() ? countSettings(findSettings(arrangeGroups(data.settings.filter((s) => inScope(s, other))), query)) : 0;
  const onEdit = (key: string, edit: ThresholdEdit | undefined) =>
    setEdits((prev) => {
      const next = { ...prev };
      if (edit) next[key] = edit;
      else delete next[key];
      return next;
    });

  return (
    <div className="flex flex-col gap-4">
      {inSlot(slots.search, <FindSetting value={query} onChange={setQuery} />)}
      <SettingsJumpLinks groups={found} />

      <p className="sr-only" role="status">
        {query.trim() ? `${countSettings(found)} found` : ''}
      </p>
      {found.length === 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-body text-muted-foreground">
          <p className="wrap-anywhere">No setting here matches “{query.trim()}”.</p>
          <Button type="button" variant="link" className="h-11 px-0 md:h-auto" onClick={() => setQuery('')}>
            Clear search
          </Button>
        </div>
      )}
      {elsewhere > 0 && (
        <Link
          to={`/settings/${other}?find=${encodeURIComponent(query.trim())}`}
          className="self-start rounded-md text-body font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          {elsewhere} more in {WORDS[other].name}
        </Link>
      )}

      {found.map((group) => (
        <GroupCard key={group.id} group={group}>
          <GroupRows group={group} edits={edits} onEdit={onEdit} endWarning={endWarning} />
        </GroupCard>
      ))}

      <RecentChanges
        keys={new Set(settings.filter((s) => s.kind === 'value').map((s) => s.key))}
        refreshToken={data.version}
        units={unitsByKey(settings)}
        timeKeys={timeKeysOf(settings)}
      />

      {dirty &&
        inSlot(
          slots.bar,
          <UnsavedBar
            count={changes.length}
            summary={changeSummary(settings, edits, shortName)}
            invalid={invalid}
            note={note}
            onNote={setNote}
            saving={saving}
            onDiscard={discard}
            onSave={save}
          />,
        )}
    </div>
  );
}

/** The due times go by their priority, as their row does. */
function shortName(setting: Setting): string {
  const priority = duePriority(setting.key);
  return priority ? `${priority} due within` : setting.label;
}

/** In its place on the Settings page, or right here when the section stands alone. */
function inSlot(slot: HTMLElement | null, content: ReactNode): ReactNode {
  return slot ? createPortal(content, slot) : content;
}

function FindSetting({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div className="relative">
      <Search aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 my-auto size-4 text-muted-foreground" />
      <Input type="search" aria-label="Find a setting" placeholder="Find a setting" value={value} onChange={(event) => onChange(event.target.value)} className="pl-9" />
    </div>
  );
}

function GroupCard({ group, children }: { group: SettingGroup; children: ReactNode }) {
  const { modules } = usePermissions();
  const module = group.settings.find((s) => s.module)?.module ?? null;
  const headingId = `${group.id}-title`;
  return (
    <Card id={group.id} role="region" aria-labelledby={headingId} className="@container scroll-mt-20 gap-0 overflow-hidden py-0 md:gap-0 md:py-0">
      <div className="px-4 pt-3.5 pb-2.5 md:px-5">
        <h3 id={headingId} tabIndex={-1} data-anchor-focus className="text-group text-foreground outline-none">
          {group.title}
        </h3>
        {group.help && <p className="mt-0.5 text-small text-pretty text-muted-foreground">{group.help}</p>}
        {module && !modules[module] && (
          <p className="my-2 flex items-start gap-2 rounded-lg border border-border bg-muted/50 p-3 text-body text-muted-foreground">
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {MODULE_LABELS[module]} is off. These apply when it is turned back on.
          </p>
        )}
      </div>
      {children}
    </Card>
  );
}

function GroupRows({
  group,
  edits,
  onEdit,
  endWarning,
}: {
  group: SettingGroup;
  edits: ThresholdEdits;
  onEdit: (key: string, edit: ThresholdEdit | undefined) => void;
  endWarning: string | null;
}) {
  const { due, others } = splitDueTimes(group.settings);
  return (
    <>
      {due.length > 0 && <DueTimesRow settings={due} edits={edits} onEdit={onEdit} />}
      {others.map((setting) => (
        <SettingRow
          key={setting.key}
          setting={setting}
          edit={edits[setting.key]}
          onEdit={(edit) => onEdit(setting.key, edit)}
          hideHelp={isFamilySwitch(setting)}
          warning={setting.key === 'timelog.shift_end' ? endWarning : null}
        />
      ))}
    </>
  );
}
