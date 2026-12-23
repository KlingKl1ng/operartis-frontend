import { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { FIELDS, usageOf } from '../domain/tools';
import { Marks } from './Overview';
import { Head } from './Parts';
import type { Page } from './shared';

/** Every tool, by the kind of work it plans. */
export function Tools({ t, account }: Page) {
  const usage = useMemo(() => usageOf(account.data.statistics), [account.data.statistics]);
  return (
    <>
      <Head title={t('tools.title')} />
      <div className="fields-of-work">{FIELDS.map((field) => (
        <section key={field} className="block" aria-label={t(`tools.field_${field}`)}>
          <h3>{t(`tools.field_${field}`)}</h3>
          <ul className="tools">
            {account.tools.filter((tool) => tool.field === field).map((tool) => {
              const use = usage.by.get(tool.id);
              return (
                <li key={tool.id}>
                  <a href={tool.href}>
                    <img src={`/assets/sign-in-${tool.drawing}.svg`} alt="" width="600" height="440" loading="lazy" />
                    <strong>{t(`tool.${tool.id}`)}<ArrowRight size={22} aria-hidden="true" /></strong>
                    <span>{t(`tool.${tool.id}_text`)}</span>
                    <small>{use ? t('tools.used', { runs: t.count('run', use.runs), when: use.last ? t.ago(new Date(use.last).toISOString()) : t('page.nothing') }) : account.data.statistics && t('tools.unused')}<Marks t={t} tool={tool} usage={usage} /></small>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      ))}</div>
    </>
  );
}
