import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useGroupInView } from '../hooks/useSettingAnchor';
import type { SettingGroup } from '../lib/settingGroups';

/** One link per group on the page. They scroll to it, nothing hides. */
export function SettingsJumpLinks({ groups }: { groups: Pick<SettingGroup, 'id' | 'title'>[] }) {
  const current = useGroupInView(groups.map((g) => g.id).join(','));
  if (groups.length < 2) return null;
  return (
    <nav aria-label="On this page" className="border-b border-border">
      {/* One row that scrolls sideways on narrow screens, so the first setting stays in view */}
      <ul className="flex gap-x-5 overflow-x-auto overflow-y-hidden lg:flex-wrap lg:overflow-visible">
        {groups.map((group) => (
          <li key={group.id}>
            <Link
              to={`#${group.id}`}
              aria-current={group.id === current ? 'location' : undefined}
              className={cn(
                'flex min-h-11 items-center border-b-2 border-transparent text-small font-medium whitespace-nowrap text-muted-foreground outline-none hover:text-foreground focus-visible:rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset md:min-h-9',
                group.id === current && 'border-primary font-semibold text-foreground',
              )}
            >
              {group.title}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
