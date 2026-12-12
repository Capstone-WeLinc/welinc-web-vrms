import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAbility } from '@casl/react';

import { PageHeader } from '../../../components/layout/PageHeader';
import { BackLink } from '../../../components/shared/BackLink';
import { useIsMobile } from '../../../hooks/useIsMobile';
import type { AppAbility, PermissionKey } from '../../../lib/permissions/keys';
import { useCan } from '../../../lib/permissions/usePermissions';
import { ForbiddenPage } from '../../../pages/ForbiddenPage';
import { SettingsSectionNav } from '../components/SettingsSectionNav';
import type { SettingsSlots } from '../hooks/useSettingsSlots';
import { allowedSections } from '../lib/sections';

function useAllowedSections() {
  const ability = useAbility<AppAbility>();
  return allowedSections((key) => ability.can(key, 'Permission'));
}

/**
 * The Admin Settings hub (spec 0012, AC-21). Desktop: the section list beside the open section.
 * Phone: /settings is the list, and each section opens full width with a back link.
 */
export function SettingsPage() {
  const sections = useAllowedSections();
  const isMobile = useIsMobile();
  const { pathname } = useLocation();
  const atIndex = pathname.replace(/\/+$/, '') === '/settings';
  const current = sections.find((s) => pathname.startsWith(`/settings/${s.path}`));
  const headingRef = useRef<HTMLHeadingElement>(null);
  const lastPath = useRef(pathname);
  const [search, setSearch] = useState<HTMLElement | null>(null);
  const [bar, setBar] = useState<HTMLElement | null>(null);
  const slots = useMemo<SettingsSlots>(() => ({ search, bar }), [search, bar]);

  // A section picked from the list moves focus to its heading, so a keyboard user lands on it
  useEffect(() => {
    if (lastPath.current !== pathname && current) headingRef.current?.focus();
    lastPath.current = pathname;
  }, [pathname, current]);

  return (
    <div>
      <PageHeader title="Settings" />
      <div className="md:flex md:items-start md:gap-7">
        {(!isMobile || atIndex) && (
          <aside className="md:w-44 md:shrink-0 lg:w-55">
            <SettingsSectionNav sections={sections} />
          </aside>
        )}
        {(!isMobile || !atIndex) && (
          <div className="min-w-0 md:flex-1">
            {isMobile && <BackLink to="/settings" label="All settings" />}
            {current && (
              <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between lg:gap-4">
                <div className="min-w-0">
                  <h2 ref={headingRef} tabIndex={-1} className="text-heading text-foreground outline-none">
                    {current.label}
                  </h2>
                  <p className="mt-0.5 text-body text-pretty text-muted-foreground">{current.description}</p>
                </div>
                <div ref={setSearch} className="empty:hidden lg:w-55 lg:shrink-0" />
              </div>
            )}
            <Outlet context={slots} />
          </div>
        )}
      </div>
      {/* The unsaved changes bar: edge to edge, above the phone tab bar when there is one */}
      <div
        ref={setBar}
        className="sticky z-20 -mx-4 mt-6 -mb-6 empty:hidden md:-mx-8 xl:-mx-12"
        style={{ bottom: 'calc(var(--tab-bar-height, 0px) + env(safe-area-inset-bottom))' }}
      />
    </div>
  );
}

/** /settings opens the first allowed section on desktop; on phones the list above is the page. */
export function SettingsIndex() {
  const sections = useAllowedSections();
  const isMobile = useIsMobile();
  if (sections.length === 0) return <Navigate to="/dashboard" replace />;
  return isMobile ? null : <Navigate to={`/settings/${sections[0].path}`} replace />;
}

/** A section URL opened without its key shows the 403 page (AC-21). */
export function RequireSection({ permission, children }: { permission: PermissionKey; children: ReactElement }) {
  return useCan(permission) ? children : <ForbiddenPage />;
}
