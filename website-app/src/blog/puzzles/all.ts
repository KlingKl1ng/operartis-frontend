import type { Module } from '../../site/modules';
import { createAbcxyz } from './abcxyz';
import { createContainer } from './container';
import { createForecasting } from './forecasting';
import { createInventory } from './inventory';
import type { Puzzle } from './puzzle';
import { createRouting } from './routing';
import { createSurgery } from './surgery';
import { createWorkforce } from './workforce';

export const PUZZLES: Record<Module, () => Puzzle> = {
  forecasting: createForecasting, inventory: createInventory, abcxyz: createAbcxyz, routing: createRouting,
  container: createContainer, workforce: createWorkforce, surgery: createSurgery,
};
