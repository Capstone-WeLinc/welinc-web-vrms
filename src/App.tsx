import { lazy, Suspense, type ReactElement } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { DashboardPage } from './features/dashboard/pages/DashboardPage';
import { HistoryPage } from './features/repair/pages/HistoryPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RepairDetailPage } from './features/repair/pages/RepairDetailPage';
import { NewTicketPage } from './features/repair/new-ticket/NewTicketPage';
import { RepairListPage } from './features/repair/pages/RepairListPage';
import { ReferralsPage } from './features/repair/pages/ReferralsPage';
import { UsersPage } from './features/user-management/pages/UsersPage';
import { AuditLogsPage } from './features/audit-logs/pages/AuditLogsPage';
import { ProfilePage } from './features/auth/pages/ProfilePage';
import { AnalyticsPage } from './features/analytics/pages/AnalyticsPage';
import { ReportPage } from './features/reports/pages/ReportPage';
import { ReportsPage } from './features/reports/pages/ReportsPage';
import { KnowledgeEditorPage } from './features/knowledge-base/pages/KnowledgeEditorPage';
import { KnowledgeEntryPage } from './features/knowledge-base/pages/KnowledgeEntryPage';
import { KnowledgeLibraryPage } from './features/knowledge-base/pages/KnowledgeLibraryPage';
import { KnowledgeSuggestionsPage } from './features/knowledge-base/pages/KnowledgeSuggestionsPage';
import { useAuthStore } from './store/authStore';
import { DashboardShell } from './components/layout/DashboardShell';
import { Toaster } from './components/ui/sonner';
import { SessionToastHost } from './components/feedback/SessionToast';
import { ConfirmProvider } from './components/shared/confirm/ConfirmProvider';
import { TooltipProvider } from './components/ui/tooltip';
import { PermissionsProvider } from './lib/permissions/PermissionsProvider';
import { DoorBand, PermissionsGate, ShellSkeleton } from './components/layout/PermissionsGate';
import { Button } from './components/ui/button';
import { useScenePick } from './components/brand/scenes/useScenePick';
import { boot } from './lib/session/session';
import { useCan, usePermissions } from './lib/permissions/usePermissions';
import type { ModuleName, PermissionKey } from './lib/permissions/keys';
import { ModuleOffPage } from './pages/ModuleOffPage';
import { noAccessNote } from './lib/navigation/noAccess';
import { RequireSection, SettingsIndex, SettingsPage } from './features/settings/pages/SettingsPage';
import { ModulesSection } from './features/settings/components/ModulesSection';
import { ThresholdsSection } from './features/settings/components/ThresholdsSection';
import { NotificationsSection } from './features/settings/components/NotificationsSection';
import { LookupsSection } from './features/settings/components/LookupsSection';
import { VehiclesSection } from './features/settings/components/VehiclesSection';
import { HistorySection } from './features/settings/components/HistorySection';
import { OutsideShopsSection } from './features/settings/components/OutsideShopsSection';
import { SETTINGS_KEYS } from './features/settings/lib/sections';

// Development, and the staging build (VITE_DEV_UI=true, your call on 2026-11-26): the condition is
// a build time constant, so production drops the import entirely.
const DevUiPage =
  import.meta.env.DEV || import.meta.env.VITE_DEV_UI === 'true'
    ? lazy(() => import('./features/dev-ui/pages/DevUiPage').then((m) => ({ default: m.DevUiPage })))
    : null;

// Spec 0025, AC-16: only in builds made with VITE_SENTRY_TEST_ROUTES=true (staging); a build time
// constant, so every other build leaves the page out entirely.
const SentryTestPage =
  import.meta.env.VITE_SENTRY_TEST_ROUTES === 'true'
    ? lazy(() => import('./features/monitoring/pages/SentryTestPage').then((m) => ({ default: m.SentryTestPage })))
    : null;

/**
 * Spec 0003, AC-20: the app shows its shell outline until the first refresh answers. Without a
 * session the boot itself goes to the login, so there is no local login page.
 * Spec 0028, AC-14: when the sign in service can't be reached, the staff door band (picked once,
 * above the early return, so Try again keeps the picture). No Sign out: it needs that service.
 */
function RequireAuth({ children }: { children: ReactElement }) {
  const status = useAuthStore((state) => state.status);
  const signedIn = useAuthStore((state) => state.token !== null);
  const pick = useScenePick(2);

  if (status === 'unavailable') {
    return (
      <DoorBand
        pick={pick}
        title="Can't reach the sign in service"
        line="Check your connection, then try again."
        actions={<Button onClick={() => void boot()}>Try again</Button>}
      />
    );
  }
  return status === 'ready' && signedIn ? children : <ShellSkeleton />;
}

/**
 * Spec 0011, AC-22: the page needs any one of these keys, or it sends you to the dashboard.
 * Spec 0012, AC-12: a page of a switched off module checks the module first, so its URL shows
 * the module off page instead.
 */
function RequirePermission({
  keys,
  module,
  label,
  children,
}: {
  keys: PermissionKey[];
  module?: ModuleName;
  /** The page's name for the no access banner (suite spec 0016, AC-12), as the sidebar says it. */
  label: string;
  children: ReactElement;
}) {
  const allowed = useCan(...keys);
  const { modules } = usePermissions();
  const role = useAuthStore((state) => state.user?.role);
  if (module && !modules[module]) return <ModuleOffPage module={module} />;
  return allowed ? children : <Navigate to="/dashboard" replace state={{ noAccess: noAccessNote(label, role) }} />;
}

const TICKET_READ: PermissionKey[] = ['ticket.view', 'ticket.view_all'];
const KNOWLEDGE_READ: PermissionKey[] = ['knowledge.view'];
const KNOWLEDGE_EDIT: PermissionKey[] = ['knowledge.edit'];

function App() {
  return (
    <TooltipProvider delayDuration={300}>
      <Toaster />
      {/* Suite spec 0019, AC-25: the session warning toast, in place of the signing out banner */}
      <SessionToastHost />
      <ConfirmProvider />
      <Routes>
        {DevUiPage && (
          <Route
            path="/dev/ui"
            element={
              import.meta.env.DEV ? (
                <Suspense fallback={null}>
                  <DevUiPage />
                </Suspense>
              ) : (
                // A hosted build shows the kit to signed in people only, never to a passer by
                <RequireAuth>
                  <Suspense fallback={null}>
                    <DevUiPage />
                  </Suspense>
                </RequireAuth>
              )
            }
          />
        )}
        <Route
          path="/"
          element={
            <RequireAuth>
              <PermissionsProvider>
                <PermissionsGate>
                  <DashboardShell />
                </PermissionsGate>
              </PermissionsProvider>
            </RequireAuth>
          }
        >
          <Route index element={<DashboardPage />} />
          {SentryTestPage && (
            <Route
              path="debug/sentry"
              element={
                <RequirePermission keys={['settings.manage']} label="the Sentry test page">
                  <Suspense fallback={null}>
                    <SentryTestPage />
                  </Suspense>
                </RequirePermission>
              }
            />
          )}
          <Route path="dashboard" element={<DashboardPage />} />
          <Route
            path="repairs"
            element={
              <RequirePermission keys={TICKET_READ} label="Repair tickets">
                <RepairListPage />
              </RequirePermission>
            }
          />
          <Route
            path="repairs/referrals"
            element={
              <RequirePermission keys={['integration.respond']} label="Referrals from VMMS">
                <ReferralsPage />
              </RequirePermission>
            }
          />
          <Route
            path="repairs/new"
            element={
              <RequirePermission keys={['ticket.create']} label="New repair">
                <NewTicketPage />
              </RequirePermission>
            }
          />
          <Route
            path="repairs/:repairId"
            element={
              <RequirePermission keys={TICKET_READ} label="Repair tickets">
                <RepairDetailPage />
              </RequirePermission>
            }
          />
          <Route
            path="history"
            element={
              <RequirePermission keys={TICKET_READ} label="Repair history">
                <HistoryPage />
              </RequirePermission>
            }
          />
          <Route path="profile" element={<ProfilePage />} />
          <Route
            path="users"
            element={
              <RequirePermission keys={['team.manage']} label="Users">
                <UsersPage />
              </RequirePermission>
            }
          />
          <Route
            path="audit-logs"
            element={
              <RequirePermission keys={['audit.view']} label="Audit logs">
                <AuditLogsPage />
              </RequirePermission>
            }
          />
          <Route
            path="analytics"
            element={
              <RequirePermission keys={['analytics.view']} label="Analytics" module="analytics">
                <AnalyticsPage />
              </RequirePermission>
            }
          />
          <Route
            path="reports"
            element={
              <RequirePermission keys={['reports.view']} label="Reports">
                <ReportsPage />
              </RequirePermission>
            }
          />
          <Route
            path="reports/:key"
            element={
              <RequirePermission keys={['reports.view']} label="Reports">
                <ReportPage />
              </RequirePermission>
            }
          />
          <Route
            path="knowledge-base"
            element={
              <RequirePermission keys={KNOWLEDGE_READ} label="Knowledge base" module="knowledge">
                <KnowledgeLibraryPage />
              </RequirePermission>
            }
          />
          <Route
            path="knowledge-base/:entryId"
            element={
              <RequirePermission keys={KNOWLEDGE_READ} label="Knowledge base" module="knowledge">
                <KnowledgeEntryPage />
              </RequirePermission>
            }
          />
          <Route
            path="knowledge-base/new"
            element={
              <RequirePermission keys={KNOWLEDGE_EDIT} label="the knowledge base editor" module="knowledge">
                <KnowledgeEditorPage />
              </RequirePermission>
            }
          />
          <Route
            path="knowledge-base/:entryId/edit"
            element={
              <RequirePermission keys={KNOWLEDGE_EDIT} label="the knowledge base editor" module="knowledge">
                <KnowledgeEditorPage />
              </RequirePermission>
            }
          />
          <Route
            path="knowledge-base/suggestions"
            element={
              <RequirePermission keys={KNOWLEDGE_EDIT} label="Suggestions" module="knowledge">
                <KnowledgeSuggestionsPage />
              </RequirePermission>
            }
          />
          <Route path="knowledge-base/categories" element={<Navigate to="/settings/lookups" replace />} />
          <Route
            path="settings"
            element={
              <RequirePermission keys={SETTINGS_KEYS} label="Settings">
                <SettingsPage />
              </RequirePermission>
            }
          >
            <Route index element={<SettingsIndex />} />
            <Route
              path="modules"
              element={
                <RequireSection permission="settings.manage">
                  <ModulesSection />
                </RequireSection>
              }
            />
            <Route
              path="thresholds"
              element={
                <RequireSection permission="settings.manage">
                  <ThresholdsSection />
                </RequireSection>
              }
            />
            <Route
              path="notifications"
              element={
                <RequireSection permission="settings.manage">
                  <NotificationsSection />
                </RequireSection>
              }
            />
            <Route
              path="lookups"
              element={
                <RequireSection permission="lookups.manage">
                  <LookupsSection />
                </RequireSection>
              }
            />
            <Route
              path="vehicles"
              element={
                <RequireSection permission="vehicle.manage">
                  <VehiclesSection />
                </RequireSection>
              }
            />
            <Route
              path="outside-shops"
              element={
                <RequireSection permission="ticket.outsource">
                  <OutsideShopsSection />
                </RequireSection>
              }
            />
            <Route
              path="history"
              element={
                <RequireSection permission="settings.manage">
                  <HistorySection />
                </RequireSection>
              }
            />
          </Route>
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </TooltipProvider>
  );
}

export default App;
