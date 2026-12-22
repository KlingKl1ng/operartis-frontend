// Texts that every page of the website shares: menu, closing section, footer, sign-in and theme button.
// English for the markup is in partials/*.html; its translations are here under the same data-t or data-l key.
import type { Lang, MarkupText } from './language';

interface SiteText {
  signIn: string;
  dashboard: string;
  theme: Record<OperartisThemeMode, string>;
}

export const siteText: Record<Lang, SiteText> = {
  en: {
    signIn: 'Sign in',
    dashboard: 'Dashboard',
    theme: { system: 'Theme: as on your device', light: 'Theme: light', dark: 'Theme: dark' },
  },
  vi: {
    signIn: 'Đăng nhập',
    dashboard: 'Bảng điều khiển',
    theme: { system: 'Giao diện: theo thiết bị', light: 'Giao diện: sáng', dark: 'Giao diện: tối' },
  },
  de: {
    signIn: 'Anmelden',
    dashboard: 'Dashboard',
    theme: { system: 'Darstellung: wie auf Ihrem Gerät', light: 'Darstellung: hell', dark: 'Darstellung: dunkel' },
  },
};

const vi = {
  'l.main': 'Menu chính',
  'l.lang': 'Ngôn ngữ',
  'l.foot': 'Cuối trang',
  'nav.platform': 'Nền tảng',
  'nav.solutions': 'Giải pháp',
  'nav.about': 'Về chúng tôi',
  demo: 'Đặt lịch demo',
  'end.h': 'Xem với chính dữ liệu của bạn.',
  'foot.p': 'Một nền tảng biến dữ liệu của bạn thành kế hoạch thực thi được, từ nhu cầu và tồn kho đến tuyến giao hàng, nhân sự và phòng mổ.',
  'foot.platform': 'Tất cả mô-đun',
  'foot.why': 'Vì sao cần APS',
  'foot.contact': 'Liên hệ',
  'foot.log': 'Nhật ký cập nhật',
  'foot.api': 'Tài liệu API',
  'foot.privacy': 'Chính sách bảo mật',
  'foot.imprint': 'Thông tin pháp lý',
  'foot.terms': 'Điều khoản dịch vụ',
  'foot.rights': 'Bảo lưu mọi quyền.',
};

const de: Record<keyof typeof vi, string> = {
  'l.main': 'Hauptmenü',
  'l.lang': 'Sprache',
  'l.foot': 'Fußzeile',
  'nav.platform': 'Plattform',
  'nav.solutions': 'Lösungen',
  'nav.about': 'Über uns',
  demo: 'Demo buchen',
  'end.h': 'Sehen Sie es mit Ihren eigenen Daten.',
  'foot.p': 'Eine Plattform, die Ihre Daten in umsetzbare Pläne verwandelt, von Bedarf und Bestand bis zu Touren, Personal und OP-Sälen.',
  'foot.platform': 'Alle Module',
  'foot.why': 'Warum APS',
  'foot.contact': 'Kontakt',
  'foot.log': 'Änderungen',
  'foot.api': 'API-Dokumentation',
  'foot.privacy': 'Datenschutz',
  'foot.imprint': 'Impressum',
  'foot.terms': 'Nutzungsbedingungen',
  'foot.rights': 'Alle Rechte vorbehalten.',
};

export const siteMarkup: MarkupText<keyof typeof vi> = { vi, de };
