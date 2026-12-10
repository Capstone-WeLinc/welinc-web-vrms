import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useNavSections } from '../../../../components/layout/useNavSections';

const PAGES = ['/repairs', '/knowledge-base', '/reports', '/analytics'];

/** AC-6: no section at all, so offer the pages this person's keys open. */
export function NothingForRole() {
  // The sidebar's own entries, so a button never leads to a page that refuses
  const links = useNavSections()
    .flatMap((section) => section.items)
    .filter((item) => PAGES.includes(item.to));
  return (
    <Card className="items-center px-5 py-10 text-center">
      <p className="text-subheading font-semibold text-foreground">Nothing here for your role.</p>
      {links.length > 0 && (
        <div className="flex flex-wrap justify-center gap-2">
          {links.map((item) => (
            <Button key={item.to} asChild variant="outline">
              <Link to={item.to}>{item.label}</Link>
            </Button>
          ))}
        </div>
      )}
    </Card>
  );
}
