import type { UpdateCostsPayload } from '../../../lib/api/repairApi';
import type { GuidePartLine, RepairTicket } from '../../../types';

export interface PartChoice {
  id: string;
  name: string;
  alreadyAdded: boolean;
  checked: boolean;
  quantity: string;
  unitCost: string;
}

/** Every line ticked, except those already on the ticket; the cost prefilled with the usual one. */
export function partChoices(lines: GuidePartLine[]): PartChoice[] {
  return lines.map((line) => ({
    id: line.id,
    name: line.name,
    alreadyAdded: line.alreadyAdded,
    checked: !line.alreadyAdded,
    quantity: String(line.quantity),
    unitCost: line.usualUnitCost == null ? '' : String(line.usualUnitCost),
  }));
}

export function choiceErrors({ checked, quantity, unitCost }: PartChoice) {
  if (!checked) return {};
  return {
    quantity: /^[1-9]\d*$/.test(quantity.trim()) ? undefined : 'Enter a whole number of 1 or more.',
    unitCost: /^\d+(\.\d{1,2})?$/.test(unitCost.trim()) ? undefined : 'Enter the unit cost.',
  };
}

/** The costs save replaces the whole list, so the current rows go back unchanged beside the new ones (AC-24). */
export function typicalPartsPayload(ticket: Pick<RepairTicket, 'repairParts' | 'laborCost' | 'updatedAt'>, choices: PartChoice[]): UpdateCostsPayload {
  return {
    isLumpSum: false,
    laborCost: Number(ticket.laborCost ?? 0),
    lastUpdatedAt: ticket.updatedAt,
    parts: [
      ...(ticket.repairParts ?? []).map((p) => ({
        description: p.description,
        unitCost: Number(p.unitCost),
        quantity: p.quantity,
        ...(p.knowledgeEntryPartId ? { knowledgeEntryPartId: p.knowledgeEntryPartId } : {}),
        ...(p.partId ? { partId: p.partId } : {}),
      })),
      ...choices
        .filter((c) => c.checked)
        .map((c) => ({ description: c.name, unitCost: Number(c.unitCost), quantity: Number(c.quantity), knowledgeEntryPartId: c.id })),
    ],
  };
}
