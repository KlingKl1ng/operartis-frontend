// Texts of the API page. English for the markup is in api-docs.html, its translations are at the end of this file under
// the same data-t or data-l key. Names and descriptions of the APIs are in operartis-api-catalog.js in the frontend root.
import type { Lang, MarkupText } from '../site/language';
import type { Item, Stage } from './run';

export interface ApiText {
  title: string;
  items: Record<Item, string>;
  stages: Record<Stage, { name: string; what: string }>;
  /** The sentence under the chart, per stage. */
  sent: (item: string) => string;
  tested: (off: string) => string;
  forecast: (item: string) => string;
  sold: string;
  testForecast: string;
  planned: string;
  base: string;
  version: string;
  lastChange: string;
  changes: string;
  guide: string;
  guides: string;
  signIn: string;
  copy: string;
  copied: string;
}

export const apiText: Record<Lang, ApiText> = {
  en: {
    title: 'Operartis | API documentation',
    items: { jackets: 'Winter jackets', coffee: 'Coffee', cream: 'Sun cream' },
    stages: {
      send: { name: 'Send', what: 'Your system posts the sales so far.' },
      test: { name: 'Wait', what: 'The job runs and tests its models on your own past.' },
      read: { name: 'Read', what: 'Your system collects the forecast.' },
    },
    sent: (item) => `${item}: four years of sales, 48 figures in one request.`,
    tested: (off) => `Tested on the last twelve months, the forecasts were ${off}% off.`,
    forecast: (item) => `${item}: the next six months.`,
    sold: 'Sold',
    testForecast: 'Test forecast',
    planned: 'Forecast',
    base: 'Address',
    version: 'Version',
    lastChange: 'Last change',
    changes: 'See what changed',
    guide: 'Open the guide',
    guides: 'Open the full guides',
    signIn: 'Sign in to read the guides',
    copy: 'Copy',
    copied: 'Copied',
  },
  vi: {
    title: 'Operartis | Tài liệu API',
    items: { jackets: 'Áo khoác mùa đông', coffee: 'Cà phê', cream: 'Kem chống nắng' },
    stages: {
      send: { name: 'Gửi', what: 'Hệ thống của bạn gửi số bán đến nay.' },
      test: { name: 'Chờ', what: 'Tác vụ chạy và thử các mô hình trên chính quá khứ của bạn.' },
      read: { name: 'Đọc', what: 'Hệ thống của bạn lấy dự báo về.' },
    },
    sent: (item) => `${item}: bốn năm bán hàng, 48 con số trong một yêu cầu.`,
    tested: (off) => `Thử trên mười hai tháng gần nhất, dự báo lệch ${off}%.`,
    forecast: (item) => `${item}: sáu tháng tới.`,
    sold: 'Đã bán',
    testForecast: 'Dự báo thử',
    planned: 'Dự báo',
    base: 'Địa chỉ',
    version: 'Phiên bản',
    lastChange: 'Thay đổi gần nhất',
    changes: 'Xem những gì đã thay đổi',
    guide: 'Mở hướng dẫn',
    guides: 'Mở hướng dẫn đầy đủ',
    signIn: 'Đăng nhập để đọc hướng dẫn',
    copy: 'Sao chép',
    copied: 'Đã chép',
  },
  de: {
    title: 'Operartis | API-Dokumentation',
    items: { jackets: 'Winterjacken', coffee: 'Kaffee', cream: 'Sonnencreme' },
    stages: {
      send: { name: 'Senden', what: 'Ihr System schickt die bisherigen Verkäufe.' },
      test: { name: 'Warten', what: 'Der Auftrag läuft und testet seine Modelle an Ihrer eigenen Vergangenheit.' },
      read: { name: 'Lesen', what: 'Ihr System holt die Prognose ab.' },
    },
    sent: (item) => `${item}: vier Jahre Verkäufe, 48 Zahlen in einer Anfrage.`,
    tested: (off) => `An den letzten zwölf Monaten getestet, lagen die Prognosen ${off} % daneben.`,
    forecast: (item) => `${item}: die nächsten sechs Monate.`,
    sold: 'Verkauft',
    testForecast: 'Testprognose',
    planned: 'Prognose',
    base: 'Adresse',
    version: 'Version',
    lastChange: 'Letzte Änderung',
    changes: 'Was sich geändert hat',
    guide: 'Anleitung öffnen',
    guides: 'Vollständige Anleitungen öffnen',
    signIn: 'Anmelden und Anleitungen lesen',
    copy: 'Kopieren',
    copied: 'Kopiert',
  },
};

const vi = {
  'api.h': 'Gửi số bán. Nhận dự báo.',
  'api.p': 'API của Operartis nối hệ thống của bạn với các mô-đun Operartis. Số liệu của bạn gửi đi, kết quả trả về, không cần ai chép tay.',
  'api.first': 'Xem yêu cầu đầu tiên',
  'l.item': 'Mặt hàng',
  'l.stage': 'Các bước của một tác vụ',
  'api.note': 'Số bán là ví dụ do chúng tôi đặt ra. Kết quả thử và dự báo là những gì công cụ dự báo của chúng tôi thật sự trả về vào ngày 22 tháng 12 năm 2026.',
  'start.h': 'Yêu cầu đầu tiên của bạn',
  'start.p': 'Bạn cần một tài khoản Operartis và một khóa API. Phần còn lại là một dòng lệnh.',
  'start.1': 'Tạo khóa API',
  'start.1p': 'Trong bảng điều khiển, mục Bảo mật → Khóa API. Khóa chỉ hiện một lần: hãy lưu trong trình quản lý bí mật, không bao giờ đặt trong ứng dụng trình duyệt.',
  'start.2': 'Gửi dữ liệu',
  'start.2p': 'Gửi JSON hoặc tải lên tệp CSV, Excel tới API của mô-đun. Tác vụ được xếp hàng và mã tác vụ được trả về ngay.',
  'start.3': 'Đọc kết quả',
  'start.3p': 'Kiểm tra tác vụ cho đến khi hoàn tất, rồi đọc kết quả dạng JSON hoặc tải về dưới dạng tệp.',
  'start.note': 'Gửi tác vụ JSON mẫu trong hướng dẫn đầy đủ. Hãy giữ khóa trong biến môi trường.',
  'list.h': 'Các API hiện có',
  'list.p': 'Mọi địa chỉ bắt đầu bằng phiên bản API. Trong một phiên bản, API chỉ được bổ sung, và mọi thay đổi đều có trong nhật ký thay đổi API.',
  'guide.h': 'Phần còn lại nằm trong hướng dẫn',
  'guide.p': 'Hướng dẫn đầy đủ, tệp mẫu và khóa API của bạn nằm trong bảng điều khiển Operartis.',
  'guide.1': 'Mọi trường, giá trị và giới hạn',
  'guide.2': 'Cách đọc kết quả',
  'guide.3': 'Các lỗi và cách xử lý',
  'guide.4': 'Ví dụ bằng curl và Python',
  'guide.5': 'Tệp mẫu để bắt đầu',
  'ask.h': 'Có câu hỏi về API?',
  'ask.write': 'Liên hệ với chúng tôi',
};

const de: Record<keyof typeof vi, string> = {
  'api.h': 'Verkäufe senden. Prognose erhalten.',
  'api.p': 'Die Operartis-API verbindet Ihre eigenen Systeme mit den Modulen von Operartis. Ihre Zahlen gehen hinein, die Ergebnisse kommen zurück, ohne dass jemand sie abtippt.',
  'api.first': 'Die erste Anfrage ansehen',
  'l.item': 'Artikel',
  'l.stage': 'Schritte eines Auftrags',
  'api.note': 'Die Verkäufe sind erfunden. Test und Prognose sind das, was unser Prognosemodul am 22. Dezember 2026 tatsächlich dafür geliefert hat.',
  'start.h': 'Ihre erste Anfrage',
  'start.p': 'Sie brauchen ein Konto bei Operartis und einen API-Schlüssel. Der Rest ist ein Befehl.',
  'start.1': 'API-Schlüssel erstellen',
  'start.1p': 'Im Dashboard unter Sicherheit → API-Schlüssel. Der Schlüssel wird einmal angezeigt: Bewahren Sie ihn in einem Secret-Manager auf, nie in einer Browser-App.',
  'start.2': 'Daten senden',
  'start.2p': 'JSON an die API des Moduls senden oder eine CSV- oder Excel-Datei hochladen. Der Auftrag wird eingereiht, seine ID kommt sofort zurück.',
  'start.3': 'Ergebnisse lesen',
  'start.3p': 'Den Auftrag abfragen, bis er abgeschlossen ist, dann die Ergebnisse als JSON lesen oder als Datei herunterladen.',
  'start.note': 'Sendet den JSON-Beispielauftrag aus der vollständigen Anleitung. Halten Sie den Schlüssel in einer Umgebungsvariable.',
  'list.h': 'Verfügbare APIs',
  'list.p': 'Jede Adresse beginnt mit der API-Version. Innerhalb einer Version wächst eine API nur, und jede Änderung steht in den API-Änderungen.',
  'guide.h': 'Alles Weitere steht in der Anleitung',
  'guide.p': 'Die vollständigen Anleitungen, die Beispieldateien und Ihre API-Schlüssel finden Sie in Ihrem Operartis-Dashboard.',
  'guide.1': 'Jedes Feld, jeder Wert und jede Grenze',
  'guide.2': 'Wie Sie die Ergebnisse lesen',
  'guide.3': 'Fehler und was zu tun ist',
  'guide.4': 'Beispiele mit curl und Python',
  'guide.5': 'Beispieldateien für den Einstieg',
  'ask.h': 'Fragen zur API?',
  'ask.write': 'Kontakt aufnehmen',
};

export const apiMarkup: MarkupText<keyof typeof vi> = { vi, de };
