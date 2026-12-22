import { startArticle } from '../article-page';
import { createForecasting } from '../puzzles/forecasting';
import { forecastingText } from '../texts/forecasting';

startArticle('forecasting', forecastingText, createForecasting());
