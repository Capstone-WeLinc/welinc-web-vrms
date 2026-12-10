import { useSearchParams } from 'react-router-dom';
import { RepairFormPage } from '../pages/RepairFormPage';
import { NewTicketPage } from './NewTicketPage';
import { usesNewTicketForm } from './newRoute';

/**
 * Spec 0048 (build plan task 2): keeps the existing form at /repairs/new. In development only,
 * /repairs/new?v2=1 shows the three step form on fixtures until task 9 switches over.
 */
export function NewRepairRoute() {
  const [searchParams] = useSearchParams();
  return usesNewTicketForm(searchParams, import.meta.env.DEV) ? <NewTicketPage /> : <RepairFormPage />;
}
