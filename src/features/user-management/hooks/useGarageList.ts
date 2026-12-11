import { useEffect, useState } from 'react';
import { getGarages, type GarageOption } from '../../../lib/api/vrmsConfigApi';

/**
 * Every garage, for the Garage filter and the dialog's Garages block (spec 0050). Loads once per
 * page; null until it lands or when it fails (the filter then lists only No garage).
 */
export function useGarageList() {
  const [garages, setGarages] = useState<GarageOption[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    getGarages().then(
      (list) => {
        if (!cancelled) setGarages(list);
      },
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, []);
  return garages;
}
