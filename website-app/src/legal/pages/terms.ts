import { startDocument } from '../page';
import { termsQuestions } from '../questions';
import { terms } from '../texts/terms';

startDocument(terms, termsQuestions, { policyLink: true });
