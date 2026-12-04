// The explanations behind the "i" next to the policy settings, shown in the help panel.
// Each language gives the same topics with the same blocks (see help.test.ts).
// The example figures come from the optimizer for one product: 20 units a day,
// spread 6, lead time 7 days, weekly review, 95% target, 500 runs over a year.
import type { LangCode } from '../../../app-shared/hooks';

export type HelpTopic = 'reviewPeriod' | 'orderInterval' | 'errorPersistence' | 'serviceLevel';
export const HELP_TOPICS: HelpTopic[] = ['reviewPeriod', 'orderInterval', 'errorPersistence', 'serviceLevel'];

export interface HelpBlock {
  heading?: string;
  text?: string;
  example?: string;
}

export interface HelpEntry {
  title: string;
  /** One sentence, shown also while the topic is closed. */
  short: string;
  blocks: HelpBlock[];
}

export interface HelpTexts {
  panelTitle: string;
  intro: string;
  example: string;
  /** Name of the "i" button; {0} is the setting. */
  open: string;
  close: string;
  entries: Record<HelpTopic, HelpEntry>;
}

const en: HelpTexts = {
  panelTitle: 'The settings explained',
  intro: 'The examples use one product: it sells about 20 units a day, an order takes 7 days to arrive, and stock is checked weekly unless said otherwise. The figures come from the optimizer.',
  example: 'Example',
  open: 'What does {0} mean?',
  close: 'Close',
  entries: {
    reviewPeriod: {
      title: 'Review period R',
      short: 'How often stock is checked and an order can be placed.',
      blocks: [
        { text: 'Orders are placed only on review days. At each review the stock position (on hand + on its way − owed) is compared with the reorder point s. At or below s, an order brings it up to S.' },
        { heading: 'Why it matters', text: 'Between two reviews nothing can be ordered. Stock has to last until the next review and then for the lead time: R + L days are at risk instead of L. A longer period therefore needs a higher s and more stock.' },
        { example: 'Same product, ordering at every review. Daily: s ≈ 158 and about 27 units in stock on average. Weekly: s ≈ 227 and 97. Every two weeks: s ≈ 306 and 176.' },
        { heading: 'How to choose', text: 'Use the rhythm in which you actually check stock and order from your supplier, for example every Monday = weekly.' },
      ],
    },
    orderInterval: {
      title: 'Order interval',
      short: 'About how often an order is placed, as a number of reviews. It sets the size of each order.',
      blocks: [
        { text: 'With a weekly review and a bi-weekly order interval you order at about every second review. The gap between s and S is set so that one order lasts about that long.' },
        { heading: 'Why it matters', text: 'Fewer, larger orders mean fewer deliveries and less ordering work, but more stock on average. The reorder point s hardly changes; S goes up.' },
        { example: '20 units a day, weekly review. Ordering every week: orders of about 140 units, 97 in stock on average. Every 2 weeks: about 280 units, 175 in stock. Every 4 weeks: about 560 units, 328 in stock.' },
        { heading: 'How to choose', text: 'Start from how often you want deliveries, or from the order size your supplier prefers. A minimum order quantity can make orders larger anyway.' },
      ],
    },
    errorPersistence: {
      title: 'Forecast error persistence',
      short: 'Whether a forecast that is off in one period tends to be off the same way in the next.',
      blocks: [
        { text: 'Every forecast misses a little. If the misses are independent, a strong day is often followed by a weak one, and they cancel out over the lead time. If they persist, a week above the forecast tends to stay above it, and the misses add up.' },
        { heading: 'What the value means', text: 'The share of one period’s miss that carries into the next. The period is the forecast’s own: a day for a daily forecast, a week for a weekly one. 0: none. 0.5: about half. 0.7: most of it.' },
        { example: 'Forecast 20 a day, lead time 7 days. Independent misses of ±6 a day mostly cancel out over the week. With 0.7, a run of +5 a day can last the whole week: 35 units more than planned. To keep 95%, average stock rises from 97 (none) to 109 (0.3), 122 (0.5) and 140 (0.7).' },
        { heading: 'How to choose', text: 'If the input comes from a forecast run, choose “From forecast report”: the value is measured on the run’s past forecasts. Otherwise start with None, and try Medium if stockouts tend to come in streaks.' },
      ],
    },
    serviceLevel: {
      title: 'Target service level',
      short: 'The service the policy must reach at least. The optimizer finds the smallest safety stock that reaches it.',
      blocks: [
        { text: 'The target can count service in three ways. The results always show all three; the one chosen is the one the policy is tuned for.' },
        { heading: 'α_c: cycles without a stockout', text: 'A cycle is the time from one delivery to the next. It fails if any customer demand had to wait during it.', example: 'Weekly deliveries give about 52 cycles a year. α_c = 95% allows a shortage in at most 2 or 3 of them.' },
        { heading: 'α_p: days without a stockout', text: 'A day fails if demand is still waiting at its end.', example: 'Over 365 days, α_p = 95% allows up to about 18 days with demand waiting.' },
        { heading: 'β: fill rate', text: 'The share of the units demanded that are delivered from stock at once.', example: 'Customers order 7,300 units in a year. β = 95% means at least 6,935 are delivered at once and at most 365 later.' },
        { heading: 'Which one?', text: 'α_c is the strictest: one missing unit fails a whole cycle. α_p and β are more lenient at the same percentage. For the example product at 95%, average stock is about 97 units for α_c, 74 for α_p and 65 for β. About 99% for α_p asks roughly what 95% for α_c asks.' },
      ],
    },
  },
};

const vi: HelpTexts = {
  panelTitle: 'Giải thích các thiết lập',
  intro: 'Các ví dụ dùng cùng một sản phẩm: bán khoảng 20 đơn vị mỗi ngày, hàng về 7 ngày sau khi đặt, và kiểm kho hằng tuần nếu không nói khác. Các con số do bộ tối ưu tính ra.',
  example: 'Ví dụ',
  open: '{0} nghĩa là gì?',
  close: 'Đóng',
  entries: {
    reviewPeriod: {
      title: 'Kỳ kiểm kho R',
      short: 'Bao lâu kiểm tra tồn kho một lần, và chỉ khi đó mới có thể đặt hàng.',
      blocks: [
        { text: 'Chỉ đặt hàng vào ngày kiểm kho. Mỗi lần kiểm, vị thế tồn kho (tồn thực tế + hàng đang về − nợ đơn) được so với điểm đặt hàng s. Nếu bằng hoặc thấp hơn s, một đơn hàng nâng nó lên đến S.' },
        { heading: 'Vì sao quan trọng', text: 'Giữa hai lần kiểm không thể đặt hàng. Tồn kho phải đủ đến lần kiểm sau và thêm thời gian giao hàng: rủi ro kéo dài R + L ngày thay vì L ngày. Vì vậy kỳ kiểm càng dài thì s càng cao và tồn kho càng nhiều.' },
        { example: 'Cùng sản phẩm, đặt hàng ở mỗi lần kiểm. Hằng ngày: s ≈ 158 và tồn kho trung bình khoảng 27 đơn vị. Hằng tuần: s ≈ 227 và 97. Hai tuần một lần: s ≈ 306 và 176.' },
        { heading: 'Chọn thế nào', text: 'Dùng đúng nhịp bạn thực sự kiểm kho và đặt hàng với nhà cung cấp, ví dụ mỗi thứ Hai = hằng tuần.' },
      ],
    },
    orderInterval: {
      title: 'Kỳ đặt hàng',
      short: 'Khoảng bao lâu đặt một đơn, tính bằng số lần kiểm kho. Nó quyết định cỡ mỗi đơn hàng.',
      blocks: [
        { text: 'Với kỳ kiểm hằng tuần và kỳ đặt hàng hai tuần, bạn đặt hàng khoảng ở mỗi lần kiểm thứ hai. Khoảng cách giữa s và S được chọn sao cho một đơn đủ dùng trong khoảng thời gian đó.' },
        { heading: 'Vì sao quan trọng', text: 'Ít đơn hơn nhưng lớn hơn nghĩa là ít lần nhận hàng và ít công đặt hàng hơn, nhưng tồn kho trung bình cao hơn. Điểm đặt hàng s gần như không đổi; S tăng lên.' },
        { example: '20 đơn vị mỗi ngày, kiểm hằng tuần. Đặt mỗi tuần: mỗi đơn khoảng 140 đơn vị, tồn kho trung bình 97. Mỗi 2 tuần: khoảng 280 đơn vị, tồn kho 175. Mỗi 4 tuần: khoảng 560 đơn vị, tồn kho 328.' },
        { heading: 'Chọn thế nào', text: 'Bắt đầu từ tần suất bạn muốn nhận hàng, hoặc cỡ đơn nhà cung cấp ưa thích. Số lượng đặt tối thiểu có thể làm đơn lớn hơn.' },
      ],
    },
    errorPersistence: {
      title: 'Độ kéo dài sai số dự báo',
      short: 'Khi dự báo lệch ở một kỳ, kỳ sau có xu hướng lệch cùng chiều hay không.',
      blocks: [
        { text: 'Dự báo nào cũng sai một chút. Nếu các sai lệch độc lập, một ngày bán mạnh thường đi kèm một ngày bán yếu, và chúng bù trừ nhau trong thời gian giao hàng. Nếu sai lệch kéo dài, một tuần bán vượt dự báo thường tiếp tục vượt, và sai lệch cộng dồn.' },
        { heading: 'Giá trị nghĩa là gì', text: 'Là phần sai lệch của một kỳ truyền sang kỳ sau. Kỳ là kỳ của chính dự báo: một ngày với dự báo theo ngày, một tuần với dự báo theo tuần. 0: không có. 0,5: khoảng một nửa. 0,7: phần lớn.' },
        { example: 'Dự báo 20 mỗi ngày, giao hàng 7 ngày. Sai lệch độc lập ±6 mỗi ngày phần lớn bù trừ nhau trong tuần. Với 0,7, mức vượt +5 mỗi ngày có thể kéo dài cả tuần: nhiều hơn kế hoạch 35 đơn vị. Để giữ 95%, tồn kho trung bình tăng từ 97 (không) lên 109 (0,3), 122 (0,5) và 140 (0,7).' },
        { heading: 'Chọn thế nào', text: 'Nếu dữ liệu đến từ một lần chạy dự báo, hãy chọn “Từ báo cáo dự báo”: giá trị được đo trên các dự báo trong quá khứ của lần chạy đó. Nếu không, bắt đầu với “Không”, và thử “Trung bình” nếu hết hàng thường xảy ra nhiều ngày liền.' },
      ],
    },
    serviceLevel: {
      title: 'Mức dịch vụ mục tiêu',
      short: 'Mức phục vụ tối thiểu chính sách phải đạt. Bộ tối ưu tìm lượng tồn kho an toàn nhỏ nhất đạt được mức đó.',
      blocks: [
        { text: 'Mục tiêu có thể tính mức phục vụ theo ba cách. Kết quả luôn hiển thị cả ba; cách được chọn là cách dùng để tinh chỉnh chính sách.' },
        { heading: 'α_c: chu kỳ không hết hàng', text: 'Một chu kỳ là khoảng thời gian từ lần nhận hàng này đến lần sau. Chu kỳ bị tính là thất bại nếu có nhu cầu của khách phải chờ trong chu kỳ đó.', example: 'Nhận hàng hằng tuần cho khoảng 52 chu kỳ mỗi năm. α_c = 95% cho phép thiếu hàng trong tối đa 2 đến 3 chu kỳ.' },
        { heading: 'α_p: ngày không hết hàng', text: 'Một ngày bị tính là thất bại nếu cuối ngày vẫn còn nhu cầu đang chờ.', example: 'Trong 365 ngày, α_p = 95% cho phép tối đa khoảng 18 ngày có nhu cầu phải chờ.' },
        { heading: 'β: tỷ lệ đáp ứng', text: 'Tỷ lệ số đơn vị khách đặt được giao ngay từ tồn kho.', example: 'Khách đặt 7.300 đơn vị trong năm. β = 95% nghĩa là ít nhất 6.935 đơn vị được giao ngay và tối đa 365 đơn vị giao muộn.' },
        { heading: 'Chọn cách nào?', text: 'α_c chặt nhất: thiếu một đơn vị cũng làm hỏng cả chu kỳ. α_p và β dễ hơn ở cùng một tỷ lệ. Với sản phẩm ví dụ ở mức 95%, tồn kho trung bình khoảng 97 đơn vị với α_c, 74 với α_p và 65 với β. α_p khoảng 99% đòi hỏi gần bằng α_c 95%.' },
      ],
    },
  },
};

const de: HelpTexts = {
  panelTitle: 'Die Einstellungen erklärt',
  intro: 'Die Beispiele verwenden ein Produkt: Es verkauft etwa 20 Stück pro Tag, eine Bestellung trifft nach 7 Tagen ein, und der Bestand wird wöchentlich geprüft, sofern nicht anders angegeben. Die Zahlen stammen aus dem Optimierer.',
  example: 'Beispiel',
  open: 'Was bedeutet {0}?',
  close: 'Schließen',
  entries: {
    reviewPeriod: {
      title: 'Prüfintervall R',
      short: 'Wie oft der Bestand geprüft wird und bestellt werden kann.',
      blocks: [
        { text: 'Bestellt wird nur an Prüftagen. Bei jeder Prüfung wird die Bestandsposition (Lagerbestand + unterwegs − Rückstand) mit dem Bestellpunkt s verglichen. Liegt sie bei s oder darunter, füllt eine Bestellung sie bis S auf.' },
        { heading: 'Warum es wichtig ist', text: 'Zwischen zwei Prüfungen kann nicht bestellt werden. Der Bestand muss bis zur nächsten Prüfung und dann noch für die Lieferzeit reichen: R + L Tage sind im Risiko statt L. Ein längeres Intervall braucht daher ein höheres s und mehr Bestand.' },
        { example: 'Dasselbe Produkt, Bestellung bei jeder Prüfung. Täglich: s ≈ 158 und im Schnitt etwa 27 Stück am Lager. Wöchentlich: s ≈ 227 und 97. Alle zwei Wochen: s ≈ 306 und 176.' },
        { heading: 'Wie wählen', text: 'Nehmen Sie den Rhythmus, in dem Sie tatsächlich den Bestand prüfen und beim Lieferanten bestellen, z. B. jeden Montag = wöchentlich.' },
      ],
    },
    orderInterval: {
      title: 'Bestellzyklus',
      short: 'Etwa wie oft bestellt wird, als Anzahl Prüfungen. Er bestimmt die Größe jeder Bestellung.',
      blocks: [
        { text: 'Bei wöchentlicher Prüfung und zweiwöchentlichem Bestellzyklus bestellen Sie etwa bei jeder zweiten Prüfung. Der Abstand zwischen s und S wird so gewählt, dass eine Bestellung etwa so lange reicht.' },
        { heading: 'Warum es wichtig ist', text: 'Weniger, größere Bestellungen bedeuten weniger Lieferungen und weniger Bestellaufwand, aber im Schnitt mehr Bestand. Der Bestellpunkt s ändert sich kaum; S steigt.' },
        { example: '20 Stück pro Tag, wöchentliche Prüfung. Jede Woche bestellen: Bestellungen von etwa 140 Stück, im Schnitt 97 am Lager. Alle 2 Wochen: etwa 280 Stück, 175 am Lager. Alle 4 Wochen: etwa 560 Stück, 328 am Lager.' },
        { heading: 'Wie wählen', text: 'Gehen Sie davon aus, wie oft Sie beliefert werden möchten oder welche Bestellmenge Ihr Lieferant bevorzugt. Eine Mindestbestellmenge kann Bestellungen ohnehin vergrößern.' },
      ],
    },
    errorPersistence: {
      title: 'Fehlerpersistenz',
      short: 'Ob eine Prognose, die in einer Periode danebenliegt, in der nächsten in dieselbe Richtung danebenliegt.',
      blocks: [
        { text: 'Jede Prognose liegt etwas daneben. Sind die Abweichungen unabhängig, folgt auf einen starken Tag oft ein schwacher, und sie gleichen sich über die Lieferzeit aus. Halten sie an, bleibt eine Woche über der Prognose meist darüber, und die Abweichungen summieren sich.' },
        { heading: 'Was der Wert bedeutet', text: 'Der Anteil der Abweichung einer Periode, der in die nächste übergeht. Die Periode ist die der Prognose: ein Tag bei einer Tagesprognose, eine Woche bei einer Wochenprognose. 0: nichts. 0,5: etwa die Hälfte. 0,7: der größte Teil.' },
        { example: 'Prognose 20 pro Tag, Lieferzeit 7 Tage. Unabhängige Abweichungen von ±6 pro Tag gleichen sich über die Woche weitgehend aus. Bei 0,7 kann ein Plus von 5 pro Tag die ganze Woche anhalten: 35 Stück mehr als geplant. Für dieselben 95 % steigt der Bestand im Schnitt von 97 (keine) auf 109 (0,3), 122 (0,5) und 140 (0,7).' },
        { heading: 'Wie wählen', text: 'Stammen die Daten aus einem Prognoselauf, wählen Sie „Aus Prognosebericht“: Der Wert ist an den früheren Prognosen des Laufs gemessen. Sonst beginnen Sie mit „Keine“ und versuchen „Mittel“, wenn Fehlbestände gehäuft hintereinander auftreten.' },
      ],
    },
    serviceLevel: {
      title: 'Ziel-Servicelevel',
      short: 'Der Service, den die Politik mindestens erreichen muss. Der Optimierer sucht den kleinsten Sicherheitsbestand, der ihn erreicht.',
      blocks: [
        { text: 'Das Ziel kann den Service auf drei Arten zählen. Die Ergebnisse zeigen immer alle drei; die gewählte ist die, auf die die Politik abgestimmt wird.' },
        { heading: 'α_c: Zyklen ohne Fehlbestand', text: 'Ein Zyklus ist die Zeit von einer Lieferung zur nächsten. Er gilt als verfehlt, wenn darin Kundennachfrage warten musste.', example: 'Wöchentliche Lieferungen ergeben etwa 52 Zyklen im Jahr. α_c = 95 % erlaubt einen Fehlbestand in höchstens 2 bis 3 davon.' },
        { heading: 'α_p: Tage ohne Fehlbestand', text: 'Ein Tag gilt als verfehlt, wenn an seinem Ende noch Nachfrage wartet.', example: 'Über 365 Tage erlaubt α_p = 95 % bis zu etwa 18 Tage mit wartender Nachfrage.' },
        { heading: 'β: Füllrate', text: 'Der Anteil der nachgefragten Stück, der sofort ab Lager geliefert wird.', example: 'Kunden bestellen 7.300 Stück im Jahr. β = 95 % heißt: mindestens 6.935 werden sofort geliefert, höchstens 365 später.' },
        { heading: 'Welches?', text: 'α_c ist am strengsten: ein fehlendes Stück verfehlt einen ganzen Zyklus. α_p und β sind beim selben Prozentsatz milder. Für das Beispielprodukt bei 95 % liegt der Bestand im Schnitt bei etwa 97 Stück für α_c, 74 für α_p und 65 für β. Etwa 99 % für α_p verlangt ungefähr so viel wie 95 % für α_c.' },
      ],
    },
  },
};

export const HELP: Record<LangCode, HelpTexts> = { en, vi, de };
