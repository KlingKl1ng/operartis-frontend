import { useState } from 'react';
import { Drawer } from '../../../app-shared/look/ui';
import { requests } from '../api/client';
import type { Notice } from '../api/types';
import { firstWords, focusOf } from '../domain/notices';
import { at } from '../domain/route';
import { noticeWords } from './notice';
import { Loaded, When } from './Parts';
import type { Page } from './shared';

/** The latest messages, from the bell in the head. */
export function Bell({ t, account, go, tell, onClose }: Page & { onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const read = async (ids: string[], all = false) => {
    setBusy(true);
    tell('');
    try {
      await requests.markRead(ids, all);
      await account.reload(['notices']);
      if (all) tell(t('bell.all_read'));
    } catch (error) { tell(t.error(error, 'bell.not_marked'), true); }
    setBusy(false);
  };
  const show = (notice: Notice) => {
    onClose();
    go(at('notifications', focusOf(notice)));
    if (!notice.read_at) void read([notice.id]);
  };
  return (
    <Drawer title={t('bell.title')} closeLabel={t('page.close')} onClose={onClose}>
      <Loaded t={t} account={account} part="notices">{({ notifications, unread_count }) => (
        <>
          <div className="acts bell-acts">
            <button type="button" className="plain" disabled={busy || !unread_count} onClick={() => read([], true)}>{t('bell.read_all')}</button>
            <button type="button" className="plain" onClick={() => { onClose(); go(at('notifications', { filter: 'system' })); }}>{t('bell.all')}</button>
          </div>
          {!notifications.length && <p className="none">{t('bell.none')}</p>}
          <ul className="bell">
            {notifications.map((notice) => {
              const { title, text } = noticeWords(t, notice);
              return (
                <li key={notice.id} className={notice.read_at ? '' : 'is-new'}>
                  <h3>{title}{!notice.read_at && <span className="sr"> ({t('bell.new')})</span>}</h3>
                  {text && <p>{firstWords(text)}</p>}
                  <div className="acts">
                    <small><When t={t} at={notice.created_at} /></small>
                    <button type="button" className="plain" onClick={() => show(notice)}>{t('bell.show')}</button>
                    {!notice.read_at && <button type="button" className="plain" disabled={busy} onClick={() => read([notice.id])}>{t('bell.read')}</button>}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}</Loaded>
    </Drawer>
  );
}
