// All legal pages, for the build. Each page itself loads only its own text (see pages/).
import { privacyQuestions, termsQuestions } from './questions';
import { renderCompany, renderDocument, renderQuestions, renderRemaining } from './render';
import { imprint } from './texts/imprint';
import { privacy } from './texts/privacy';
import { terms } from './texts/terms';

export const LEGAL: Record<string, { top: () => string; text: () => string }> = {
  'privacy.html': { top: () => renderQuestions(privacy.en, privacyQuestions.en, 0, 'en'), text: () => renderDocument(privacy.en, privacyQuestions.en) },
  'terms.html': { top: () => renderQuestions(terms.en, termsQuestions.en, 0, 'en'), text: () => renderDocument(terms.en, termsQuestions.en, { policyLink: true }) },
  'imprint.html': { top: () => renderCompany(imprint.en), text: () => renderRemaining(imprint.en) },
};
