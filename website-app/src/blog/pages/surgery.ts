import { startArticle } from '../article-page';
import { createSurgery } from '../puzzles/surgery';
import { surgeryText } from '../texts/surgery';

startArticle('surgery', surgeryText, createSurgery());
