import { Link } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { getSettingChanges } from '../../../lib/api/settingsApi';
import { useCan } from '../../../lib/permissions/usePermissions';
import { useLoad } from '../../knowledge-base/hooks/useLoad';
import { RECENT_COUNT } from '../lib/changes';
import { ChangeList } from './ChangeList';
import { SettingsCard } from './SettingsCard';

// The load key is `<refreshToken>:<comma joined keys>`, so the fetch below never changes
const fetchRecent = (loadKey: string) =>
  getSettingChanges({
    kind: 'setting',
    limit: RECENT_COUNT,
    keys: loadKey.slice(loadKey.indexOf(':') + 1).split(','),
  }).then((page) => page.data);

/**
 * The newest few setting changes for one section, with a link to the full history (spec 0012,
 * AC-26, AC-31). The server keeps only the section's `keys`, so its own newest changes show
 * however many other changes came after them. A section with no keys asks nothing. Needs
 * settings.manage.
 */
export function RecentChanges({
  keys,
  refreshToken,
  units,
  timeKeys,
}: {
  keys: ReadonlySet<string>;
  refreshToken: number;
  units?: Record<string, string>;
  timeKeys?: ReadonlySet<string>;
}) {
  const canSee = useCan('settings.manage');
  const joined = [...keys].sort().join(',');
  const { state, data } = useLoad(canSee && joined ? `${refreshToken}:${joined}` : null, fetchRecent, '');
  if (!canSee || state === 'error') return null;

  const recent = joined ? (data ?? []) : [];
  return (
    <SettingsCard
      title="Recent changes"
      action={
        <Link
          to="/settings/history"
          className="-my-2.5 inline-flex min-h-11 items-center rounded-md text-small font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          See the full history
        </Link>
      }
    >
      {joined && state === 'loading' ? (
        <div className="border-t border-divider px-4 py-3.5 md:px-5">
          <Skeleton className="h-16 w-full" aria-label="Loading recent changes" />
        </div>
      ) : recent.length === 0 ? (
        <p className="border-t border-divider px-4 py-3.5 text-small text-muted-foreground md:px-5">No changes yet.</p>
      ) : (
        <ChangeList changes={recent} units={units} timeKeys={timeKeys} />
      )}
    </SettingsCard>
  );
}
