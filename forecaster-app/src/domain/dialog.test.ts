import { describe, expect, test } from 'vitest';
import { translateDialog } from '../i18n/dialog';
import { dialogMessages } from '../i18n/dialogMessages';
import { indexPreviewRows, preparationPreviewCells, previewSearchTerms, searchPreviewRows } from './preview';
import type { PreparationRecord } from './types';

describe('texts of the data window', () => {
  const tr = translateDialog, messages = dialogMessages;
  const cells = preparationPreviewCells, index = indexPreviewRows, search = searchPreviewRows, terms = previewSearchTerms;
  // The words of a row as its reader sees them; its numbers stay as they are.
  const shown = (row: PreparationRecord, locale: string) => cells(row).slice(2).map((cell) => (typeof cell === 'string' ? tr(cell, locale) : cell));

  test('all explicitly translated dialog phrases have Vietnamese and German entries', () => {
    for (const [key, values] of Object.entries(messages)) {
      for (const lang of ['vi', 'de'] as const) {
        expect(values[lang].trim()).toBeTruthy();
        expect((values[lang].match(/\{\d+\}/g) || []).sort(), key + ' placeholders').toStrictEqual((key.match(/\{\d+\}/g) || []).sort());
      }
    }
  });

  test('dynamic status summaries translate every segment and retain counts', () => {
    const summary = '0/271 gaps handled · 271 unresolved · 10 items need review';
    expect(tr(summary, 'vi-VN')).toBe('Đã xử lý 0/271 giá trị thiếu · 271 chưa xử lý · 10 mã hàng cần kiểm tra');
    expect(tr(summary, 'de-DE')).toBe('0/271 Lücken bearbeitet · 271 ungelöst · 10 Artikel müssen geprüft werden');
    expect(tr('All 21 gaps handled · Review confirmed', 'vi-VN')).toBe('Đã xử lý tất cả 21 giá trị thiếu · Đã xác nhận kiểm tra');
    expect(tr('10/10 items need attention', 'de-DE')).toBe('10/10 Artikel erfordern Aufmerksamkeit');
    expect(tr('Exceptions (2)', 'vi-VN')).toBe('Ngoại lệ (2)');
    expect(tr(summary, 'en-US')).toBe(summary);
  });

  test('error details and named actions preserve identifiers, dates and unknown text', () => {
    const error = 'Operating calendar: Every exception must fall within the operating calendar coverage.';
    expect(tr(error, 'de-DE')).toBe('Betriebskalender: Jede Ausnahme muss innerhalb der Kalendergültigkeit liegen.');
    const conflict = 'CAL-001: Sales were recorded on closed dates. Correct the operating calendar or source data: 14/02/2026';
    expect(tr(conflict, 'vi-VN')).toBe('CAL-001: Có doanh số vào ngày đóng cửa. Sửa lịch hoạt động hoặc dữ liệu nguồn: 14/02/2026');
    expect(tr('Actions for Observed', 'vi-VN')).toBe('Thao tác với Observed');
    expect(tr('CAL-001', 'vi-VN')).toBe('CAL-001');
    expect(tr('An unknown server message', 'de-DE')).toBe('An unknown server message');
  });

  test('translated preview states are searchable without changing canonical row data', () => {
    const row = { unique_id: 'CAL-001', ds: '2026-02-14', original: null, prepared: null, missing: true, kind: 'absent_period' };
    const before = JSON.stringify(row);
    for (const [locale, query] of [['vi-VN', 'chua xu ly'], ['de-DE', 'ungelost'], ['en-US', 'unresolved']]) {
      const indexed = index([row], (r) => [...cells(r), ...shown(r, locale)]);
      expect(search(indexed, terms(query))[0]).toBe(row);
      expect(search(indexed, terms('CAL-001 2026-02-14'))[0]).toBe(row);
    }
    const observed = { ...row, original: 144, prepared: 144, missing: false };
    expect(search(index([observed], (r) => shown(r, 'vi-VN')), terms('da ghi nhan'))[0]).toBe(observed);
    expect(JSON.stringify(row)).toBe(before);
  });

  test('intermittent-history counts and warnings translate into Vietnamese and German', () => {
    for (const locale of ['vi-VN', 'de-DE']) {
      for (const text of ['No method suggested', 'History pattern:', 'Why:', 'Warning:',
        '21 of 32 recorded values are zero.',
        'Intermittent activity: recorded zero sales alternate with occasional nonzero sales.',
        'The surrounding values do not tell us whether a missing period had zero sales or unrecorded sales, so no filling method is recommended.',
        'Interpolation or carrying values forward can invent sales; filling with zero can hide unrecorded sales.']) {
        expect(tr(text, locale)).not.toBe(text);
      }
      const counts = tr('21 of 32 recorded values are zero.', locale);
      expect(counts.includes('21') && counts.includes('32')).toBeTruthy();
    }
  });

  test('unusual values read the same in the list, the preview and the search', () => {
    expect(tr('8 found · 1 set aside', 'vi-VN')).toBe('Tìm thấy 8 · 1 đã loại ra');
    expect(tr('8 found · 1 set aside', 'de-DE')).toBe('8 gefunden · 1 ausgeklammert');
    expect(tr('5 unusual', 'de-DE')).toBe('5 ungewöhnlich');
    const kept = { unique_id: 'SKU-015', ds: '2023-07-01', original: 10, prepared: 10, missing: false, method: null, unusual: 'low', usual_level: 1007.5 };
    const aside = { ...kept, prepared: 1007.5, method: 'level', set_aside: true };
    expect(cells(kept)[4]).toBe('Unusual · kept');
    expect(cells(aside)[4]).toBe('Value set aside · usual level');
    expect(cells(aside)[2]).toBe(10);
    expect(cells(aside)[3]).toBe(1007.5);
    expect(tr(cells(kept)[4], 'vi-VN')).toBe('Bất thường · giữ lại');
    expect(tr(cells(aside)[4], 'de-DE')).toBe('Ausgeklammert · übliches Niveau');
    // A closed day keeps its own wording, flagged or not.
    expect(cells({ ...kept, closed: true })[4]).toBe('Closed');
    const indexed = index([kept, aside], (r) => [...cells(r), ...shown(r, 'de-DE')]);
    expect(search(indexed, terms('ausgeklammert'))).toStrictEqual([aside]);
    expect(search(indexed, terms('unusual'))).toStrictEqual([kept]);
  });

  test('the section status and the server messages read in Vietnamese and German', () => {
    expect(tr('2 of 3 columns used · Planned periods: 6', 'vi-VN')).toBe('Dùng 2 trong 3 cột · Số kỳ có kế hoạch: 6');
    expect(tr('2 of 3 columns used · Planned periods: 6', 'de-DE')).toBe('2 von 3 Spalten verwendet · Geplante Perioden: 6');
    expect(tr('4 rows without a quantity may be plans', 'de-DE')).toBe('4 Zeilen ohne Menge könnten Pläne sein');
    expect(tr('None: last level kept', 'de-DE')).toBe('Keiner: letztes Niveau bleibt');
    expect(tr('Driver Price is an event: use 1 for a period with the event and 0 or empty for one without.', 'vi-VN')).toBe('Nhân tố Price là sự kiện: dùng 1 cho kỳ có sự kiện và 0 hoặc để trống cho kỳ không có.');
    expect(tr('Driver Note must be numeric.', 'de-DE')).toBe('Der Treiber Note muss numerisch sein.');
    for (const key of Object.keys(messages)) expect(!/ràng buộc/i.test(messages[key].vi), key).toBeTruthy();
  });

  test('what the server says about groups names the same column and line in every language', () => {
    const said = {
      'Cola has more than one value in the column Group: Cold and Warm. A line belongs to one group.': ['Cola', 'Group', 'Cold', 'Warm'],
      'The ratio Yield needs Input, which is not in the column Figure.': ['Yield', 'Input', 'Figure'],
      'The ratio Yield needs Input, which is not among the lines of the file.': ['Yield', 'Input'],
      'The subtotal All adds up different things: Good, Input.': ['All', 'Good, Input'],
      'Groups cover one run, so a file with groups can have at most 100 lines.': ['100'],
      'The column Region is already used for the lines, their dates or their values.': ['Region'],
      'Every line of the file is a subtotal.': [],
    };
    for (const [message, names] of Object.entries(said)) for (const locale of ['vi-VN', 'de-DE']) {
      const text = translateDialog(message, locale);
      expect(text, message).not.toBe(message);
      for (const name of names) expect(text, message).toContain(name);
      expect(text).not.toMatch(/\{\d\}/);
    }
  });

  test('the texts on amounts are in Vietnamese and German', () => {
    for (const text of ['Amount (0 = none)', 'None: 0 assumed',
      'Use Amount for a number where 0 means none, such as promotion spend or a discount. Use Level for a value that is always there, such as a price: as an amount it would drop to 0 after the plan.',
      'To give the plan, add rows after the last sale of each item: the date and the driver values, with the quantity left empty. Where there is no plan, the forecast takes events and amounts as 0 and keeps the last level.']) {
      expect(tr(text, 'vi'), text).not.toBe(text);
      expect(tr(text, 'de'), text).not.toBe(text);
    }
    expect(tr('Amount (0 = none)', 'de')).toBe('Betrag (0 = keiner)');
  });
});
