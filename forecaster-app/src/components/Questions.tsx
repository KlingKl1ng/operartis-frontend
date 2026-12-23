import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import type { Translator } from '../i18n';
import { Ask } from '../../../app-shared/look/ui';

type Question = { text: string; answer: (yes: boolean) => void };
const Questions = createContext<(text: string) => Promise<boolean>>(() => Promise.resolve(false));

/** Asks the user before something that takes a decision away or changes values; resolves to their answer. */
export const useQuestion = () => useContext(Questions);

export function QuestionProvider({ t, children }: { t: Translator; children: ReactNode }) {
  const [question, setQuestion] = useState<Question | null>(null);
  const ask = useCallback((text: string) => new Promise<boolean>((answer) => { setQuestion({ text, answer }); }), []);
  const close = (yes: boolean) => { question?.answer(yes); setQuestion(null); };
  return (
    <Questions.Provider value={ask}>
      {children}
      {question && <Ask title={t('page.notice')} text={question.text} yes={t('page.confirm_ok')} no={t('page.confirm_cancel')} onYes={() => close(true)} onClose={() => close(false)} />}
    </Questions.Provider>
  );
}
