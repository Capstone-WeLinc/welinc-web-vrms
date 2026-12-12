import { useId, useState } from 'react';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { ErrorState } from '../../../components/shared/ErrorState';
import { showToast } from '../../../context/toast';
import { getApiErrorMessage, getApiErrorStatus } from '../../../lib/api/errors';
import { updateSettings, type Setting } from '../../../lib/api/settingsApi';
import { usePermissions } from '../../../lib/permissions/usePermissions';
import { useSettings } from '../hooks/useSettings';
import { dependentsTurningOff, missingRequirements } from '../lib/modules';
import { STALE_SETTINGS_TOAST } from '../lib/sections';
import { ModuleConfirmDialog } from './ModuleConfirmDialog';
import { RecentChanges } from './RecentChanges';
import { SettingsCard } from './SettingsCard';

/** One module: its name, what it is, and its switch. */
export function ModuleRow({ module, needs, onFlip }: { module: Setting; needs: Setting[]; onFlip: () => void }) {
  const switchId = useId();
  const helpId = useId();
  const on = module.value === true;
  return (
    <div className="flex items-start justify-between gap-x-6 border-t border-divider px-4 py-3.5 md:px-5">
      <div className="min-w-0 flex-1">
        <Label htmlFor={switchId} className="leading-normal">
          {module.label}
        </Label>
        <p id={helpId} className="mt-0.5 text-small text-pretty text-muted-foreground">
          {module.description}
          {needs.length > 0 && ` Needs ${needs.map((m) => m.label).join(', ')}.`}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className="text-small text-muted-foreground" aria-hidden="true">
          {on ? 'On' : 'Off'}
        </span>
        <Switch id={switchId} size="touch" checked={on} onCheckedChange={onFlip} aria-describedby={helpId} />
      </div>
    </div>
  );
}

/**
 * Spec 0012, AC-22: one switch per module. Flipping asks first; the switch only moves once the
 * save lands, so Cancel leaves it as it was.
 */
export function ModulesSection() {
  const { state, data, errorMessage, retry, replace } = useSettings();
  const { refresh: refreshPermissions } = usePermissions();
  const [pending, setPending] = useState<Setting | null>(null);
  const [saving, setSaving] = useState(false);

  const settings = data?.settings ?? [];
  const modules = settings.filter((setting) => setting.kind === 'module');

  const flip = (module: Setting) => {
    // Turning on needs every required module on first (AC-9); the server refuses it too
    const missing = module.value === true ? [] : missingRequirements(settings, module);
    if (missing.length > 0) {
      showToast(`${module.label} needs ${missing.map((m) => m.label).join(', ')} on first.`, 'error');
      return;
    }
    setPending(module);
  };

  const confirm = async (reason: string) => {
    if (!data || !pending) return;
    const turnOn = pending.value !== true;
    setSaving(true);
    try {
      const saved = await updateSettings({
        version: data.version,
        changes: [{ key: pending.key, value: turnOn }],
        note: reason,
      });
      replace(saved);
      setPending(null);
      // This tab's nav and pages follow at once; other tabs follow on their next refetch (AC-12)
      refreshPermissions();
      showToast(`${pending.label} is ${turnOn ? 'on' : 'off'}.`);
    } catch (err) {
      setPending(null);
      if (getApiErrorStatus(err) === 409) {
        retry();
        showToast(STALE_SETTINGS_TOAST, 'error');
      } else {
        showToast(getApiErrorMessage(err, 'Could not change the module.'), 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  if (state === 'loading') {
    return (
      <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading modules">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }
  if (state === 'error' || !data) {
    return <ErrorState kind="page" title="Couldn’t load the modules." message={errorMessage ?? 'Check your connection, then try again.'} onRetry={retry} retryText="Retry" />;
  }

  return (
    <div className="flex flex-col gap-4">
      <SettingsCard title="Module switches" help="Off hides a module for everyone and stops its background work. Its data is kept.">
        {modules.map((module) => (
          <ModuleRow key={module.key} module={module} needs={settings.filter((s) => module.requires.includes(s.key))} onFlip={() => flip(module)} />
        ))}
      </SettingsCard>
      <RecentChanges keys={new Set(modules.map((m) => m.key))} refreshToken={data.version} />
      <ModuleConfirmDialog
        module={pending}
        dependents={pending && pending.value === true ? dependentsTurningOff(settings, pending.key) : []}
        saving={saving}
        onConfirm={confirm}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}
