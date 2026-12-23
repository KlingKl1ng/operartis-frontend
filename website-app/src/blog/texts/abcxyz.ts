// The body of the article. Its headline and first words are in ../articles.ts.
import type { Lang } from '../../site/language';
import type { ArticleText } from '../article';

export const abcxyzText: Record<Lang, ArticleText> = {
  en: {
    why: {
      title: 'Why items should not be treated alike',
      before: [
        'In most businesses a small share of the items carries most of the value. Often around a fifth of the items makes up four fifths of the turnover, while a long tail of other items adds very little. Items also differ in how they sell: some move steadily every month, others in bursts nobody can predict.',
        'Planning time and working capital are limited. If every item gets the same review, the same safety stock rule and the same attention, the important ones get too little and the unimportant ones get too much. Classifying the items first shows where effort pays off.',
      ],
    },
    where: {
      title: 'Where the classification is used',
      before: [
        'ABC-XYZ sorts items on two questions: how much value they carry (A, B, C) and how regular their demand is (X, Y, Z). The nine resulting groups feed several decisions:',
      ],
      list: [
        'Inventory: high service levels for valuable, steady items; lean stock or make-to-order for erratic items of low value.',
        'Forecasting: automatic methods where demand is regular, a planner’s judgement where it is not.',
        'Purchasing: frequent review and close supplier contact for A items, simple rules with large lots for C items.',
        'Warehouse and counting: the best locations and the most frequent stock counts for the items that matter most.',
        'Assortment: candidates for delisting are found among items that are both low in value and unpredictable.',
      ],
    },
    who: {
      title: 'Who needs an ABC-XYZ analysis',
      before: [
        'Any company with more items than its planners can watch one by one: manufacturers, distributors, wholesalers and retailers. It is used by inventory and supply planners, purchasing managers, category managers and warehouse managers.',
        'It is worth doing in these cases:',
      ],
      list: [
        'The item list has grown to hundreds or thousands of entries.',
        'The same stock rule is applied to every item.',
        'Stock value is high, yet important items still run out.',
        'The last classification was done by hand, long ago, in a spreadsheet.',
      ],
    },
    tool: {
      title: 'How the Operartis ABC-XYZ Analysis helps',
      before: [
        'ABC-XYZ Analysis is the classification module of the Operartis platform. You upload an Excel or CSV file with your items, their unit cost and their demand per period, and it classifies every item in one run.',
      ],
      list: [
        'It ranks by value. Items are sorted by total value and split into A, B and C along the Pareto curve, with limits you can move.',
        'It measures regularity. The variation of demand decides whether an item is X (stable), Y (fluctuating) or Z (volatile), again with adjustable limits.',
        'It shows nine groups. The result is a matrix with the item count and value share of each group, a detailed list per item, and a report you can export.',
      ],
      pictures: [
        { src: './assets/blog-abcxyz-page-en.webp', width: 2016, height: 1442, alt: 'The Operartis ABC-XYZ Analysis showing a nine-field matrix from AX to CZ with item counts and value shares, next to a Pareto curve', caption: 'A sample list of 36 items. Every dot is one item, and each of the nine groups shows its share of the value. The curve beside it shows that 7 of the 36 items carry 76.8% of the value.' },
      ],
      after: [
        'The result is a short list of items that deserve close control, and a clear rule for the rest.',
      ],
    },
    end: { title: 'Try it on your own item list', text: 'Send us your item list, or ask for a walkthrough. We will show you the classification and what it means for your stock and your planning.' },
  },
  vi: {
    why: {
      title: 'Vì sao không nên xem mọi mã hàng như nhau',
      before: [
        'Ở hầu hết doanh nghiệp, một phần nhỏ mã hàng mang phần lớn giá trị. Thường thì khoảng một phần năm số mã hàng tạo ra bốn phần năm doanh số, còn một dãy dài các mã hàng khác đóng góp rất ít. Các mã hàng cũng khác nhau về biến động nhu cầu: có mã bán đều mỗi tháng, có mã lại bán theo từng đợt, hoặc theo mùa, theo xu hướng.',
        'Thời gian lập kế hoạch và vốn lưu động đều có hạn. Nếu mọi mã hàng được rà soát như nhau, dùng cùng một quy tắc tồn kho an toàn và nhận cùng mức độ quan tâm, thì những mã quan trọng lại nhận quá ít còn những mã không quan trọng nhận quá nhiều sự quan tâm. Phân loại mã hàng trước cho bạn biết nên tập trung sự quan tâm và công sức vào những mã hàng nào.',
      ],
    },
    where: {
      title: 'Kết quả phân loại được dùng ở đâu',
      before: [
        'ABC-XYZ phân loại mã hàng theo hai câu hỏi: mã hàng mang bao nhiêu giá trị (A, B, C) và nhu cầu của mã hàng biến động ra sao (X, Y, Z). Kết quả phân loại là cơ sở cho nhiều quyết định:',
      ],
      list: [
        'Tồn kho: mức phục vụ cao cho mã hàng giá trị lớn và bán đều; tồn kho tinh gọn hoặc làm theo đơn cho mã hàng giá trị thấp và thất thường.',
        'Dự báo: phương pháp tự động khi mã hàng nhu cầu đều đặn, áp dụng nhận định của người lập kế hoạch khi nhu cầu không đều.',
        'Mua hàng: rà soát thường xuyên và làm việc sát với nhà cung cấp cho nhóm A, quy tắc đơn giản với lô lớn cho nhóm C.',
        'Kho và kiểm kê: vị trí tốt nhất và tần suất kiểm kê cao nhất cho những mã hàng quan trọng nhất.',
        'Danh mục: các ứng viên để loại bỏ nằm trong nhóm vừa có giá trị thấp vừa khó dự đoán.',
      ],
    },
    who: {
      title: 'Ai cần phân tích ABC-XYZ',
      before: [
        'Mọi doanh nghiệp có nhiều mã hàng hơn mức người lập kế hoạch có thể theo dõi thủ công từng mã: nhà sản xuất, nhà phân phối, nhà bán buôn và nhà bán lẻ. Người dùng là nhân viên hoạch định tồn kho và cung ứng, trưởng bộ phận mua hàng, quản lý ngành hàng và quản lý kho.',
        'Phân tích ABC-XYZ nên được thực hiện trong các trường hợp sau:',
      ],
      list: [
        'Danh mục đã lên đến hàng trăm hoặc hàng nghìn mã hàng.',
        'Cùng một quy tắc tồn kho được áp dụng cho mọi mã hàng.',
        'Giá trị tồn kho cao, nhưng các mã hàng quan trọng vẫn hết hàng.',
        'Lần phân loại gần nhất được làm bằng tay, từ lâu, trong một bảng tính.',
      ],
    },
    tool: {
      title: 'Mô-đun Phân Tích ABC-XYZ của Operartis giúp gì',
      before: [
        'Phân Tích ABC-XYZ là mô-đun phân loại của nền tảng Operartis. Bạn tải lên một tệp Excel hoặc CSV gồm các mã hàng, đơn giá và nhu cầu theo từng kỳ, và mô-đun phân loại mọi mã hàng trong một lần chạy.',
      ],
      list: [
        'Xếp hạng theo giá trị. Các mã hàng được sắp theo tổng giá trị và chia thành A, B và C dọc theo đường cong Pareto, với các ngưỡng bạn có thể điều chỉnh.',
        'Đo độ đều đặn. Mức biến động của nhu cầu quyết định mã hàng thuộc nhóm X (ổn định), Y (dao động) hay Z (biến động mạnh), cũng với các ngưỡng điều chỉnh được.',
        'Cho thấy chín nhóm. Kết quả là ma trận chín ô với số mã hàng và tỷ trọng giá trị của từng nhóm, danh sách chi tiết theo từng mã, và báo cáo có thể xuất ra.',
      ],
      pictures: [
        { src: './assets/blog-abcxyz-page-vi.webp', width: 2016, height: 1442, alt: 'Mô-đun Phân Tích ABC-XYZ của Operartis hiển thị ma trận chín ô từ AX đến CZ với số mã hàng và tỷ trọng giá trị, bên cạnh đường cong Pareto', caption: 'Một danh mục mẫu gồm 36 mã hàng. Mỗi chấm là một mã hàng, và mỗi nhóm trong chín nhóm cho thấy tỷ trọng giá trị của nhóm đó. Đường cong bên cạnh cho thấy 7 trong 36 mã hàng chiếm 76,8% giá trị.' },
      ],
      after: [
        'Kết quả là một danh sách ngắn các mã hàng cần kiểm soát chặt, và một quy tắc rõ ràng cho phần còn lại.',
      ],
    },
    end: { title: 'Thử ngay với danh mục hàng của chính bạn', text: 'Hãy gửi cho chúng tôi danh mục hàng của bạn, hoặc yêu cầu một buổi Demo. Chúng tôi sẽ trình bày cho bạn kết quả phân loại và ý nghĩa của nó đối với tồn kho và việc lập kế hoạch của bạn.' },
  },
  de: {
    why: {
      title: 'Warum Artikel nicht gleich behandelt werden sollten',
      before: [
        'In den meisten Unternehmen trägt ein kleiner Teil der Artikel den größten Teil des Wertes. Oft macht rund ein Fünftel der Artikel vier Fünftel des Umsatzes aus, während eine lange Reihe weiterer Artikel sehr wenig beiträgt. Artikel unterscheiden sich auch darin, wie sie sich verkaufen: Manche laufen jeden Monat gleichmäßig, andere in Schüben, die niemand vorhersagen kann.',
        'Planungszeit und Kapital sind begrenzt. Bekommt jeder Artikel dieselbe Prüfung, dieselbe Sicherheitsbestandsregel und dieselbe Aufmerksamkeit, erhalten die wichtigen zu wenig und die unwichtigen zu viel. Eine Klassifizierung zeigt vorab, wo sich der Aufwand lohnt.',
      ],
    },
    where: {
      title: 'Wo die Klassifizierung gebraucht wird',
      before: [
        'ABC-XYZ sortiert Artikel nach zwei Fragen: wie viel Wert sie tragen (A, B, C) und wie regelmäßig ihr Bedarf ist (X, Y, Z). Die neun entstehenden Gruppen fließen in mehrere Entscheidungen ein:',
      ],
      list: [
        'Bestand: hohe Servicegrade für wertvolle, gleichmäßige Artikel; schlanker Bestand oder Auftragsfertigung für unregelmäßige Artikel mit geringem Wert.',
        'Prognose: automatische Verfahren bei regelmäßigem Bedarf, das Urteil eines Planers, wo er unregelmäßig ist.',
        'Einkauf: häufige Überprüfung und enger Lieferantenkontakt für A-Artikel, einfache Regeln mit großen Losen für C-Artikel.',
        'Lager und Inventur: die besten Lagerplätze und die häufigsten Zählungen für die wichtigsten Artikel.',
        'Sortiment: Kandidaten für die Auslistung finden sich unter Artikeln, die wenig Wert tragen und zugleich unberechenbar sind.',
      ],
    },
    who: {
      title: 'Wer eine ABC-XYZ-Analyse braucht',
      before: [
        'Jedes Unternehmen mit mehr Artikeln, als seine Planer einzeln beobachten können: Hersteller, Distributoren, Großhändler und Einzelhändler. Genutzt wird sie von Bestands- und Versorgungsplanern, Einkaufsleitern, Category Managern und Lagerleitern.',
        'Sie lohnt sich in diesen Fällen:',
      ],
      list: [
        'Die Artikelliste ist auf Hunderte oder Tausende Einträge gewachsen.',
        'Für jeden Artikel gilt dieselbe Bestandsregel.',
        'Der Bestandswert ist hoch, und trotzdem gehen wichtige Artikel aus.',
        'Die letzte Klassifizierung entstand von Hand, vor langer Zeit, in einer Tabelle.',
      ],
    },
    tool: {
      title: 'Wie die ABC-XYZ-Analyse von Operartis hilft',
      before: [
        'Die ABC-XYZ-Analyse ist das Klassifizierungsmodul der Operartis-Plattform. Sie laden eine Excel- oder CSV-Datei mit Ihren Artikeln, deren Stückkosten und dem Bedarf je Periode hoch, und jeder Artikel wird in einem Lauf klassifiziert.',
      ],
      list: [
        'Sie ordnet nach Wert. Artikel werden nach Gesamtwert sortiert und entlang der Pareto-Kurve in A, B und C geteilt, mit Grenzen, die Sie verschieben können.',
        'Sie misst die Regelmäßigkeit. Die Schwankung des Bedarfs entscheidet, ob ein Artikel X (stabil), Y (schwankend) oder Z (stark schwankend) ist, ebenfalls mit einstellbaren Grenzen.',
        'Sie zeigt neun Gruppen. Das Ergebnis ist eine Matrix mit Artikelzahl und Wertanteil jeder Gruppe, dazu eine Detailliste je Artikel und ein Bericht zum Export.',
      ],
      pictures: [
        { src: './assets/blog-abcxyz-page-de.webp', width: 2016, height: 1442, alt: 'Die ABC-XYZ-Analyse von Operartis mit einer Neun-Felder-Matrix von AX bis CZ samt Artikelzahlen und Wertanteilen, daneben eine Pareto-Kurve', caption: 'Eine Beispielliste mit 36 Artikeln. Jeder Punkt ist ein Artikel, und jede der neun Gruppen zeigt ihren Anteil am Wert. Die Kurve daneben zeigt, dass 7 der 36 Artikel 76,8 % des Werts tragen.' },
      ],
      after: [
        'Das Ergebnis ist eine kurze Liste von Artikeln, die enge Kontrolle verdienen, und eine klare Regel für den Rest.',
      ],
    },
    end: { title: 'Testen Sie es mit Ihrer eigenen Artikelliste', text: 'Schicken Sie uns Ihre Artikelliste oder vereinbaren Sie eine Vorführung. Wir zeigen Ihnen die Klassifizierung und was sie für Ihren Bestand und Ihre Planung bedeutet.' },
  },
};
