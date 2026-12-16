import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ListChecks, LogOut, UserRound } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { getOwnPicture } from '../../lib/api/authApi';
import { useAuthStore } from '../../store/authStore';
import { useHelp } from '../../features/help/helpContext';
import { OwnPhoto } from './OwnPhoto';
import { useShellActions } from './useShellActions';

/**
 * Spec 0027, AC-10 (board `Switcher16`, the portal's light `AccountMenu`): your photo or initials
 * top right, opening Your profile, Getting started (spec 0054) and Sign out. No `aria-label`: the spoken name holds the visible
 * initials (axe label-content-name-mismatch).
 */
export function AccountMenu() {
  const user = useAuthStore((state) => state.user);
  const { signOut } = useShellActions();
  const help = useHelp();
  const userId = user?.id;

  // Suite spec 0021: the session answer carries no photo, so it is read once; a failure shows initials
  useEffect(() => {
    if (!userId) return;
    getOwnPicture()
      .then((picture) => useAuthStore.setState({ picture }))
      .catch(() => undefined);
  }, [userId]);

  if (!user) return null;
  const name = user.name || user.email;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex size-10 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring max-sm:size-11">
        <OwnPhoto name={name} className="size-10" />
        <span className="sr-only">Account menu for {name}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="flex items-center gap-3 font-normal">
          <OwnPhoto name={name} className="size-10" />
          <div className="min-w-0">
            <p className="truncate text-body font-medium text-foreground">{user.name}</p>
            <p className="truncate text-caption text-muted-foreground">{user.email}</p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          {/* Foreground like Sign out, not the base link navy */}
          <Link to="/profile" className="text-foreground hover:text-foreground">
            <UserRound aria-hidden="true" />
            Your profile
          </Link>
        </DropdownMenuItem>
        {/* Spec 0054, AC-7: brings Getting started back, dismissed or not; hidden with no steps */}
        {help && help.steps.length > 0 && (
          <DropdownMenuItem onSelect={help.openWelcome}>
            <ListChecks aria-hidden="true" />
            Getting started
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void signOut()}>
          <LogOut aria-hidden="true" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
