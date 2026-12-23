import { createApi } from '../../../app-shared/api';
import type { Analysis, ServerMapping } from '../domain/types';

// The live site has the backend under an address of its own; locally the dev servers send these paths on to it.
const api = createApi();

export interface Dataset { id: string; name: string; filename: string }
export interface Version {
  id: string;
  created_at: string;
  settings: ServerMapping;
  items: number;
  periods: number;
  sku_col: string;
  cost_col: string;
  first_period: string;
  last_period: string;
  runs?: Array<{ id: string; status: string }>;
}
export interface DatasetDetail extends Dataset { versions: Version[] }
export interface SavedVersion extends Dataset { version: Version }

const TEMPLATE = '/abcxyz/templates/example/download';
export const TEMPLATE_NAME = 'Operartis_ABC_XYZ_Template.xlsx';

async function file(path: string): Promise<Blob> {
  const response = await (window.OperartisApi?.apiFetch ?? fetch)(path);
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.detail || '');
  return response.blob();
}

export const datasets = {
  list: async () => (await api.get<{ datasets: Dataset[] }>('/abcxyz/datasets')).datasets,
  open: (id: string) => api.get<DatasetDetail>(`/abcxyz/datasets/${id}/versions`),
  original: (id: string) => file(`/abcxyz/datasets/${id}/original`),
  rename: (id: string, name: string) => api.patch<unknown>(`/abcxyz/datasets/${id}`, { name }),
  remove: (id: string) => api.delete<unknown>(`/abcxyz/datasets/${id}`),
  saveNew: (content: File, name: string, mapping: ServerMapping) => {
    const form = new FormData();
    form.append('file', content, content.name);
    form.append('name', name);
    form.append('mapping', JSON.stringify(mapping));
    return api.postForm<SavedVersion>('/abcxyz/datasets', form);
  },
  saveVersion: (id: string, mapping: ServerMapping) => api.post<SavedVersion>(`/abcxyz/datasets/${id}/versions`, { mapping }),
};
export const template = () => file(TEMPLATE);
export const analyze = (request: object) => api.post<Analysis>('/abcxyz/analyze', request);
