// All articles, for the build. A page imports only its own.
import type { Lang } from '../../site/language';
import type { Module } from '../../site/modules';
import type { ArticleText } from '../article';
import { abcxyzText } from './abcxyz';
import { containerText } from './container';
import { forecastingText } from './forecasting';
import { inventoryText } from './inventory';
import { routingText } from './routing';
import { surgeryText } from './surgery';
import { workforceText } from './workforce';

export const TEXTS: Record<Module, Record<Lang, ArticleText>> = {
  forecasting: forecastingText, inventory: inventoryText, abcxyz: abcxyzText, routing: routingText,
  container: containerText, workforce: workforceText, surgery: surgeryText,
};
