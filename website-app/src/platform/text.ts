// Texts of the Platform page. English for the markup is in platform.html, its translations are at the end of this file
// under the same data-t or data-l key. The build stops if a translation is missing.
import type { Lang, MarkupText } from '../site/language';
import type { Module } from '../site/modules';
import type { LEVELS, Planned, StepKey, TICKS } from './horizon';

export interface PlatformText {
  title: string;
  /** For each step of the timeline: how far ahead it lies, and the question it answers. */
  steps: Record<StepKey, { distance: string; question: string }>;
  planned: Record<Planned, string>;
  ahead: string;
  onRoadmap: string;
  seeTool: string;
  seeRoadmap: string;
  levels: Record<(typeof LEVELS)[number]['key'], string>;
  ticks: Record<(typeof TICKS)[number]['key'], string>;
  today: string;
  labels: { give: string; get: string; sure: string; article: (module: string) => string };
  tools: Record<Module, { give: string; get: string; sure: string }>;
  reserve: (pieces: number) => string;
  team: (number: number) => string;
  rooms: string;
}

export const platformText: Record<Lang, PlatformText> = {
  en: {
    title: 'Operartis | Platform',
    steps: {
      network: { distance: '3 years', question: 'Where should the next warehouse stand?' },
      production: { distance: '9 months', question: 'How much do you make in which month?' },
      forecasting: { distance: '6 months', question: 'How much will you sell?' },
      abcxyz: { distance: '2 months', question: 'Which items deserve your attention?' },
      workforce: { distance: '4 weeks', question: 'Who works which shift, and on which ward?' },
      inventory: { distance: '3 weeks', question: 'When do you reorder, and how much?' },
      surgery: { distance: '2 weeks', question: 'Which operation takes place on which day, in which theatre?' },
      machines: { distance: '5 days', question: 'Which order runs on which machine, and when?' },
      container: { distance: '3 days', question: 'What goes into which container, and where?' },
      routing: { distance: '1 day', question: 'Which vehicle visits which customer, and in what order?' },
    },
    planned: { network: 'Network design', production: 'Production planning', machines: 'Production scheduling' },
    ahead: 'ahead',
    onRoadmap: 'on the roadmap',
    seeTool: 'See what it does',
    seeRoadmap: 'See what comes next',
    levels: { strategic: 'Strategic', tactical: 'Tactical', operational: 'Operational' },
    ticks: { years: 'Years', months: 'Months', weeks: 'Weeks', days: 'Days' },
    today: 'Today',
    labels: { give: 'You give', get: 'You get', sure: 'It makes sure', article: (module) => `More about ${module}` },
    tools: {
      forecasting: { give: 'Your sales history as an Excel or CSV file.', get: 'A forecast for every item, and how far to trust it.', sure: 'Every forecast is first tested on recent periods it was not shown.' },
      inventory: { give: 'The forecast, the lead times and the service level you want.', get: 'A reorder point and an order-up-to level for every item.', sure: 'The policy is simulated day by day before you use it.' },
      abcxyz: { give: 'Your items with unit cost and demand per period.', get: 'A matrix of nine groups by value and regularity, and a list of every item.', sure: 'All items are measured by the same limits, and you can move them.' },
      routing: { give: 'Depots, customers, vehicles and your planning rules.', get: 'Routes on a map, a timeline for every vehicle, distance and cost.', sure: 'Vehicle capacity and customer time windows hold, checked customer by customer.' },
      container: { give: 'Your goods with sizes, weights, stops and handling rules.', get: 'A load plan you can turn in 3D, in as few containers as it can find.', sure: 'Unloading order, balance and axle limits hold, also after every stop.' },
      workforce: { give: 'Wards, shifts, staff, leave and wishes.', get: 'A roster for the whole period, with nights and weekends shared fairly.', sure: 'Qualifications, rest times, working time and leave are respected.' },
      surgery: { give: 'Theatres, surgeons, beds and the waiting list.', get: 'A day and a theatre for each case, or the reason it still has to wait.', sure: 'Theatre time, surgeon, equipment, team and bed are all available.' },
    },
    reserve: (pieces) => `Safety stock: ${pieces} pieces`,
    team: (number) => `Team ${number}`,
    rooms: 'Theatres that can run',
  },
  vi: {
    title: 'Operartis | Nền tảng',
    steps: {
      network: { distance: '3 năm', question: 'Nên đặt kho tiếp theo ở đâu?' },
      production: { distance: '9 tháng', question: 'Tháng nào sản xuất bao nhiêu?' },
      forecasting: { distance: '6 tháng', question: 'Bạn sẽ bán được bao nhiêu?' },
      abcxyz: { distance: '2 tháng', question: 'Mặt hàng nào cần bạn chú ý?' },
      workforce: { distance: '4 tuần', question: 'Ai làm ca nào, ở khoa nào?' },
      inventory: { distance: '3 tuần', question: 'Khi nào đặt hàng lại, và đặt bao nhiêu?' },
      surgery: { distance: '2 tuần', question: 'Ca mổ nào vào ngày nào, ở phòng mổ nào?' },
      machines: { distance: '5 ngày', question: 'Đơn nào chạy trên máy nào, và khi nào?' },
      container: { distance: '3 ngày', question: 'Hàng nào vào container nào, và đặt ở đâu?' },
      routing: { distance: '1 ngày', question: 'Xe nào đến khách nào, và theo thứ tự nào?' },
    },
    planned: { network: 'Thiết kế mạng lưới', production: 'Kế hoạch sản xuất', machines: 'Lịch sản xuất' },
    ahead: 'trước đó',
    onRoadmap: 'trong lộ trình',
    seeTool: 'Xem công cụ này',
    seeRoadmap: 'Xem những gì sắp tới',
    levels: { strategic: 'Chiến lược', tactical: 'Chiến thuật', operational: 'Vận hành' },
    ticks: { years: 'Năm', months: 'Tháng', weeks: 'Tuần', days: 'Ngày' },
    today: 'Hôm nay',
    labels: { give: 'Bạn đưa vào', get: 'Bạn nhận được', sure: 'Công cụ bảo đảm', article: (module) => `Tìm hiểu thêm về ${module}` },
    tools: {
      forecasting: { give: 'Lịch sử bán hàng của bạn, dạng tệp Excel hoặc CSV.', get: 'Dự báo cho từng mã hàng, kèm mức độ có thể tin cậy.', sure: 'Mỗi dự báo đều được thử trước trên những kỳ gần đây mà nó chưa được xem.' },
      inventory: { give: 'Dự báo, thời gian giao hàng và mức phục vụ bạn muốn.', get: 'Điểm đặt hàng lại và mức đặt hàng tối đa cho từng mã hàng.', sure: 'Chính sách được mô phỏng theo từng ngày trước khi bạn dùng.' },
      abcxyz: { give: 'Các mã hàng với đơn giá và nhu cầu theo từng kỳ.', get: 'Ma trận chín nhóm theo giá trị và độ đều đặn, cùng danh sách từng mã hàng.', sure: 'Mọi mã hàng được đo theo cùng một ngưỡng, và bạn có thể điều chỉnh ngưỡng đó.' },
      routing: { give: 'Kho, khách hàng, xe và các quy tắc lập kế hoạch của bạn.', get: 'Tuyến đường trên bản đồ, dòng thời gian của từng xe, quãng đường và chi phí.', sure: 'Tải trọng xe và khung giờ của khách được giữ đúng, kiểm tra theo từng khách hàng.' },
      container: { give: 'Hàng hóa với kích thước, trọng lượng, điểm giao và quy tắc bốc xếp.', get: 'Phương án xếp hàng xoay được trong 3D, dùng ít container nhất mà công cụ tìm được.', sure: 'Thứ tự dỡ hàng, độ cân bằng và giới hạn từng trục được giữ đúng, kể cả sau mỗi điểm giao.' },
      workforce: { give: 'Khoa, ca trực, nhân viên, ngày nghỉ phép và nguyện vọng.', get: 'Lịch trực cho cả kỳ, chia đều ca đêm và cuối tuần.', sure: 'Chuyên môn, thời gian nghỉ, giờ làm việc và ngày nghỉ phép đều được tôn trọng.' },
      surgery: { give: 'Phòng mổ, phẫu thuật viên, giường bệnh và danh sách chờ.', get: 'Ngày mổ và phòng mổ cho từng ca, hoặc lý do ca đó còn phải chờ.', sure: 'Giờ phòng mổ, phẫu thuật viên, thiết bị, kíp mổ và giường bệnh đều sẵn sàng.' },
    },
    reserve: (pieces) => `Tồn kho an toàn: ${pieces} chiếc`,
    team: (number) => `Kíp ${number}`,
    rooms: 'Số phòng mổ chạy được',
  },
  de: {
    title: 'Operartis | Plattform',
    steps: {
      network: { distance: '3 Jahre', question: 'Wo soll das nächste Lager stehen?' },
      production: { distance: '9 Monate', question: 'Wie viel produzieren Sie in welchem Monat?' },
      forecasting: { distance: '6 Monate', question: 'Wie viel werden Sie verkaufen?' },
      abcxyz: { distance: '2 Monate', question: 'Welche Artikel brauchen Ihre Aufmerksamkeit?' },
      workforce: { distance: '4 Wochen', question: 'Wer übernimmt welchen Dienst, auf welcher Station?' },
      inventory: { distance: '3 Wochen', question: 'Wann bestellen Sie nach, und wie viel?' },
      surgery: { distance: '2 Wochen', question: 'Welche Operation findet an welchem Tag statt, in welchem Saal?' },
      machines: { distance: '5 Tage', question: 'Welcher Auftrag läuft auf welcher Maschine, und wann?' },
      container: { distance: '3 Tage', question: 'Was kommt in welchen Container, und wohin?' },
      routing: { distance: '1 Tag', question: 'Welches Fahrzeug fährt zu welchem Kunden, und in welcher Reihenfolge?' },
    },
    planned: { network: 'Netzwerkplanung', production: 'Produktionsplanung', machines: 'Feinplanung' },
    ahead: 'im Voraus',
    onRoadmap: 'auf der Roadmap',
    seeTool: 'Ansehen, was es kann',
    seeRoadmap: 'Ansehen, was als Nächstes kommt',
    levels: { strategic: 'Strategisch', tactical: 'Taktisch', operational: 'Operativ' },
    ticks: { years: 'Jahre', months: 'Monate', weeks: 'Wochen', days: 'Tage' },
    today: 'Heute',
    labels: { give: 'Sie geben', get: 'Sie erhalten', sure: 'Es stellt sicher', article: (module) => `Mehr über ${module}` },
    tools: {
      forecasting: { give: 'Ihre Absatzhistorie als Excel- oder CSV-Datei.', get: 'Eine Prognose für jeden Artikel, und wie weit Sie ihr trauen können.', sure: 'Jede Prognose wird zuerst an jüngeren Zeiträumen getestet, die sie nicht kannte.' },
      inventory: { give: 'Die Prognose, die Lieferzeiten und den gewünschten Servicegrad.', get: 'Einen Meldebestand und einen Auffüllbestand für jeden Artikel.', sure: 'Die Bestellregel wird Tag für Tag simuliert, bevor Sie sie einsetzen.' },
      abcxyz: { give: 'Ihre Artikel mit Stückkosten und Bedarf je Periode.', get: 'Eine Matrix mit neun Gruppen nach Wert und Regelmäßigkeit und eine Liste aller Artikel.', sure: 'Alle Artikel werden an denselben Grenzen gemessen, und Sie können sie verschieben.' },
      routing: { give: 'Depots, Kunden, Fahrzeuge und Ihre Planungsregeln.', get: 'Touren auf der Karte, eine Zeitachse je Fahrzeug, Strecke und Kosten.', sure: 'Ladekapazität und Zeitfenster werden eingehalten, Kunde für Kunde geprüft.' },
      container: { give: 'Ihre Waren mit Maßen, Gewichten, Stopps und Handhabungsregeln.', get: 'Einen Ladeplan, den Sie in 3D drehen können, mit möglichst wenigen Containern.', sure: 'Entladereihenfolge, Gleichgewicht und Achslasten stimmen, auch nach jedem Stopp.' },
      workforce: { give: 'Stationen, Schichten, Personal, Urlaub und Wünsche.', get: 'Einen Dienstplan für den ganzen Zeitraum, mit fair verteilten Nächten und Wochenenden.', sure: 'Qualifikationen, Ruhezeiten, Arbeitszeit und Urlaub werden eingehalten.' },
      surgery: { give: 'OP-Säle, Operateure, Betten und die Warteliste.', get: 'Einen Tag und einen Saal für jeden Fall, oder den Grund, warum er noch wartet.', sure: 'Saalzeit, Operateur, Ausstattung, Team und Bett sind verfügbar.' },
    },
    reserve: (pieces) => `Sicherheitsbestand: ${pieces} Stück`,
    team: (number) => `Team ${number}`,
    rooms: 'Säle, die laufen können',
  },
};

const vi = {
  'l.line': 'Còn bao xa đến lúc thực hiện', 'l.back': 'Xa hơn', 'l.on': 'Gần hơn', 'l.teams': 'Kíp mổ đang trực',
  'ahead.h': 'Một nền tảng, từ năm sau đến sáng mai.',
  'ahead.p': 'Có kế hoạch phải lập trước nhiều năm, có kế hoạch chỉ lập vào tối hôm trước. Trên Operartis, chúng nằm chung một nền tảng: bảy công cụ đã sẵn sàng, các công cụ viền nét đứt sẽ đến sau. Hãy di chuyển vạch để xem câu hỏi nào đến lúc nào.',
  'ahead.word': 'trước đó',
  'ahead.note': 'Khoảng thời gian điển hình. Ở đơn vị của bạn có thể khác.',
  'tools.h': 'Bảy công cụ, sẵn sàng từ hôm nay.', 'tools.p': 'Mỗi công cụ trả lời một câu hỏi. Đây là những gì bạn đưa vào, những gì bạn nhận được và những gì công cụ bảo đảm.',
  'links.h': 'Điều một công cụ biết, công cụ kế tiếp dùng ngay.',
  'links.a': 'Dự báo quyết định tồn kho an toàn', 'links.ap': 'Mô-đun Tồn kho đọc báo cáo dự báo, kể cả mức sai số trước đây của dự báo. Dự báo càng kém chắc chắn, lượng hàng dự phòng càng lớn.',
  'links.error': 'Trước đây dự báo sai bao nhiêu?', 'links.little': 'Ít', 'links.lot': 'Nhiều', 'links.forecast': 'Dự báo', 'links.stock': 'Tồn kho',
  'links.b': 'Lịch trực quyết định số phòng mổ chạy được', 'links.bp': 'Mô-đun Lập lịch phẫu thuật đọc từ lịch trực đã lưu xem ai đang trực. Hãy nhấn vào một ô để cho một kíp nghỉ.',
  'links.note': 'Hình minh họa đơn giản, được tính ngay trong trình duyệt của bạn.',
  'every.h': 'Công cụ nào cũng có.',
  'every.1': 'Excel vào, Excel ra', 'every.1p': 'Bắt đầu từ một tệp Excel và mang kết quả về cũng dưới dạng Excel.',
  'every.2': 'Dữ liệu được lưu lại', 'every.2p': 'Lưu dữ liệu đầu vào trong tài khoản của bạn và quay lại phiên bản trước khi cần.',
  'every.3': 'Kết quả được kiểm tra', 'every.3p': 'Kế hoạch được đối chiếu với từng quy tắc, dự báo với doanh số thật, chính sách tồn kho bằng mô phỏng.',
  'every.4': 'Ba ngôn ngữ', 'every.4p': 'Tiếng Anh, tiếng Việt và tiếng Đức, giao diện sáng hoặc tối.',
  'every.5': 'Riêng dự báo có thêm API', 'every.5p': 'Hệ thống của bạn có thể gửi lịch sử bán hàng và nhận lại dự báo.', 'every.5l': 'Xem tài liệu API',
  'next.h': 'Những gì sắp tới.', 'next.p': 'Các công cụ này đã nằm trong kế hoạch và chưa dùng được.',
  'next.years': 'Trước nhiều năm', 'next.months': 'Trước nhiều tháng', 'next.days': 'Trước nhiều ngày', 'next.any': 'Bất cứ lúc nào',
  'next.1': 'Thiết kế mạng lưới', 'next.1p': 'Nên đặt kho và trạm trung chuyển ở đâu?', 'next.2': 'Kế hoạch sản xuất', 'next.2p': 'Tháng nào sản xuất bao nhiêu?',
  'next.3': 'Lịch sản xuất', 'next.3p': 'Đơn nào chạy trên máy nào, và khi nào?', 'next.4': 'Kiểm soát logistics', 'next.4p': 'Hãng vận chuyển nào chở gì, và khi nào đến nơi?',
  'next.5': 'Mô phỏng kịch bản', 'next.5p': 'Phải chờ bao lâu nếu có điều gì đó thay đổi?', 'next.6': 'Cam kết giao hàng', 'next.6p': 'Khi nào có thể hứa giao một đơn hàng mới?',
  'next.b': 'Cho chúng tôi biết bạn cần gì',
};

const de: Record<keyof typeof vi, string> = {
  'l.line': 'Wie weit im Voraus', 'l.back': 'Weiter voraus', 'l.on': 'Näher an heute', 'l.teams': 'OP-Teams im Dienst',
  'ahead.h': 'Eine Plattform, vom nächsten Jahr bis morgen früh.',
  'ahead.p': 'Manche Pläne entstehen Jahre im Voraus, andere am Abend davor. Bei Operartis liegen sie auf einer Plattform: Sieben Werkzeuge sind heute fertig, die gestrichelten kommen als Nächstes. Bewegen Sie die Linie und sehen Sie, welche Frage wann ansteht.',
  'ahead.word': 'im Voraus',
  'ahead.note': 'Typische Zeiträume. Bei Ihnen können sie anders sein.',
  'tools.h': 'Sieben Werkzeuge, heute einsatzbereit.', 'tools.p': 'Jedes Werkzeug beantwortet eine Frage. Hier sehen Sie, was Sie hineingeben, was Sie erhalten und was es sicherstellt.',
  'links.h': 'Was ein Werkzeug weiß, nutzt das nächste.',
  'links.a': 'Die Prognose bestimmt den Sicherheitsbestand', 'links.ap': 'Das Modul Bestand liest den Prognosebericht, auch wie falsch die Prognose bisher lag. Je unsicherer die Prognose, desto mehr hält es in Reserve.',
  'links.error': 'Wie falsch lag die Prognose bisher?', 'links.little': 'Wenig', 'links.lot': 'Stark', 'links.forecast': 'Prognose', 'links.stock': 'Bestand',
  'links.b': 'Der Dienstplan bestimmt, wie viele Säle laufen können', 'links.bp': 'Die OP-Planung liest aus dem gespeicherten Dienstplan, wer im Dienst ist. Tippen Sie auf ein Feld, um ein Team herauszunehmen.',
  'links.note': 'Vereinfachte Bilder, in Ihrem Browser berechnet.',
  'every.h': 'In jedem Werkzeug gleich.',
  'every.1': 'Excel hinein, Excel heraus', 'every.1p': 'Beginnen Sie mit einer Excel-Datei und nehmen Sie das Ergebnis als Excel-Datei mit.',
  'every.2': 'Ihre Daten bleiben erhalten', 'every.2p': 'Speichern Sie Eingaben in Ihrem Konto und kehren Sie zu einer früheren Version zurück.',
  'every.3': 'Geprüfte Ergebnisse', 'every.3p': 'Pläne werden gegen jede Regel geprüft, Prognosen gegen echte Verkäufe, Bestellregeln in der Simulation.',
  'every.4': 'Drei Sprachen', 'every.4p': 'Englisch, Vietnamesisch und Deutsch, in heller oder dunkler Darstellung.',
  'every.5': 'Für Prognosen auch eine API', 'every.5p': 'Ihre Systeme können die Absatzhistorie senden und die Prognose abholen.', 'every.5l': 'Zur API-Dokumentation',
  'next.h': 'Was als Nächstes kommt.', 'next.p': 'Diese Werkzeuge sind geplant und noch nicht verfügbar.',
  'next.years': 'Jahre im Voraus', 'next.months': 'Monate im Voraus', 'next.days': 'Tage im Voraus', 'next.any': 'Jederzeit',
  'next.1': 'Netzwerkplanung', 'next.1p': 'Wo sollen Lager und Umschlagpunkte stehen?', 'next.2': 'Produktionsplanung', 'next.2p': 'Wie viel produzieren Sie in welchem Monat?',
  'next.3': 'Feinplanung', 'next.3p': 'Welcher Auftrag läuft auf welcher Maschine, und wann?', 'next.4': 'Logistiksteuerung', 'next.4p': 'Welcher Spediteur fährt was, und wann kommt es an?',
  'next.5': 'Szenariosimulation', 'next.5p': 'Wie lange muss gewartet werden, wenn sich etwas ändert?', 'next.6': 'Lieferzusage', 'next.6p': 'Wann können Sie einen neuen Auftrag zusagen?',
  'next.b': 'Sagen Sie uns, was Sie brauchen',
};

export const platformMarkup: MarkupText<keyof typeof vi> = { vi, de };
