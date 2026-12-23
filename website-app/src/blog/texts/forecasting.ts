// The body of the article. Its headline and first words are in ../articles.ts.
import type { Lang } from '../../site/language';
import type { ArticleText } from '../article';

export const forecastingText: Record<Lang, ArticleText> = {
  en: {
    why: {
      title: 'Why forecast at all',
      before: [
        'A business has to decide before it knows. Raw material is ordered weeks before it is used, shifts are planned before orders arrive, and stock is placed before customers ask for it. Each of those decisions rests on an assumption about future demand, whether anyone writes it down or not.',
        'A forecast makes that assumption explicit and measurable. When it is too high, money sits in stock that does not sell. When it is too low, shelves are empty and customers go elsewhere. A better forecast does not remove uncertainty, but it reduces both kinds of cost.',
      ],
    },
    where: {
      title: 'Where the forecast is used',
      before: [
        'One demand figure feeds almost every plan in the company:',
      ],
      list: [
        'Purchasing: how much to order, and when.',
        'Production: which products to make, and how much capacity to reserve.',
        'Inventory: how much safety stock each item needs.',
        'Logistics: how much warehouse space and transport to book.',
        'Finance: the revenue and cash a budget can count on.',
      ],
      after: [
        'If each department works from its own guess, the plans contradict each other. One shared forecast keeps them aligned.',
      ],
    },
    who: {
      title: 'Who needs a forecasting tool',
      before: [
        'Any business that buys or makes goods before they are sold: manufacturers, distributors, wholesalers and retailers. The people who feel it most are demand and supply planners, purchasing and production managers, and the owners of growing companies who still do this work themselves.',
        'A spreadsheet is enough for a handful of products. It stops being enough in these cases:',
      ],
      list: [
        'The range grows to hundreds of items, and nobody has time to look at each one.',
        'Products behave differently: some sell steadily, some are seasonal, some are growing or fading.',
        'Nobody can say how accurate last quarter’s forecast was.',
      ],
    },
    tool: {
      title: 'How the Operartis forecaster helps',
      before: [
        'The Machine-Learning Forecaster is the demand module of the Operartis platform. You upload your sales history as an Excel or CSV file, and it returns a forecast for every item.',
      ],
      list: [
        'It treats each item separately. Several forecasting models compete on every item, and the most accurate one is used.',
        'It checks itself. Before forecasting the future, it forecasts recent periods it was not shown and compares the result with what you really sold.',
        'It shows its work. You see the forecast, the test and the size of the error for each item, and can export everything to Excel.',
      ],
      pictures: [
        { src: './assets/blog-forecaster-page-en.webp', width: 2016, height: 1442, alt: 'One item in the Operartis forecaster: a chart with its sales history, the forecast tested against actual sales and the forecast for the next six months, the error figures above it and all items in a list beside it', caption: 'One item in the forecaster. The black line is what was sold. In the tested months, the red hatching shows how far the forecast was off. The gold line is the forecast for the next six months, with its likely range. Sample data.' },
      ],
      after: [
        'The result is a forecast with a known error, which is what planning needs: a number, and a measure of how far to trust it.',
      ],
    },
    end: { title: 'Try it on your own sales history', text: 'Send us a sample of your data, or ask for a walkthrough. We will show you the forecast, the test behind it and what it means for your planning.' },
  },
  vi: {
    why: {
      title: 'Vì sao cần dự báo',
      before: [
        'Trong quản trị, doanh nghiệp thường phải đưa ra các quyết định không chắc chắn. Ví dụ, nguyên liệu cần được đặt mua nhiều tuần trước khi được dùng tới, ca làm việc cần được sắp xếp trước khi đơn hàng về, và hàng cần được đưa vào kho trước khi có khách hỏi mua. Mỗi quyết định như vậy đều phải dựa trên những giả định về nhu cầu trong tương lai.',
        'Dự báo biến những giả định đó thành những con số cụ thể phục vụ cho mục đích kiểm tra và đo lường, cũng như hỗ trợ đưa ra quyết định. Khi dự báo quá cao, tiền vốn sẽ nằm trong hàng tồn kho không bán được. Khi dự báo quá thấp, kệ hàng trống sẽ khiến khách hàng tìm đến những nhà bán hàng khác. Một dự báo tốt tuy không thể xóa bỏ hoàn toàn được sự bất định, nhưng có thể giảm thiểu được rủi ro từ sự bất định, từ đó giúp doanh nghiệp đưa ra các quyết định tốt hơn, giảm thiểu sự lãng phí.',
      ],
    },
    where: {
      title: 'Dự báo được dùng ở đâu',
      before: [
        'Dự báo nhu cầu là đầu vào cho gần như mọi kế hoạch trong doanh nghiệp:',
      ],
      list: [
        'Mua hàng: nên đặt bao nhiêu và khi nào.',
        'Sản xuất: nên làm sản phẩm nào và cần dành bao nhiêu công suất.',
        'Tồn kho: mỗi mã hàng cần bao nhiêu tồn kho an toàn.',
        'Logistics: cần thuê bao nhiêu diện tích kho và trang bị bao nhiêu trang thiết bị và phương tiện vận tải.',
        'Tài chính: doanh thu và dòng tiền mà ngân sách có thể dựa vào.',
      ],
      after: [
        'Nếu mỗi phòng ban trong một doanh nghiệp dùng một phỏng đoán riêng, các kế hoạch sẽ mâu thuẫn nhau. Một dự báo được đưa ra từ ban quản lý và được chia sẻ giữa các phòng ban sẽ giúp doanh nghiệp thiết lập các kế hoạch kinh doanh đồng nhất dựa trên mục tiêu được đưa ra trong dự báo.',
      ],
    },
    who: {
      title: 'Ai cần công cụ dự báo',
      before: [
        'Nhà sản xuất, nhà phân phối, nhà bán buôn và nhà bán lẻ, hay nhà cung cấp, dự báo nhu cầu luôn cần thiết cho mọi doanh nghiệp. Những người chịu ảnh hưởng nhiều nhất là nhân viên hoạch định nhu cầu và cung ứng, trưởng bộ phận mua hàng và sản xuất, và chủ các doanh nghiệp đang phát triển, những người vẫn tự mình làm công việc dự báo.',
        'Bảng tính chỉ đủ khi dự báo cho một số lượng ít sản phẩm. Bảng tính sẽ không còn đủ trong các trường hợp sau:',
      ],
      list: [
        'Danh mục lên đến hàng trăm mã hàng và không ai có thời gian lập dự báo cho từng mã.',
        'Các sản phẩm có lịch sử biến động nhu cầu khác nhau: có mặt hàng bán đều, có mặt hàng theo mùa, có mặt hàng đang tăng hoặc đang giảm.',
        'Không ai trả lời được dự báo quý trước chính xác đến đâu.',
        'Triển khai và so sánh nhiều thuật toán dự báo khác nhau, và chọn thuật toán tốt nhất cho từng mã hàng.',
      ],
    },
    tool: {
      title: 'Công cụ dự báo của Operartis giúp gì',
      before: [
        'Dự Báo Học Máy là mô-đun dự báo nhu cầu của nền tảng Operartis dựa trên nhiều thuật toán dự báo khác nhau từ cổ điển đến hiện đại và thuật toán học máy. Bạn tải lên lịch sử bán hàng dưới dạng tệp Excel hoặc CSV, và công cụ trả về dự báo cho từng mã hàng.',
      ],
      list: [
        'Dự báo riêng cho từng mã hàng. Nhiều mô hình dự báo cạnh tranh trên mỗi mã hàng, và mô hình chính xác nhất được chọn.',
        'Tự kiểm tra. Trước khi bắt đầu dự báo nhu cầu thật trong tương lai, công cụ dự báo thử nghiệm với những kỳ gần nhất trong quá khứ được làm mờ thông tin với giả định rằng công cụ đang dự báo nhu cầu thật của tương lai, rồi so với con số thực tế của các kỳ kiểm định đó để kiểm tra sai số dự báo và đánh giá chất lượng của các mô hình dự báo.',
        'Minh bạch. Bạn thấy dự báo, phép kiểm tra và mức sai số của từng mã hàng, và có thể xuất tất cả ra Excel.',
        'Lưu trữ. Dữ liệu và kết quả dự báo được lưu trữ bảo mật trong nền tảng Operartis Cloud, và có thể truy xuất bất cứ lúc nào.',
      ],
      pictures: [
        { src: './assets/blog-forecaster-page-vi.webp', width: 2016, height: 1442, alt: 'Một mã hàng trong công cụ dự báo Operartis: biểu đồ gồm lịch sử bán hàng, dự báo được kiểm tra so với doanh số thực và dự báo cho sáu tháng tới, các chỉ số sai số ở phía trên và danh sách mọi mã hàng ở bên cạnh', caption: 'Một mã hàng trong công cụ dự báo. Đường đen là số đã bán. Ở các tháng kiểm tra, phần gạch chéo đỏ cho thấy dự báo lệch bao nhiêu. Đường vàng là dự báo cho sáu tháng tới, kèm khoảng giá trị có thể xảy ra. Dữ liệu minh họa.' },
      ],
      after: [
        'Kết quả dự báo chắc chắn sẽ luôn có sai số, đây là thông tin mà việc lập kế hoạch cần: những con số cụ thể, và thước đo cho biết mực độ tin cậy của kết quả dự báo.',
      ],
    },
    end: { title: 'Thử ngay với dữ liệu bán hàng của bạn', text: 'Hãy gửi cho chúng tôi một mẫu dữ liệu, hoặc yêu cầu một buổi Demo. Chúng tôi sẽ trình bày cho bạn công cụ dự báo của Operartis, phép kiểm định và ý nghĩa của dự báo đối với kế hoạch của bạn.' },
  },
  de: {
    why: {
      title: 'Warum überhaupt prognostizieren',
      before: [
        'Ein Unternehmen muss entscheiden, bevor es Gewissheit hat. Rohmaterial wird Wochen vor dem Verbrauch bestellt, Schichten werden geplant, bevor Aufträge eingehen, und Ware wird eingelagert, bevor Kunden danach fragen. Jede dieser Entscheidungen beruht auf einer Annahme über den künftigen Bedarf, ob sie jemand aufschreibt oder nicht.',
        'Eine Prognose macht diese Annahme ausdrücklich und messbar. Ist sie zu hoch, liegt Geld in Beständen, die sich nicht verkaufen. Ist sie zu niedrig, sind Regale leer und Kunden kaufen woanders. Eine bessere Prognose beseitigt die Unsicherheit nicht, aber sie senkt beide Arten von Kosten.',
      ],
    },
    where: {
      title: 'Wo die Prognose gebraucht wird',
      before: [
        'Eine Bedarfszahl fließt in fast jeden Plan des Unternehmens ein:',
      ],
      list: [
        'Einkauf: wie viel bestellt wird und wann.',
        'Produktion: welche Produkte gefertigt werden und wie viel Kapazität reserviert wird.',
        'Bestand: wie viel Sicherheitsbestand jeder Artikel braucht.',
        'Logistik: wie viel Lagerfläche und Transport gebucht wird.',
        'Finanzen: mit welchem Umsatz und welcher Liquidität ein Budget rechnen kann.',
      ],
      after: [
        'Arbeitet jede Abteilung mit ihrer eigenen Schätzung, widersprechen sich die Pläne. Eine gemeinsame Prognose hält sie zusammen.',
      ],
    },
    who: {
      title: 'Wer ein Prognose&shy;werkzeug braucht',
      before: [
        'Jedes Unternehmen, das Ware kauft oder herstellt, bevor sie verkauft ist: Hersteller, Distributoren, Großhändler und Einzelhändler. Am stärksten spüren es Bedarfs- und Versorgungsplaner, Einkaufs- und Produktionsleiter sowie Inhaber wachsender Unternehmen, die diese Arbeit noch selbst erledigen.',
        'Für eine Handvoll Produkte reicht eine Tabelle. In diesen Fällen reicht sie nicht mehr:',
      ],
      list: [
        'Das Sortiment wächst auf Hunderte Artikel, und niemand hat Zeit, jeden einzeln anzusehen.',
        'Die Produkte verhalten sich unterschiedlich: Manche laufen gleichmäßig, manche saisonal, manche wachsen oder laufen aus.',
        'Niemand kann sagen, wie genau die Prognose des letzten Quartals war.',
      ],
    },
    tool: {
      title: 'Wie der Forecaster von Operartis hilft',
      before: [
        'Der Machine-Learning Forecaster ist das Bedarfsmodul der Operartis-Plattform. Sie laden Ihre Verkaufshistorie als Excel- oder CSV-Datei hoch und erhalten eine Prognose für jeden Artikel.',
      ],
      list: [
        'Er behandelt jeden Artikel einzeln. Mehrere Prognosemodelle treten je Artikel gegeneinander an, und das genaueste wird verwendet.',
        'Er prüft sich selbst. Bevor er die Zukunft prognostiziert, prognostiziert er jüngste Perioden, die ihm nicht gezeigt wurden, und vergleicht das Ergebnis mit Ihren tatsächlichen Verkäufen.',
        'Er legt seine Arbeit offen. Sie sehen Prognose, Test und Fehlergröße je Artikel und können alles nach Excel exportieren.',
      ],
      pictures: [
        { src: './assets/blog-forecaster-page-de.webp', width: 2016, height: 1442, alt: 'Ein Artikel im Forecaster von Operartis: ein Diagramm mit der Verkaufshistorie, der Prognose im Test gegen tatsächliche Verkäufe und der Prognose für die nächsten sechs Monate, darüber die Fehlerwerte, daneben die Liste aller Artikel', caption: 'Ein Artikel im Forecaster. Die schwarze Linie zeigt die tatsächlichen Verkäufe. In den Testmonaten zeigt die rote Schraffur, wie weit die Prognose danebenlag. Die goldene Linie ist die Prognose für die nächsten sechs Monate mit ihrer wahrscheinlichen Spanne. Beispieldaten.' },
      ],
      after: [
        'Das Ergebnis ist eine Prognose mit bekanntem Fehler, also genau das, was Planung braucht: eine Zahl und ein Maß dafür, wie weit man ihr trauen kann.',
      ],
    },
    end: { title: 'Testen Sie es mit Ihren eigenen Verkaufsdaten', text: 'Schicken Sie uns einen Auszug Ihrer Daten oder vereinbaren Sie eine Vorführung. Wir zeigen Ihnen die Prognose, den Test dahinter und was beides für Ihre Planung bedeutet.' },
  },
};
