import { startArticle } from '../article-page';
import { createInventory } from '../puzzles/inventory';
import { inventoryText } from '../texts/inventory';

startArticle('inventory', inventoryText, createInventory());
