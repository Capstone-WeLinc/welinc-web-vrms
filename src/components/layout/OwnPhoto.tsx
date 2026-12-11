import { useState } from 'react';
import { cn } from '@/lib/utils';
import { photoUrl } from '../../features/auth/lib/profilePhoto';
import { getInitials } from '../../lib/utils/format';
import { useAuthStore } from '../../store/authStore';

/**
 * Suite spec 0021, AC-1: your photo, or your initials when you have none or it fails to load. The
 * name is read by whatever sits beside it.
 */
export function OwnPhoto({ name, className }: { name: string; className?: string }) {
  const src = photoUrl(useAuthStore((state) => state.picture));
  const [failed, setFailed] = useState<string | null>(null);
  if (src && src !== failed) {
    return <img src={src} alt="" onError={() => setFailed(src)} className={cn('shrink-0 rounded-full object-cover', className)} />;
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full bg-primary text-caption leading-none font-semibold text-primary-foreground',
        className,
      )}
    >
      {getInitials(name)}
    </span>
  );
}
