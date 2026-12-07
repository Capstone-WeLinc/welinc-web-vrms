import { useEffect, useState } from 'react';
import { getCategories } from '@/lib/api/knowledgeApi';
import { getReportVerifiers } from '@/lib/api/reportsApi';
import { getAvailableMechanics, getGarages, getLookup, getOutsideShops, getVehicles } from '@/lib/api/vrmsConfigApi';
import type { Option } from '../lib/options';

type Lists = Partial<Record<'garageId' | 'mechanicId' | 'vehicleId' | 'categoryId' | 'shopId' | 'reasonId' | 'verifiedBy', Option[]>>;

const LOADERS: Record<keyof Lists, () => Promise<Option[]>> = {
  garageId: async () => (await getGarages()).map((g) => ({ value: g.id, label: g.name })),
  mechanicId: async () => (await getAvailableMechanics()).map((m) => ({ value: m.id, label: m.name })),
  vehicleId: async () => (await getVehicles()).map((v) => ({ value: v.id, label: `${v.plateNumber.toUpperCase()} ${v.model}`.trim() })),
  categoryId: async () => (await getCategories()).map((c) => ({ value: c.id, label: c.name })),
  shopId: async () => (await getOutsideShops()).shops.map((s) => ({ value: s.id, label: s.name })),
  reasonId: async () => (await getLookup('outsource_reason')).map((r) => ({ value: r.id, label: r.name })),
  verifiedBy: async () => (await getReportVerifiers()).map((v) => ({ value: v.id, label: v.name })),
};

/** The choices behind the id filters, loaded once for the filters the report supports. A list that fails stays empty. */
export function useFilterOptions(filters: string[]): Lists {
  const [lists, setLists] = useState<Lists>({});
  const wanted = (Object.keys(LOADERS) as (keyof Lists)[]).filter((k) => filters.includes(k)).join(',');
  useEffect(() => {
    let current = true;
    for (const name of wanted.split(',').filter(Boolean) as (keyof Lists)[]) {
      LOADERS[name]()
        .then((options) => current && setLists((l) => ({ ...l, [name]: options })))
        .catch(() => undefined);
    }
    return () => {
      current = false;
    };
  }, [wanted]);
  return lists;
}
