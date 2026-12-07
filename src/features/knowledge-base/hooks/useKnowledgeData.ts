import { getCategories, getEntries, getEntry, getEntryUsage, searchEntries, type EntryListParams, type SearchParams, type UsagePeriod, type UsageRange } from '../../../lib/api/knowledgeApi';
import { useLoad } from './useLoad';

const fetchEntries = (key: string) => getEntries(JSON.parse(key) as EntryListParams);
const fetchSearch = (key: string) => searchEntries(JSON.parse(key) as SearchParams);
const fetchCategories = (key: string) => getCategories(key === 'all');
const fetchEntry = (key: string) => getEntry(key);

/** One page of library results (AC-9). A string key, so equal params never refetch. */
export function useEntryList(params: EntryListParams | null) {
  return useLoad(params && JSON.stringify(params), fetchEntries, 'The knowledge base didn’t load.');
}

/** Typed search results; null loads nothing. */
export function useEntrySearch(params: SearchParams | null) {
  return useLoad(params && JSON.stringify(params), fetchSearch, 'The search didn’t load.');
}

/** Active categories, or every category for an editor who asks for inactive ones too. */
export function useCategories(includeInactive = false) {
  return useLoad(includeInactive ? 'all' : 'active', fetchCategories, 'Categories didn’t load.');
}

/** Null loads nothing (the new entry editor). */
export function useEntry(id: string | null) {
  return useLoad(id, fetchEntry, 'This entry didn’t load.');
}

const fetchUsage = (key: string) => {
  const [id, period, from, to] = key.split('|');
  return getEntryUsage(id!, { period: period as UsagePeriod, from: from ?? '', to: to ?? '' });
};

/** The Usage tab's numbers; null loads nothing (the tab isn't open). Keeps the previous period of the same guide on screen while a new one loads. */
export function useEntryUsage(id: string | null, range: UsageRange) {
  return useLoad(id && `${id}|${range.period}|${range.from}|${range.to}`, fetchUsage, 'Usage didn’t load.', {
    keepPrevious: (previous, next) => previous.split('|')[0] === next.split('|')[0],
  });
}
