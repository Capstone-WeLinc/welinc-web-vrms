import { truckModelText } from '@/lib/utils/truckModel';

/** Pinned trucks whose model is already listed: allowed, with a quiet note (spec 0044, AC-39). */
export function coveredByModel(models: { label: string }[], trucks: { plate: string; model: string }[]) {
  return trucks.flatMap((t) => {
    const match = models.find((m) => truckModelText(m.label).toLowerCase() === truckModelText(t.model).toLowerCase());
    return match ? [{ plate: t.plate, model: truckModelText(match.label) }] : [];
  });
}
