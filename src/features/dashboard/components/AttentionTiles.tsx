import { LiveFlash } from '@/components/shared/LiveFlash';
import { StatCard } from '@/components/ui/stat-card';
import { tileGridClass } from '../lib/tileGrid';

export type AttentionTile = {
  caption: string;
  value: number;
  /** The list behind the number, already filtered (suite spec 0016, AC-14). */
  href: string;
  /** On the VRMS hot list for the viewer (docs/context/vrms/design.md, Hot counts). */
  hot?: boolean;
};

export function AttentionTiles({ tiles }: { tiles: AttentionTile[] }) {
  return (
    <div className={tileGridClass(tiles.length)}>
      {tiles.map((tile) => (
        <LiveFlash key={tile.caption} watch={tile.value} className="block rounded-2xl">
          <StatCard caption={tile.caption} value={tile.value} href={tile.href} hot={tile.hot} />
        </LiveFlash>
      ))}
    </div>
  );
}
