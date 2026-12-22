import { startLegalPage } from '../page';
import { renderCompany, renderRemaining } from '../render';
import { imprint } from '../texts/imprint';

startLegalPage(imprint, (lang) => ({ top: renderCompany(imprint[lang]), text: renderRemaining(imprint[lang]) }));
