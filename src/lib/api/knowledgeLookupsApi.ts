import api from './axios';

// Spec 0044, AC-42 and AC-12: the knowledge base's components and search words.

export interface KnowledgeComponent {
  id: string;
  categoryId: string;
  categoryName: string;
  name: string;
  isActive: boolean;
  sortOrder: number;
  entryCount: number;
  updatedAt: string;
}

export interface SynonymGroup {
  id: string;
  words: string[];
  updatedByEmail: string;
  updatedAt: string;
}

const COMPONENTS = '/vrms/knowledge/components';
const SYNONYMS = '/vrms/knowledge/synonyms';

export async function getComponents() {
  return (await api.get<KnowledgeComponent[]>(COMPONENTS)).data;
}

export async function createComponent(categoryId: string, name: string) {
  return (await api.post<KnowledgeComponent>(COMPONENTS, { categoryId, name })).data;
}

export async function updateComponent(
  id: string,
  patch: { name?: string; isActive?: boolean; sortOrder?: number },
  lastUpdatedAt: string,
) {
  return (await api.patch<KnowledgeComponent>(`${COMPONENTS}/${id}`, { ...patch, lastUpdatedAt })).data;
}

export async function getSynonyms() {
  return (await api.get<SynonymGroup[]>(SYNONYMS)).data;
}

export async function createSynonymGroup(words: string[]) {
  return (await api.post<SynonymGroup>(SYNONYMS, { words })).data;
}

export async function updateSynonymGroup(id: string, words: string[], lastUpdatedAt: string) {
  return (await api.patch<SynonymGroup>(`${SYNONYMS}/${id}`, { words, lastUpdatedAt })).data;
}

export async function deleteSynonymGroup(id: string) {
  await api.delete(`${SYNONYMS}/${id}`);
}
