export type Abc = 'A' | 'B' | 'C';
export type Xyz = 'X' | 'Y' | 'Z';
export type ClassCode = `${Abc}${Xyz}`;

/** Where the classes meet: A and B end at these shares of the value (%), X and Y at these coefficients of variation. */
export interface Limits { a: number; b: number; x: number; y: number }

/** What the server measured for one item. The items come in order of their value, the highest first. */
export interface Measured {
  /** As it stands in the file: text or a number. */
  sku: unknown;
  cost: number;
  demandHistory: number[];
  totalQty: number;
  totalValue: number;
  avgDemand: number;
  /** Coefficient of variation: standard deviation of the demand by its average. */
  cv: number;
  /** Share of the whole value up to and including this item, in percent. */
  cumPct: number;
  /** Share of all items up to and including this one, in percent. */
  itemPct: number;
}
export interface Item extends Measured { class: ClassCode; abc: Abc; xyz: Xyz }

export interface Cell { count: number; value: number; pctCount: number; pctValue: number }
export type Matrix = Record<ClassCode, Cell>;
export interface Summary { totalSkus: number; totalValue: number; topItem: unknown }
export interface Analysis { analysis_data: Item[]; matrix: Matrix; summary: Summary; job_id?: string | null }

/** Columns of the file by their position. */
export interface Mapping { sku: number | null; cost: number | null; data: number[] }
export interface ServerMapping { sku_col: number | null; cost_col: number | null; data_cols: number[] }

export type CellValue = string | number | boolean | null;
export interface Table { headers: string[]; rows: CellValue[][] }

export interface Source extends Table {
  mode: 'template' | 'custom';
  fileName: string;
  file: File;
  mapping: Mapping;
  /** Set once the file is in "My datasets"; `versionId` only while the columns are the saved ones. */
  datasetId?: string;
  datasetName?: string;
  versionId?: string | null;
  savedVersionId?: string;
  savedMapping?: Mapping;
}
