import { Outlet, useLocation } from 'react-router-dom';
import { CrashBoundary } from '../monitoring/CrashBoundary';
import { cn } from '@/lib/utils';
import { DataModeToggle } from '../../features/dev-ui/components/DataModeToggle';
import { BannerHost } from '../feedback/BannerHost';
import { HelpProvider } from '../../features/help/HelpProvider';
import { MobileTabBar } from './MobileTabBar';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { getMobileTabs, usesTabBar } from './navItems';
import { useNavSections } from './useNavSections';
import { useSidebarCollapsed } from './useSidebarCollapsed';

export function DashboardShell() {
  const sections = useNavSections();
  const { collapsed, toggle, setCollapsed } = useSidebarCollapsed();
  // design.md: a bottom tab bar on phones when the nav fits in it, else the sheet menu
  const hasTabBar = usesTabBar(sections);
  const { pathname } = useLocation();

  return (
    // Spec 0054: first time help (Getting started and the About this page tips)
    <HelpProvider>
      <div className={cn('min-h-dvh bg-background', hasTabBar && 'has-tab-bar')}>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-card focus:px-4 focus:py-2 focus:text-body focus:font-medium focus:text-primary focus:ring-2 focus:ring-ring"
        >
          Skip to content
        </a>
        <Sidebar collapsed={collapsed} onToggleCollapsed={toggle} onExpand={() => setCollapsed(false)} />
        <div
          className={cn(
            'flex min-h-dvh flex-col transition-all duration-(--duration-fold) ease-enter motion-reduce:transition-none',
            collapsed ? 'md:pl-16' : 'md:pl-60',
          )}
        >
          {/* AC-9: the top bar at every size, the banner right under it */}
          <TopBar sections={sections} hasTabBar={hasTabBar} />
          <BannerHost />
          <main
            id="main"
            tabIndex={-1}
            className={cn('w-full flex-1 px-4 py-6 outline-none md:px-8 xl:px-12', hasTabBar && 'pb-24 md:pb-6')}
          >
            {/* Spec 0025, AC-7: a page crash keeps the shell; a new page clears it */}
            <CrashBoundary key={pathname} variant="page">
              <Outlet />
            </CrashBoundary>
          </main>
        </div>
        {hasTabBar && <MobileTabBar items={getMobileTabs(sections)} />}
        {import.meta.env.DEV && <DataModeToggle />}
      </div>
    </HelpProvider>
  );
}
