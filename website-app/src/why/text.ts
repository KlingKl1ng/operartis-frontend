// Texts of the Why APS page. English for the markup is in why-aps.html, its translations are at the end of this file
// under the same data-t or data-l key. The build stops if a translation is missing.
// This is the only page that speaks about AI: it answers the question whether to build a planning system with it.
import type { Lang, MarkupText } from '../site/language';

export interface WhyText {
  title: string;
  orders: (count: number) => string;
  /** The four levels: the answer for the item in the chart. */
  answers: [string, string, string, string];
  chart: { stock: string; today: string; empty: string; due: string; came: string; again: string; arrives: string };
  km: (length: number) => string;
  gap: (percent: number) => string;
  best: string;
}

const number = (value: number, lang: Lang, fraction = 0) => value.toLocaleString(lang, { minimumFractionDigits: fraction, maximumFractionDigits: fraction });

export const whyText: Record<Lang, WhyText> = {
  en: {
    title: 'Operartis | Why APS',
    orders: (count) => `${count} orders`,
    answers: [
      'The shelf was empty for two weeks.',
      'The delivery came two weeks late, and nothing was held in reserve.',
      'In about three weeks the shelf will be empty again.',
      'Order 330 pieces today. They arrive before the shelf is empty.',
    ],
    chart: { stock: 'Pieces in stock', today: 'Today', empty: 'Empty', due: 'Due', came: 'Came', again: 'Empty again', arrives: 'New order' },
    km: (length) => `${number(length, 'en')} km`,
    gap: (percent) => `At most ${number(percent, 'en', 1)}% longer than the best route there is.`,
    best: 'This is the best route there is. None can be shorter.',
  },
  vi: {
    title: 'Operartis | Vì sao cần APS',
    orders: (count) => `${count} đơn hàng`,
    answers: [
      'Kệ hàng trống trong hai tuần.',
      'Hàng về trễ hai tuần, và không có hàng dự phòng.',
      'Khoảng ba tuần nữa kệ sẽ lại trống.',
      'Đặt 330 chiếc ngay hôm nay. Hàng về trước khi kệ trống.',
    ],
    chart: { stock: 'Số chiếc trong kho', today: 'Hôm nay', empty: 'Hết hàng', due: 'Hẹn', came: 'Về', again: 'Lại hết', arrives: 'Đơn mới' },
    km: (length) => `${number(length, 'vi')} km`,
    gap: (percent) => `Dài hơn tuyến tốt nhất tối đa ${number(percent, 'vi', 1)}%.`,
    best: 'Đây là tuyến tốt nhất có thể. Không tuyến nào ngắn hơn.',
  },
  de: {
    title: 'Operartis | Warum APS',
    orders: (count) => `${count} Aufträge`,
    answers: [
      'Das Regal war zwei Wochen lang leer.',
      'Die Lieferung kam zwei Wochen zu spät, und es gab keine Reserve.',
      'In etwa drei Wochen ist das Regal wieder leer.',
      'Bestellen Sie heute 330 Stück. Sie kommen an, bevor das Regal leer ist.',
    ],
    chart: { stock: 'Stück auf Lager', today: 'Heute', empty: 'Leer', due: 'Fällig', came: 'Kam', again: 'Wieder leer', arrives: 'Neue Bestellung' },
    km: (length) => `${number(length, 'de')} km`,
    gap: (percent) => `Höchstens ${number(percent, 'de', 1)} % länger als die beste Tour, die es gibt.`,
    best: 'Das ist die beste Tour, die es gibt. Keine kann kürzer sein.',
  },
};

const vi = {
  'l.route': 'Một tuyến giao hàng qua tất cả các đơn', 'l.chart': 'Tồn kho của một mặt hàng qua các tuần', 'l.example': 'Hai tuyến qua cùng các khách hàng: theo thứ tự đơn đến và theo kế hoạch',
  'try.h': 'Không ai thử hết được mọi kế hoạch.',
  'try.p': 'Chỉ một xe và mười đơn hàng đã có 3.628.800 thứ tự giao hàng, và mỗi đơn thêm vào lại nhân con số đó lên. Vì vậy việc lập kế hoạch cần một loại phần mềm riêng: hệ thống hoạch định và lập lịch nâng cao, gọi tắt là APS.',
  'try.label': 'Số đơn cho một xe', 'try.count': 'thứ tự giao hàng có thể có',
  'try.all': 'Thử hết, một tỷ thứ tự mỗi giây', 'try.found': 'Tìm ra tuyến này, vừa xong trong trình duyệt của bạn',
  'try.note': 'Tính cho một xe. Với cả đội xe, con số còn lớn hơn.',
  'step.h': 'Dữ liệu phải dẫn đến quyết định.',
  'step.p': 'Làm việc với dữ liệu trải qua ba giai đoạn. APS là giai đoạn thứ ba: hệ thống này dựa trên những gì hai giai đoạn đầu cung cấp.',
  'step.1': 'Thu thập', 'step.1p': 'Giấy, Excel, máy quét, cảm biến', 'step.1r': 'Dữ liệu đã có.',
  'step.2': 'Quản lý', 'step.2p': 'ERP, MES, hệ thống thông tin bệnh viện', 'step.2r': 'Mọi người cùng nhìn một dữ liệu.',
  'step.3': 'Quyết định', 'step.3p': 'APS', 'step.3r': 'Dữ liệu trở thành kế hoạch.', 'step.stop': 'Nhiều nơi dừng ở đây',
  'gap.h': 'Hệ thống của bạn biết hiện trạng. APS cho biết nên làm gì.',
  'gap.p': 'ERP, MES hay hệ thống bệnh viện ghi nhận và thực thi. Chúng không so sánh hàng nghìn kế hoạch với nhau. Vài ví dụ:',
  'gap.knows': 'Hệ thống biết', 'gap.says': 'APS trả lời',
  'gap.1': 'Trong kho còn 240 chiếc.', 'gap.1a': 'Thứ Năm đặt thêm 310 chiếc.',
  'gap.2': 'Ngày mai phải giao 84 đơn.', 'gap.2a': 'Bảy xe, mỗi xe theo thứ tự này.',
  'gap.3': 'Thứ Sáu có hai điều dưỡng nghỉ ốm.', 'gap.3a': 'Ba ca trực thay đổi, thời gian nghỉ của mọi người vẫn đủ.',
  'gap.4': '120 bệnh nhân đang chờ mổ.', 'gap.4a': '63 người có ngày mổ và phòng mổ. Với những người còn lại, đây là lý do họ phải chờ.',
  'gap.stay': 'Các hệ thống của bạn vẫn giữ nguyên. Operartis đọc dữ liệu từ một tệp Excel và trả lại kế hoạch cũng dưới dạng Excel.',
  'level.h': 'Một mặt hàng, bốn câu hỏi.',
  'level.p': 'Bốn cấp độ phân tích dữ liệu, minh họa bằng tồn kho của một mặt hàng. Báo cáo trả lời được hai câu đầu. Hai câu sau cần một mô hình.',
  'level.report': 'Chỉ cần báo cáo', 'level.model': 'Cần một mô hình',
  'level.1': 'Mô tả', 'level.1q': 'Chuyện gì đã xảy ra?', 'level.2': 'Chẩn đoán', 'level.2q': 'Vì sao nó xảy ra?',
  'level.3': 'Dự báo', 'level.3q': 'Điều gì sẽ xảy ra?', 'level.4': 'Đề xuất', 'level.4q': 'Nên làm gì?',
  'level.note': 'Mặt hàng ví dụ. Bốn cấp độ theo mô hình của Gartner.',
  'proof.h': 'Không khẳng định điều gì thiếu chứng minh.',
  'proof.p': 'Với nhiều bài toán, toán học cho biết một kế hoạch còn cách kế hoạch tốt nhất bao xa, dù chưa ai biết kế hoạch tốt nhất đó. Đây là một ví dụ mới với 24 đơn hàng, được tính ngay trong trình duyệt của bạn.',
  'proof.came': 'Theo thứ tự đơn đến', 'proof.plan': 'Theo kế hoạch', 'proof.bound': 'Không tuyến nào ngắn hơn', 'proof.next': 'Ví dụ khác',
  'proof.math': 'Mỗi quy tắc trở thành một dòng toán học', 'proof.math1': 'Tổng quãng đường càng ngắn càng tốt.', 'proof.math2': 'Mỗi khách hàng được ghé đúng một lần.', 'proof.math3': 'Không xe nào chở quá tải trọng.',
  'proof.here': 'Trong Operartis', 'proof.here1': 'Công cụ xếp container cho biết số container ít nhất có thể đủ, bên cạnh số container cần dùng.',
  'proof.here2': 'Tuyến đường, lịch trực và lịch mổ được kiểm tra lại từng quy tắc sau khi tính xong.', 'proof.here3': 'Dự báo được thử trên những kỳ mà nó chưa được xem.',
  'ai.h': 'Vì sao không tự xây dựng APS bằng AI?',
  'ai.p': 'Một câu hỏi chính đáng. AI viết một mô hình lập kế hoạch trong vài giây, và chúng tôi cũng dùng AI khi phát triển. Nhưng viết mô hình mới chỉ là phần dễ.',
  'ai.self': 'Tự xây bằng AI', 'ai.us': 'Operartis',
  'ai.1': 'Kế hoạch tồi trông giống hệt kế hoạch tốt', 'ai.1p': 'Tuyến đường và lịch trình trông hợp lý. Chúng có khả thi không, và còn cách kế hoạch tốt nhất bao xa, thì không thể thấy bằng mắt.', 'ai.1a': 'Trông có vẻ đúng. Chưa ai kiểm chứng.', 'ai.1b': 'Được các chuyên gia vận trù học kiểm thử và xác minh.',
  'ai.2': 'AI xây dựng mô hình mà bạn mô tả', 'ai.2p': 'AI không biết điều kiện nào bạn quên nhắc đến: giờ nghỉ của tài xế, thời gian vệ sinh phòng mổ, khách hàng chỉ nhận hàng vào buổi sáng.', 'ai.2a': 'Mô hình hóa những gì bạn đã viết ra.', 'ai.2b': 'Mô hình hóa cách đơn vị của bạn thực sự vận hành.',
  'ai.3': 'Ví dụ nhỏ giải được. Bài toán thật thì chưa chắc.', 'ai.3p': 'Một mô hình sách giáo khoa giải mười khách hàng trong một giây có thể chạy nhiều ngày với dữ liệu thật. Muốn tránh điều đó, phải chọn đúng phương pháp.', 'ai.3a': 'Chạy tốt khi trình diễn, chậm dần ở quy mô thật.', 'ai.3b': 'Phương pháp được chọn và tinh chỉnh cho quy mô thật.',
  'ai.4': 'Phần tính toán chỉ là phần nhỏ', 'ai.4p': 'Còn cần dữ liệu đầu vào, phân quyền người dùng, bảo mật, vận hành và cập nhật. Và phải có người chịu trách nhiệm khi kế hoạch cho ngày mai chưa có.', 'ai.4a': 'Đội của bạn tự xây, tự vận hành, tự sửa.', 'ai.4b': 'Sẵn sàng sử dụng, được bảo trì và hỗ trợ.',
  'ai.end': 'Ngay cả khi AI có thể vẽ một cây cầu trong vài phút, bạn vẫn muốn một kỹ sư ký tên chịu trách nhiệm.',
};

const de: Record<keyof typeof vi, string> = {
  'l.route': 'Eine Tour durch alle Aufträge', 'l.chart': 'Bestand eines Artikels über die Wochen', 'l.example': 'Zwei Touren durch dieselben Kunden: nach Eingang der Aufträge und nach Plan',
  'try.h': 'Niemand kann jeden Plan durch\u00adprobieren.',
  'try.p': 'Schon ein Fahrzeug und zehn Aufträge ergeben 3.628.800 Reihenfolgen, und jeder weitere Auftrag vervielfacht sie. Deshalb braucht Planung eine eigene Art von Software: Advanced Planning and Scheduling, kurz APS.',
  'try.label': 'Aufträge für ein Fahrzeug', 'try.count': 'mögliche Reihenfolgen',
  'try.all': 'Alle durchprobieren, eine Milliarde pro Sekunde', 'try.found': 'Diese Tour finden, gerade eben in Ihrem Browser',
  'try.note': 'Gezählt für ein Fahrzeug. Mit einer Flotte sind es noch mehr.',
  'step.h': 'Aus Daten soll eine Entscheidung werden.',
  'step.p': 'Die Arbeit mit Daten durchläuft drei Phasen. Ein APS ist die dritte: Es baut auf dem auf, was die ersten beiden liefern.',
  'step.1': 'Erfassen', 'step.1p': 'Papier, Excel, Scanner, Sensoren', 'step.1r': 'Die Daten sind da.',
  'step.2': 'Verwalten', 'step.2p': 'ERP, MES, Krankenhaus\u00adinformations\u00adsystem', 'step.2r': 'Alle sehen dieselben Daten.',
  'step.3': 'Entscheiden', 'step.3p': 'APS', 'step.3r': 'Aus Daten wird ein Plan.', 'step.stop': 'Hier hören viele auf',
  'gap.h': 'Ihre Systeme wissen, was ist. Ein APS sagt, was zu tun ist.',
  'gap.p': 'Ein ERP, ein MES oder ein Krankenhaussystem erfasst und führt aus. Keines davon vergleicht Tausende Pläne miteinander. Einige Beispiele:',
  'gap.knows': 'Das System weiß', 'gap.says': 'Das APS antwortet',
  'gap.1': '240 Stück sind auf Lager.', 'gap.1a': 'Bestellen Sie am Donnerstag 310 Stück nach.',
  'gap.2': 'Morgen sind 84 Lieferungen fällig.', 'gap.2a': 'Sieben Fahrzeuge, jedes in dieser Reihenfolge.',
  'gap.3': 'Am Freitag fehlen zwei Pflegekräfte.', 'gap.3a': 'Drei Dienste ändern sich, alle Ruhezeiten bleiben eingehalten.',
  'gap.4': '120 Patienten warten auf eine Operation.', 'gap.4a': '63 bekommen einen Tag und einen Saal. Bei den anderen steht, warum sie noch warten.',
  'gap.stay': 'Ihre Systeme bleiben. Operartis liest die Daten aus einer Excel-Datei und gibt den fertigen Plan als Excel-Datei zurück.',
  'level.h': 'Ein Artikel, vier Fragen.',
  'level.p': 'Die vier Stufen der Analytics, gezeigt am Bestand eines Artikels. Die ersten beiden Fragen beantwortet ein Bericht. Die letzten beiden brauchen ein Modell.',
  'level.report': 'Ein Bericht genügt', 'level.model': 'Dafür braucht es ein Modell',
  'level.1': 'Deskriptiv', 'level.1q': 'Was ist passiert?', 'level.2': 'Diagnostisch', 'level.2q': 'Warum ist es passiert?',
  'level.3': 'Prädiktiv', 'level.3q': 'Was wird passieren?', 'level.4': 'Präskriptiv', 'level.4q': 'Was sollten wir tun?',
  'level.note': 'Ein Beispielartikel. Die vier Stufen folgen dem Modell von Gartner.',
  'proof.h': 'Keine Behauptung ohne Beweis.',
  'proof.p': 'Für viele Aufgaben kann die Mathematik sagen, wie weit ein Plan vom besten entfernt ist, ohne den besten zu kennen. Hier ein neues Beispiel mit 24 Aufträgen, berechnet in Ihrem Browser.',
  'proof.came': 'Nach Eingang der Aufträge', 'proof.plan': 'Nach Plan', 'proof.bound': 'Kürzer kann keine Tour sein', 'proof.next': 'Anderes Beispiel',
  'proof.math': 'Jede Regel wird zu einer Zeile Mathematik', 'proof.math1': 'Die gesamte Strecke soll so kurz wie möglich sein.', 'proof.math2': 'Jeder Kunde wird genau einmal besucht.', 'proof.math3': 'Kein Fahrzeug lädt mehr, als es darf.',
  'proof.here': 'In Operartis', 'proof.here1': 'Die Container-Beladung zeigt neben der benötigten Zahl, wie viele Container mindestens nötig sind.',
  'proof.here2': 'Touren, Dienstpläne und OP-Pläne werden nach der Berechnung noch einmal Regel für Regel geprüft.', 'proof.here3': 'Prognosen werden an Zeiträumen getestet, die sie nicht kannten.',
  'ai.h': 'Warum nicht selbst ein APS mit KI bauen?',
  'ai.p': 'Eine berechtigte Frage. KI schreibt ein Planungsmodell in Sekunden, und auch wir nutzen sie beim Entwickeln. Das Modell zu schreiben ist aber der leichte Teil.',
  'ai.self': 'Mit KI selbst gebaut', 'ai.us': 'Operartis',
  'ai.1': 'Ein schlechter Plan sieht aus wie ein guter', 'ai.1p': 'Die Touren und Pläne wirken plausibel. Ob sie zulässig sind und wie weit sie vom besten Plan entfernt liegen, sieht man ihnen nicht an.', 'ai.1a': 'Sieht richtig aus. Geprüft hat es niemand.', 'ai.1b': 'Von Operations-Research-Spezialisten getestet und verifiziert.',
  'ai.2': 'KI baut das Modell, das Sie beschreiben', 'ai.2p': 'Sie weiß nicht, welche Regel Sie vergessen haben: die Pause des Fahrers, die Reinigung des Saals, den Kunden, der nur vormittags Ware annimmt.', 'ai.2a': 'Modelliert, was Sie aufgeschrieben haben.', 'ai.2b': 'Modelliert, wie Ihr Betrieb wirklich läuft.',
  'ai.3': 'Kleine Beispiele lassen sich lösen. Echte nicht unbedingt.', 'ai.3p': 'Ein Lehrbuchmodell, das zehn Kunden in einer Sekunde löst, kann mit echten Daten tagelang rechnen. Daran vorbei führt nur das richtige Verfahren.', 'ai.3a': 'Läuft in der Demo, wird bei echter Größe langsam.', 'ai.3b': 'Verfahren, gewählt und abgestimmt für echte Größen.',
  'ai.4': 'Die Berechnung ist der kleine Teil', 'ai.4p': 'Dazu kommen Dateneingabe, Benutzerrechte, Sicherheit, Betrieb und Updates. Und jemand muss dafür einstehen, wenn der Plan für morgen fehlt.', 'ai.4a': 'Ihr Team baut, betreibt und repariert es.', 'ai.4b': 'Sofort nutzbar, gewartet und betreut.',
  'ai.end': 'Auch wenn KI eine Brücke in Minuten zeichnen kann, unterschreiben soll trotzdem ein Ingenieur.',
};

export const whyMarkup: MarkupText<keyof typeof vi> = { vi, de };
