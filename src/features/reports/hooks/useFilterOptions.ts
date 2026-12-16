import { useEffect, useState } from 'react';
import { getAnalyticsChoices } from '@/lib/api/analyticsApi';
import { getCategories } from '@/lib/api/knowledgeApi';
import { getReportVerifiers } from '@/lib/api/reportsApi';
import { getAvailableMechanics, getGarages, getLookup, getOutsideShops, getVehicles } from '@/lib/api/vrmsConfigApi';
import type { Option } from '../lib/options';

type Lists = Partial<Record<'garageId' | 'mechanicId' | 'vehicleId' | 'categoryId' | 'model' | 'shopId' | 'reasonId' | 'verifiedBy', Option[]>>;

// Spec 0049, AC-24: the Holds report's reason is a hold reason; every other report's is an outside shop reason
const reasonList = (reportKey: string) => (reportKey === 'holds' ? 'hold_reason' : 'outsource_reason');

const LOADERS: Record<keyof Lists, (reportKey: string) => Promise<Option[]>> = {
  garageId: async () => (await getGarages()).map((g) => ({ value: g.id, label: g.name })),
  mechanicId: async () => (await getAvailableMechanics()).map((m) => ({ value: m.id, label: m.name })),
  vehicleId: async () => (await getVehicles()).map((v) => ({ value: v.id, label: `${v.plateNumber.toUpperCase()} ${v.model}`.trim() })),
  categoryId: async () => (await getCategories()).map((c) => ({ value: c.id, label: c.name })),
  // Spec 0051, AC-19: only to name a chip; a viewer without Analytics keeps the key
  model: async () => (await getAnalyticsChoices()).models.map((m) => ({ value: m.id, label: m.name })),
  shopId: async () => (await getOutsideShops()).shops.map((s) => ({ value: s.id, label: s.name })),
  reasonId: async (reportKey) => (await getLookup(reasonList(reportKey))).map((r) => ({ value: r.id, label: r.name })),
  verifiedBy: async () => (await getReportVerifiers()).map((v) => ({ value: v.id, label: v.name })),
};

/** The choices behind the id filters, loaded once for the filters the report supports. A list that fails stays empty. */
export function useFilterOptions(filters: string[], reportKey: string, withModel = false): Lists {
  const [lists, setLists] = useState<Lists>({});
  const wanted = (Object.keys(LOADERS) as (keyof Lists)[]).filter((k) => filters.includes(k) && (k !== 'model' || withModel)).join(',');
  useEffect(() => {
    let current = true;
    for (const name of wanted.split(',').filter(Boolean) as (keyof Lists)[]) {
      LOADERS[name](reportKey)
        .then((options) => current && setLists((l) => ({ ...l, [name]: options })))
        .catch(() => undefined);
    }
    return () => {
      current = false;
    };
  }, [wanted, reportKey]);
  return lists;
}
