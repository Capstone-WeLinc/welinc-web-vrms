import { Banknote, CircleCheck, ClipboardList, Clock, Store, Truck, Users, Wrench, type LucideIcon } from 'lucide-react';

export const REPORT_ICONS: Record<string, LucideIcon> = {
  'active-repairs': Truck,
  'overdue-tickets': Clock,
  'repair-tickets': ClipboardList,
  'completed-repairs': CircleCheck,
  'repairs-per-vehicle': Wrench,
  'repair-costs': Banknote,
  'outsourced-repairs': Store,
  'mechanic-workload': Users,
};
