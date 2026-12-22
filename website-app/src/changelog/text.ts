// Texts of the changelog page. English for the markup is in changelog.html, its translations are at the end of this file
// under the same data-t key. The releases themselves are in changelog-data.js in the frontend root.
import type { Lang, MarkupText } from '../site/language';
import type { ChangeType, Kind } from './releases';

export interface ChangelogText {
  title: string;
  /** The board's names for a screen reader. */
  only: string;
  line: string;
  since: (day: string) => string;
  kinds: Record<Kind, string>;
  types: Record<ChangeType, { name: string; meaning: string }>;
  check: string;
  all: (updates: number, api: number) => string;
  allSince: (updates: number, api: number, day: string) => string;
  one: (name: string, updates: number) => string;
  oneSince: (name: string, updates: number, day: string) => string;
  toCheck: (updates: number) => string;
  none: string;
  about: string;
  docs: string;
}

const s = (count: number) => (count === 1 ? '' : 's');

export const changelogText: Record<Lang, ChangelogText> = {
  en: {
    title: 'Operartis | Changelog',
    only: 'Show only',
    line: 'Show updates since',
    since: (day) => `Since ${day}`,
    kinds: { new: 'New', improved: 'Improved', fixed: 'Fixed' },
    types: {
      added: { name: 'Added', meaning: 'A new field, value or endpoint. Existing integrations keep working.' },
      changed: { name: 'Changed', meaning: 'An existing field behaves differently. Check your integration.' },
      deprecated: { name: 'Deprecated', meaning: 'Still works, but will be removed on the date given.' },
      removed: { name: 'Removed', meaning: 'No longer available.' },
    },
    check: 'API change to check',
    all: (updates, api) => `${updates} product update${s(updates)} so far, and ${api} to the API.`,
    allSince: (updates, api, day) => `${updates || 'No'} product update${s(updates)} since ${day}, and ${api || 'none'} to the API.`,
    one: (name, updates) => `${name}: ${updates} update${s(updates)} so far.`,
    oneSince: (name, updates, day) => `${name}: ${updates || 'no'} update${s(updates)} since ${day}.`,
    toCheck: (updates) => (updates === 1 ? '1 of them asks you to check your integration.' : `${updates} of them ask you to check your integration.`),
    none: 'Nothing here. Pull the line further back, or show everything.',
    about: 'The customer API is versioned under `/api/v1` and currently covers the ML Forecaster. Every change to it is listed here.',
    docs: 'Read the API documentation',
  },
  vi: {
    title: 'Operartis | Nhật ký cập nhật',
    only: 'Chỉ hiển thị',
    line: 'Hiển thị cập nhật từ ngày',
    since: (day) => `Từ ${day}`,
    kinds: { new: 'Mới', improved: 'Cải tiến', fixed: 'Sửa lỗi' },
    types: {
      added: { name: 'Thêm mới', meaning: 'Một trường, giá trị hoặc điểm cuối mới. Tích hợp hiện có vẫn hoạt động.' },
      changed: { name: 'Thay đổi', meaning: 'Một trường hiện có hoạt động khác đi. Hãy kiểm tra tích hợp của bạn.' },
      deprecated: { name: 'Sắp ngừng', meaning: 'Vẫn hoạt động, nhưng sẽ bị gỡ bỏ vào ngày đã nêu.' },
      removed: { name: 'Đã gỡ bỏ', meaning: 'Không còn khả dụng.' },
    },
    check: 'Thay đổi API cần kiểm tra',
    all: (updates, api) => `Đến nay có ${updates} cập nhật sản phẩm và ${api} cập nhật API.`,
    allSince: (updates, api, day) => `Từ ${day} có ${updates} cập nhật sản phẩm và ${api} cập nhật API.`,
    one: (name, updates) => `${name}: đến nay có ${updates} cập nhật.`,
    oneSince: (name, updates, day) => `${name}: ${updates ? `có ${updates} cập nhật` : 'chưa có cập nhật nào'} từ ${day}.`,
    toCheck: (updates) => `Trong đó ${updates} cập nhật cần bạn kiểm tra lại tích hợp.`,
    none: 'Chưa có gì ở đây. Hãy kéo vạch lùi lại, hoặc hiện tất cả.',
    about: 'API dành cho khách hàng được đánh phiên bản dưới `/api/v1` và hiện dành cho Dự Báo Học Máy. Mọi thay đổi đều được liệt kê tại đây.',
    docs: 'Đọc tài liệu API',
  },
  de: {
    title: 'Operartis | Änderungsprotokoll',
    only: 'Nur anzeigen',
    line: 'Updates anzeigen seit',
    since: (day) => `Seit ${day}`,
    kinds: { new: 'Neu', improved: 'Verbessert', fixed: 'Behoben' },
    types: {
      added: { name: 'Hinzugefügt', meaning: 'Ein neues Feld, ein neuer Wert oder Endpunkt. Bestehende Integrationen funktionieren weiter.' },
      changed: { name: 'Geändert', meaning: 'Ein bestehendes Feld verhält sich anders. Prüfen Sie Ihre Integration.' },
      deprecated: { name: 'Veraltet', meaning: 'Funktioniert noch, wird aber zum genannten Datum entfernt.' },
      removed: { name: 'Entfernt', meaning: 'Nicht mehr verfügbar.' },
    },
    check: 'API-Änderung zum Prüfen',
    all: (updates, api) => `Bisher ${updates} Produkt-Update${s(updates)} und ${api} für die API.`,
    allSince: (updates, api, day) => `${updates || 'Kein'} Produkt-Update${s(updates || 1)} seit ${day} und ${api || 'keins'} für die API.`,
    one: (name, updates) => `${name}: bisher ${updates} Update${s(updates)}.`,
    oneSince: (name, updates, day) => `${name}: ${updates || 'kein'} Update${s(updates || 1)} seit ${day}.`,
    toCheck: (updates) => (updates === 1 ? 'Bei 1 davon sollten Sie Ihre Integration prüfen.' : `Bei ${updates} davon sollten Sie Ihre Integration prüfen.`),
    none: 'Hier ist nichts. Ziehen Sie die Linie weiter zurück oder zeigen Sie alles.',
    about: 'Die Kunden-API ist unter `/api/v1` versioniert und umfasst derzeit die ML-Prognose. Jede Änderung steht hier.',
    docs: 'Zur API-Dokumentation',
  },
};

const vi = {
  'log.h': 'Có gì mới từ lần bạn ghé trước?',
  'log.p': 'Nhật ký cập nhật của Operartis: mọi tính năng mới, cải tiến và sửa lỗi. Kéo vạch đến lần ghé trước của bạn, hoặc chọn một mô-đun.',
  'log.read': 'Đọc các cập nhật này',
  'log.reset': 'Hiện tất cả',
  'log.ask': 'Có câu hỏi về một bản cập nhật?',
  'log.write': 'Liên hệ với chúng tôi',
};

const de: Record<keyof typeof vi, string> = {
  'log.h': 'Was ist neu seit dem letzten Mal?',
  'log.p': 'Das Änderungsprotokoll von Operartis: jede neue Funktion, Verbesserung und Korrektur. Ziehen Sie die Linie zu Ihrem letzten Besuch oder wählen Sie ein Modul.',
  'log.read': 'Diese Updates lesen',
  'log.reset': 'Alles zeigen',
  'log.ask': 'Fragen zu einem Update?',
  'log.write': 'Kontakt aufnehmen',
};

export const changelogMarkup: MarkupText<keyof typeof vi> = { vi, de };
