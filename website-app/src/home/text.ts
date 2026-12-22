// Texts of the home page. English for the markup is in index.html, its translations are at the end of this file
// under the same data-t or data-l key. The build stops if a translation is missing.
import type { Lang, MarkupText } from '../site/language';
import type { Change } from './planner';
import type { ProblemKey } from './problems/problem';

/** A message on the board: the news in bold, then the details. */
type Message = [news: string, details: string];

export interface HomeText {
  title: string;
  problems: Record<ProblemKey, { name: string; question: string; unit: string }>;
  mixAgain: string;
  /** Early, late and night shift, one letter each. */
  shiftLetters: string;
  board: {
    /** Heading, three vans, heading, three theatres, four people. */
    rows: [string, string, string, string, string, string, string, string, string, string, string, string];
    nextDay: string;
    load: string;
    operation: string;
    urgentCase: string;
    earlyShift: string;
    lateShift: string;
    dayShift: string;
    stop: string;
    to: string;
    ready: (stops: number, back: string) => Message;
    again: string;
    solved: {
      van: (stops: number, back: string) => string;
      more: (stops: number, back: string) => string;
      ill: () => string;
      urgent: (theatre: number, moved?: string) => string;
    };
    broken: Record<Change, (stops: number) => Message>;
  };
}

export const homeText: Record<Lang, HomeText> = {
  en: {
    title: 'Operartis | Operations Planning and Optimization Platform',
    problems: {
      routes: { name: 'Routes', question: 'Which van goes where', unit: 'distance, first plan = 100' },
      roster: { name: 'Roster', question: 'Who works which shift', unit: 'broken rules' },
      loading: { name: 'Loading', question: 'What goes in, and where', unit: 'empty space, percent' },
      theatres: { name: 'Theatres', question: 'Which operation, room and day', unit: 'hours of overtime' },
      stock: { name: 'Stock', question: 'When to reorder, how much', unit: 'days without stock' },
    },
    mixAgain: 'Mix it up again',
    shiftLetters: 'ELN',
    board: {
      rows: ['Movement', 'Van 1', 'Van 2', 'Van 3', 'Schedules', 'Theatre 1', 'Theatre 2', 'Theatre 3', 'Anna', 'Ben', 'Clara', 'David'],
      nextDay: 'Next day', load: 'Load', operation: 'Case', urgentCase: 'Urgent case',
      earlyShift: 'Early shift', lateShift: 'Late shift', dayShift: 'Day shift', stop: 'Stop', to: 'to',
      ready: (stops, back) => ['Tomorrow is planned.', `${stops} deliveries, 9 operations, 3 shifts. The last van is back at ${back}.`],
      again: 'Planned again.',
      solved: {
        van: (stops, back) => `Two vans serve all ${stops} stops. The last one is back at ${back}.`,
        more: (stops, back) => `All ${stops} deliveries are on a route. The last van is back at ${back}.`,
        ill: () => 'David takes the late shift. Nobody else changes.',
        urgent: (theatre, moved) => `The urgent case gets Theatre ${theatre} tomorrow. ${moved ? `${moved} moves to the next day, all other patients keep their date.` : 'All other patients keep their date.'}`,
      },
      broken: {
        van: (stops) => ['Van 2 is in the workshop.', `${stops} stops have no van.`],
        ill: () => ['Ben is ill.', 'The late shift is open.'],
        urgent: () => ['An urgent operation comes in.', 'It has no theatre yet.'],
        more: () => ['Four orders come in late.', 'They are on no route yet.'],
      },
    },
  },
  vi: {
    title: 'Operartis | Nền Tảng Hoạch Định và Tối Ưu Hóa Vận Hành',
    problems: {
      routes: { name: 'Tuyến giao hàng', question: 'Xe nào đi đâu', unit: 'quãng đường, kế hoạch đầu = 100' },
      roster: { name: 'Lịch trực', question: 'Ai làm ca nào', unit: 'quy tắc bị vi phạm' },
      loading: { name: 'Xếp hàng', question: 'Xếp gì, ở đâu', unit: 'chỗ trống, phần trăm' },
      theatres: { name: 'Phòng mổ', question: 'Ca mổ nào, phòng và ngày nào', unit: 'giờ mổ quá giờ' },
      stock: { name: 'Tồn kho', question: 'Khi nào đặt, đặt bao nhiêu', unit: 'ngày hết hàng' },
    },
    mixAgain: 'Xáo trộn lại',
    shiftLetters: 'SCĐ',
    board: {
      rows: ['Vận chuyển', 'Xe 1', 'Xe 2', 'Xe 3', 'Lịch làm việc', 'Phòng mổ 1', 'Phòng mổ 2', 'Phòng mổ 3', 'An', 'Bình', 'Chi', 'Dũng'],
      nextDay: 'Ngày kế tiếp', load: 'Xếp', operation: 'Ca', urgentCase: 'Ca khẩn',
      earlyShift: 'Ca sáng', lateShift: 'Ca chiều', dayShift: 'Ca hành chính', stop: 'Điểm', to: 'đến',
      ready: (stops, back) => ['Ngày mai đã có kế hoạch.', `${stops} điểm giao, 9 ca mổ, 3 ca trực. Xe cuối về lúc ${back}.`],
      again: 'Đã lập lại kế hoạch.',
      solved: {
        van: (stops, back) => `Hai xe phục vụ đủ ${stops} điểm. Xe cuối về lúc ${back}.`,
        more: (stops, back) => `Cả ${stops} đơn đều đã vào tuyến. Xe cuối về lúc ${back}.`,
        ill: () => 'Dũng nhận ca chiều. Không ai khác phải đổi ca.',
        urgent: (theatre, moved) => `Ca khẩn được mổ ngày mai ở phòng mổ ${theatre}. ${moved ? `${moved} chuyển sang ngày kế tiếp, các bệnh nhân khác giữ nguyên ngày mổ.` : 'Các bệnh nhân khác giữ nguyên ngày mổ.'}`,
      },
      broken: {
        van: (stops) => ['Xe 2 phải vào xưởng.', `${stops} điểm giao không có xe.`],
        ill: () => ['Bình bị ốm.', 'Ca chiều chưa có người.'],
        urgent: () => ['Có một ca mổ khẩn.', 'Ca này chưa có phòng mổ.'],
        more: () => ['Bốn đơn hàng đến muộn.', 'Các đơn này chưa có trong tuyến nào.'],
      },
    },
  },
  de: {
    title: 'Operartis | Plattform für operative Planung und Optimierung',
    problems: {
      routes: { name: 'Touren', question: 'Welcher Wagen fährt wohin', unit: 'Strecke, erster Plan = 100' },
      roster: { name: 'Dienstplan', question: 'Wer übernimmt welchen Dienst', unit: 'verletzte Regeln' },
      loading: { name: 'Beladung', question: 'Was hineinpasst, und wohin', unit: 'leerer Raum in Prozent' },
      theatres: { name: 'OP-Säle', question: 'Welche Operation, Saal und Tag', unit: 'Überstunden' },
      stock: { name: 'Bestand', question: 'Wann bestellen, und wie viel', unit: 'Tage ohne Bestand' },
    },
    mixAgain: 'Neu mischen',
    shiftLetters: 'FSN',
    board: {
      rows: ['Transport', 'Wagen 1', 'Wagen 2', 'Wagen 3', 'Einsatzplanung', 'OP-Saal 1', 'OP-Saal 2', 'OP-Saal 3', 'Anna', 'Ben', 'Clara', 'David'],
      nextDay: 'Folgetag', load: 'Laden', operation: 'Fall', urgentCase: 'Dringend',
      earlyShift: 'Frühdienst', lateShift: 'Spätdienst', dayShift: 'Tagdienst', stop: 'Stopp', to: 'bis',
      ready: (stops, back) => ['Morgen ist geplant.', `${stops} Lieferungen, 9 Operationen, 3 Dienste. Der letzte Wagen ist um ${back} zurück.`],
      again: 'Neu geplant.',
      solved: {
        van: (stops, back) => `Zwei Wagen fahren alle ${stops} Stopps an. Der letzte ist um ${back} zurück.`,
        more: (stops, back) => `Alle ${stops} Lieferungen sind auf einer Tour. Der letzte Wagen ist um ${back} zurück.`,
        ill: () => 'David übernimmt den Spätdienst. Sonst ändert sich für niemanden etwas.',
        urgent: (theatre, moved) => `Der dringende Fall kommt morgen in OP-Saal ${theatre}. ${moved ? `${moved} rückt auf den Folgetag, alle anderen Patienten behalten ihren Termin.` : 'Alle anderen Patienten behalten ihren Termin.'}`,
      },
      broken: {
        van: (stops) => ['Wagen 2 ist in der Werkstatt.', `${stops} Stopps haben keinen Wagen.`],
        ill: () => ['Ben ist krank.', 'Der Spätdienst ist offen.'],
        urgent: () => ['Eine dringende Operation kommt hinzu.', 'Sie hat noch keinen Saal.'],
        more: () => ['Vier Aufträge kommen spät herein.', 'Sie sind noch auf keiner Tour.'],
      },
    },
  },
};

const vi = {
  'l.stage': 'Một phép tìm kiếm đang chạy, biến kế hoạch lộn xộn thành kế hoạch tốt: lần lượt tuyến giao hàng, lịch trực, xếp hàng, phòng mổ và tồn kho.',
  'l.tabs': 'Chọn một bài toán',
  'l.keys': 'Thay đổi ngày mai',
  'l.plan': 'Kế hoạch ngày mai',
  'hero.h': 'Vận hành nào cũng có một kế hoạch tốt hơn.',
  'hero.p': 'Operartis tìm ra kế hoạch đó. Một nền tảng cho tồn kho, tuyến giao hàng, xếp hàng, nhân sự và phòng mổ. Phép tìm kiếm bạn đang thấy là thật và chạy ngay trong trình duyệt của bạn. Màu đỏ là lãng phí.',
  'hero.try': 'Thử ngay',
  'try.h': 'Rồi có việc phát sinh.',
  'try.p': 'Đang là buổi tối hôm trước, và ngày mai đã có kế hoạch. Hãy nhấn một nút. Phần bị hỏng chuyển sang đỏ, phần được lập lại chuyển sang vàng.',
  'try.note': 'Một ví dụ nhỏ do chúng tôi tự đặt ra, được lập kế hoạch ngay trong trình duyệt của bạn.',
  'key.van': 'Xe 2 phải vào xưởng',
  'key.ill': 'Bình bị ốm',
  'key.urgent': 'Một ca mổ khẩn',
  'key.more': 'Thêm bốn đơn hàng',
  'key.reset': 'Làm lại từ đầu',
  state: 'Operartis là nền tảng hoạch định và tối ưu hóa vận hành. Operartis biến dữ liệu của bạn thành kế hoạch thực thi được, ở mọi nơi có nhiều phương án hơn mức con người có thể tự kiểm tra.',
  part: 'Hợp tác cùng',
  'num.h': '30 điểm giao hàng có thể đi theo từng này thứ tự khác nhau:',
  'num.a': 'Không ai so sánh hết được, nên phần lớn kế hoạch chỉ là phương án đầu tiên trông đủ tốt.',
  'num.b': 'Operartis trả về một kế hoạch đã được kiểm tra cho một ngày giao hàng với 30 khách trong khoảng 10 giây, đo trên máy chủ của chúng tôi.',
  'caps.h': 'Ba điều mà vận hành nào cũng phải lên kế hoạch.',
  'chk.h': 'Không kế hoạch nào được đưa ra mà chưa kiểm tra.',
  'chk.1': 'Dữ liệu của bạn',
  'chk.1p': 'Bắt đầu từ một tệp Excel. Riêng dự báo còn có thể gọi qua API. Chỗ thiếu hoặc sai được chỉ rõ trước khi lập kế hoạch.',
  'chk.2': 'Quy tắc của bạn',
  'chk.2p': 'Đặt giờ làm việc, năng lực, chi phí và mục tiêu. Hệ thống tuân theo những điều đó.',
  'chk.3': 'Tìm kiếm',
  'chk.3p': 'Một bộ máy dựng riêng cho từng bài toán so sánh nhiều kế hoạch hơn hẳn mức con người làm được, và giữ lại kế hoạch tốt nhất tìm thấy.',
  'chk.4': 'Kiểm tra',
  'chk.4p': 'Một bộ kiểm tra độc lập đối chiếu kế hoạch hoàn chỉnh với từng quy tắc. Sau đó bạn xem lại và xuất ra.',
  'sol.a': 'Chuỗi cung ứng',
  'sol.ap': 'Nhu cầu, tồn kho, xếp container và tuyến giao hàng trên một nền tảng.',
  'sol.al': 'Operartis cho chuỗi cung ứng',
  'sol.b': 'Bệnh viện',
  'sol.bp': 'Lịch trực giữ đúng quy định về giờ làm việc, và lịch mổ vừa với từng ngày.',
  'sol.bl': 'Operartis cho bệnh viện',
  'own.h': 'Chưa thấy lĩnh vực của bạn ở đây?',
  'own.p': 'Hãy mô tả quyết định, giới hạn và mục tiêu. Chúng tôi xây công cụ lập kế hoạch cho bài toán đó trên cùng nền tảng.',
  'own.b': 'Mô tả bài toán của bạn',
};

const de: Record<keyof typeof vi, string> = {
  'l.stage': 'Eine laufende Suche macht aus einem ungeordneten Plan einen guten: nacheinander Touren, Dienstplan, Beladung, OP-Säle und Bestand.',
  'l.tabs': 'Problem auswählen',
  'l.keys': 'Den nächsten Tag ändern',
  'l.plan': 'Plan für morgen',
  'hero.h': 'Für jeden Betrieb gibt es einen besseren Plan.',
  'hero.p': 'Operartis findet ihn. Eine Plattform für Bestand, Touren, Beladung, Personal und OP-Säle. Die Suche, die Sie sehen, ist echt und läuft in Ihrem Browser. Rot ist Verschwendung.',
  'hero.try': 'Selbst ausprobieren',
  'try.h': 'Dann ändert sich etwas.',
  'try.p': 'Es ist der Abend davor, und der nächste Tag ist geplant. Drücken Sie einen Knopf. Was ausfällt, wird rot, was neu geplant ist, wird gold.',
  'try.note': 'Ein kleines erfundenes Beispiel, in Ihrem Browser geplant.',
  'key.van': 'Wagen 2 ist in der Werkstatt',
  'key.ill': 'Ben ist krank',
  'key.urgent': 'Eine dringende Operation',
  'key.more': 'Vier weitere Aufträge',
  'key.reset': 'Von vorn',
  state: 'Operartis ist eine Plattform für operative Planung und Optimierung. Sie verwandelt Ihre Daten in umsetzbare Pläne, überall dort, wo es mehr Möglichkeiten gibt, als Menschen von Hand prüfen können.',
  part: 'In Kooperation mit',
  'num.h': '30 Lieferungen lassen sich in so vielen verschiedenen Reihenfolgen fahren:',
  'num.a': 'Niemand kann sie alle vergleichen. Deshalb ist der Plan meist der erste, der gut genug aussah.',
  'num.b': 'Operartis liefert für einen Liefertag mit 30 Kunden in rund 10 Sekunden einen geprüften Plan, gemessen auf unserem eigenen Server.',
  'caps.h': 'Drei Dinge, die jeder Betrieb planen muss.',
  'chk.h': 'Kein Plan geht ungeprüft hinaus.',
  'chk.1': 'Ihre Daten',
  'chk.1p': 'Beginnen Sie mit einer Excel-Datei. Prognosen lassen sich auch über eine API abrufen. Fehlende oder falsche Einträge werden benannt, bevor die Planung beginnt.',
  'chk.2': 'Ihre Regeln',
  'chk.2p': 'Legen Sie Arbeitszeiten, Kapazitäten, Kosten und Ziele fest. Die Planung hält sich daran.',
  'chk.3': 'Die Suche',
  'chk.3p': 'Ein eigens für das Problem gebautes Verfahren vergleicht weit mehr Pläne, als Menschen es könnten, und behält den besten, den es findet.',
  'chk.4': 'Die Prüfung',
  'chk.4p': 'Ein separates Prüfprogramm testet den fertigen Plan gegen jede Regel. Danach sehen Sie ihn durch und exportieren ihn.',
  'sol.a': 'Lieferkette',
  'sol.ap': 'Bedarf, Bestand, Container-Beladung und Liefertouren auf einer Plattform.',
  'sol.al': 'Operartis für die Lieferkette',
  'sol.b': 'Krankenhäuser',
  'sol.bp': 'Dienstpläne, die Arbeitszeitregeln einhalten, und OP-Pläne, die in den Tag passen.',
  'sol.bl': 'Operartis für Krankenhäuser',
  'own.h': 'Ihr Betrieb ist noch nicht dabei?',
  'own.p': 'Beschreiben Sie die Entscheidung, die Grenzen und das Ziel. Wir bauen das Planungswerkzeug dafür auf derselben Plattform.',
  'own.b': 'Aufgabe beschreiben',
};

export const homeMarkup: MarkupText<keyof typeof vi> = { vi, de };
