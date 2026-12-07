import { Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function FavoriteButton({ title, on, onToggle }: { title: string; on: boolean; onToggle: () => void }) {
  return (
    <Button variant="ghost" size="icon" aria-pressed={on} aria-label={`Favorite ${title}`} onClick={onToggle}>
      <Star aria-hidden="true" className={cn('size-4', on ? 'fill-highlight text-highlight' : 'text-muted-foreground')} />
    </Button>
  );
}
