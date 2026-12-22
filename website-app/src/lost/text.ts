// Texts of the page for addresses that do not exist. English is in 404.html, its translations are here under the same key.
import type { Lang, MarkupText } from '../site/language';

export const lostTitle: Record<Lang, string> = {
  en: 'Operartis | Page not found',
  vi: 'Operartis | Không tìm thấy trang',
  de: 'Operartis | Seite nicht gefunden',
};

const vi = {
  'l.pages': 'Các trang',
  'lost.h': 'Điểm dừng này không nằm trên tuyến.',
  'lost.p': 'Không có trang nào ở địa chỉ này. Trang có thể đã được chuyển đi, hoặc liên kết bị gõ sai. Từ đây bạn có thể đi tiếp đến:',
  'lost.here': 'Bạn đang ở đây',
  'lost.home': 'Trang chủ',
};

const de: Record<keyof typeof vi, string> = {
  'l.pages': 'Seiten',
  'lost.h': 'Dieser Halt liegt nicht auf unserer Route.',
  'lost.p': 'Unter dieser Adresse gibt es keine Seite. Vielleicht ist sie umgezogen, oder der Link enthält einen Tippfehler. Von hier aus geht es weiter zu:',
  'lost.here': 'Sie sind hier',
  'lost.home': 'Startseite',
};

export const lostMarkup: MarkupText<keyof typeof vi> = { vi, de };
