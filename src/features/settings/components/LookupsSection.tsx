import { CategoriesPanel } from '../../knowledge-base/components/CategoriesPanel';
import { ComponentsPanel } from './ComponentsPanel';
import { LookupListPanel } from './LookupListPanel';
import { SynonymsPanel } from './SynonymsPanel';

/**
 * Spec 0012, AC-25: issue categories, moved from the Knowledge base. Spec 0016, AC-20: vehicle
 * types and corporations beside them. Parts, reasons and locations join later (feature 40).
 */
export function LookupsSection() {
  return (
    <div className="flex flex-col gap-4">
      <CategoriesPanel />
      {/* Spec 0044, AC-42 and AC-12: knowledge base parts within a system, and words that mean the same */}
      <ComponentsPanel />
      <SynonymsPanel />
      <LookupListPanel
        list="vehicle_type"
        title="Vehicle types"
        noun="vehicle type"
        deactivateNote="It leaves the Vehicles list choices. Trucks that already have it keep it."
      />
      <LookupListPanel
        list="corporation"
        title="Corporations"
        noun="corporation"
        deactivateNote="It leaves the new ticket form. Tickets that already have it keep the name."
      />
      {/* Spec 0034, AC-2: the reasons a mechanic picks when asking to hand off a ticket */}
      <LookupListPanel
        list="transfer_reason"
        title="Transfer reasons"
        noun="transfer reason"
        deactivateNote="It leaves the request dialog. Requests that already have it keep it."
      />
    </div>
  );
}
