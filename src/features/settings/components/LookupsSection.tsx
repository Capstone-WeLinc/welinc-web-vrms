import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { getComponents, getSynonyms } from '../../../lib/api/knowledgeLookupsApi';
import { getLookupAll } from '../../../lib/api/vrmsConfigApi';
import { CategoriesPanel } from '../../knowledge-base/components/CategoriesPanel';
import { useCategories } from '../../knowledge-base/hooks/useKnowledgeData';
import { useLoad } from '../../knowledge-base/hooks/useLoad';
import { useSettingAnchor } from '../hooks/useSettingAnchor';
import { inSlot, useSettingsSlots } from '../hooks/useSettingsSlots';
import { findRows } from '../lib/lookupRows';
import { ComponentsPanel } from './ComponentsPanel';
import { FindInput } from './FindInput';
import type { LookupLoad, LookupPanelProps } from './LookupCard';
import { LookupListPanel } from './LookupListPanel';
import { SettingsJumpLinks } from './SettingsJumpLinks';
import { SynonymsPanel } from './SynonymsPanel';

/**
 * Spec 0012, AC-25: issue categories, moved from the Knowledge base. Spec 0016, AC-20: vehicle
 * types and corporations beside them. One search covers every list, and a long list starts folded.
 */
export function LookupsSection() {
  const slots = useSettingsSlots();
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const categories = useCategories(true);
  const components = useLoad('components', getComponents, 'Components didn’t load.');
  const synonyms = useLoad('synonyms', getSynonyms, 'Search words didn’t load.');
  const vehicleTypes = useLoad('vehicle_type', getLookupAll, 'Vehicle types didn’t load.');
  const corporations = useLoad('corporation', getLookupAll, 'Corporations didn’t load.');
  const parts = useLoad('part', getLookupAll, 'Parts didn’t load.');
  const transferReasons = useLoad('transfer_reason', getLookupAll, 'Transfer reasons didn’t load.');

  const searching = query.trim() !== '';
  const panel = <T,>(id: string, load: LookupLoad<T>, text: (row: T) => string): LookupPanelProps<T> => ({
    load,
    rows: findRows(load.data ?? [], query, text),
    searching,
    expanded: expanded[id] === true,
    onExpanded: (open) => setExpanded((prev) => ({ ...prev, [id]: open })),
  });
  // Grouped by system, keeping the server's order inside each
  const bySystem = components.data && [...components.data].sort((a, b) => a.categoryName.localeCompare(b.categoryName) || a.sortOrder - b.sortOrder);

  const panels = {
    categories: panel('categories', categories, (c) => `${c.name} ${c.description ?? ''}`),
    components: panel('components', { ...components, data: bySystem }, (c) => `${c.name} ${c.categoryName}`),
    synonyms: panel('synonyms', synonyms, (g) => g.words.join(' ')),
    vehicleTypes: panel('vehicleTypes', vehicleTypes, (v) => v.name),
    corporations: panel('corporations', corporations, (v) => v.name),
    transferReasons: panel('transferReasons', transferReasons, (v) => v.name),
    parts: panel('parts', parts, (v) => v.name),
  };
  const lists = [
    { id: 'issue-categories', title: 'Issue categories', panel: panels.categories },
    { id: 'components', title: 'Components', panel: panels.components },
    { id: 'search-words', title: 'Search words', panel: panels.synonyms },
    { id: 'vehicle_type', title: 'Vehicle types', panel: panels.vehicleTypes },
    { id: 'corporation', title: 'Corporations', panel: panels.corporations },
    { id: 'transfer_reason', title: 'Transfer reasons', panel: panels.transferReasons },
    { id: 'part', title: 'Parts', panel: panels.parts },
  ];
  const settled = lists.every((list) => list.panel.load.state !== 'loading');
  const found = lists.reduce((sum, list) => sum + list.panel.rows.length, 0);
  // A list that failed to load stays on the page during a search, with its Retry
  const onPage = lists.filter((list) => !searching || list.panel.load.state !== 'ready' || list.panel.rows.length > 0);
  useSettingAnchor(settled);

  return (
    <div className="flex flex-col gap-4">
      {inSlot(slots.search, <FindInput label="Find in the lists" value={query} onChange={setQuery} />)}
      <SettingsJumpLinks groups={onPage} />
      <p className="sr-only" role="status">
        {searching && settled ? `${found} found` : ''}
      </p>
      {searching && settled && found === 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-body text-muted-foreground">
          <p className="wrap-anywhere">Nothing in the lists matches “{query.trim()}”.</p>
          <Button type="button" variant="link" className="h-11 px-0 md:h-auto" onClick={() => setQuery('')}>
            Clear search
          </Button>
        </div>
      )}

      <CategoriesPanel {...panels.categories} />
      {/* Spec 0044, AC-42 and AC-12: knowledge base parts within a system, and words that mean the same */}
      <ComponentsPanel {...panels.components} />
      <SynonymsPanel {...panels.synonyms} />
      <LookupListPanel
        {...panels.vehicleTypes}
        list="vehicle_type"
        title="Vehicle types"
        help="Comes from VMMMS with the trucks. Change a truck’s type there."
        noun="vehicle type"
        readOnly
      />
      <LookupListPanel
        {...panels.corporations}
        list="corporation"
        title="Corporations"
        help="The companies to pick from on a new ticket."
        noun="corporation"
        deactivateNote="It leaves the new ticket form. Tickets that already have it keep the name."
      />
      {/* Spec 0034, AC-2: the reasons a mechanic picks when asking to hand off a ticket */}
      <LookupListPanel
        {...panels.transferReasons}
        list="transfer_reason"
        title="Transfer reasons"
        help="What a mechanic picks from when asking to hand off a ticket."
        noun="transfer reason"
        deactivateNote="It leaves the request dialog. Requests that already have it keep it."
      />
      {/* Spec 0051, AC-9: one name per part, so Analytics counts it once */}
      <LookupListPanel
        {...panels.parts}
        list="part"
        title="Parts"
        help="Part names to pick from on costs and holds. Adding a name also links the parts already typed that way."
        noun="part"
        deactivateNote="It leaves the part picker. Tickets that already have it keep it."
      />
    </div>
  );
}
