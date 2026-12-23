// The body of the article. Its headline and first words are in ../articles.ts.
import type { Lang } from '../../site/language';
import type { ArticleText } from '../article';

export const inventoryText: Record<Lang, ArticleText> = {
  en: {
    why: {
      title: 'Why inventory is a balancing act',
      before: [
        'Stock exists because supply takes time and demand is uncertain. An order placed today arrives days or weeks later, and nobody knows exactly what customers will buy in between. Inventory is the buffer that covers that gap.',
        'The buffer has a price on both sides. Too much stock ties up cash, fills the warehouse and ages on the shelf. Too little means empty shelves, lost sales and rush orders. The right level depends on how variable demand is, how long replenishment takes and how often you are willing to run out, and it is different for every item.',
      ],
    },
    where: {
      title: 'Where inventory decisions come up',
      before: [
        'At every point where goods wait between two steps of the supply chain:',
      ],
      list: [
        'Raw materials and components waiting for production.',
        'Finished goods in the factory warehouse.',
        'Stock in distribution centres and regional hubs.',
        'Shelves and back rooms in retail stores.',
        'Spare parts for maintenance and service.',
      ],
      after: [
        'At each of them, the same two numbers have to be set for every item: the stock level at which to reorder, and how much to order.',
      ],
    },
    who: {
      title: 'Who needs an inventory tool',
      before: [
        'Any company that holds stock: manufacturers, distributors, wholesalers and retailers. The decisions usually sit with inventory and supply planners, purchasing managers and warehouse managers, and finance watches the result because stock is working capital.',
        'Rules of thumb such as "keep two weeks of stock" stop working in these cases:',
      ],
      list: [
        'There are too many items to set by hand, and demand differs widely between them.',
        'Lead times are long or unreliable.',
        'Management asks for a service level, such as 95%, and nobody can say what stock that requires.',
        'Stockouts and overstock happen at the same time, on different items.',
      ],
    },
    tool: {
      title: 'How the Operartis Inventory Optimizer helps',
      before: [
        'The Inventory Optimizer is the inventory module of the Operartis platform. You give it the demand forecast for each item, the lead time and the service level you want, and it returns a reorder policy per item.',
      ],
      list: [
        'It starts from the forecast. It reads the Operartis forecast report directly, including how wrong the forecast has been, and sizes the safety stock from that error.',
        'It sets a clear policy. For each item you get a reorder point and an order-up-to level, checked at the review interval you choose.',
        'It tests the policy before you use it. A day-by-day simulation shows stock on hand, orders in transit, arrivals and any shortage, with the service level the policy achieves.',
      ],
      pictures: [
        { src: './assets/blog-inventory-page-en.webp', width: 2016, height: 1442, alt: 'The Operartis Inventory Optimizer showing a day-by-day simulation chart for one item with stock on hand, reorder level, order-up-to level, order arrivals and shortage days', caption: 'One item in the simulation: stock on hand, the reorder and order-up-to levels, order arrivals and, in red, the days with a shortage. Sample data.' },
      ],
      after: [
        'The result is a stock policy you can explain: what to reorder, when, and what service level to expect from it.',
      ],
    },
    end: { title: 'Try it on your own stock data', text: 'Send us a sample of your data, or ask for a walkthrough. We will show you the reorder policy, the simulation behind it and what it means for your stock levels.' },
  },
  vi: {
    why: {
      title: 'Vì sao tồn kho là bài toán của sự cân bằng',
      before: [
        'Tồn kho tồn tại vì cung ứng cần thời gian còn nhu cầu thì không chắc chắn. Một đơn đặt hôm nay sẽ về sau vài ngày hoặc vài tuần, và không ai biết chính xác số lượng hàng sẽ được tiêu thụ trong khoảng thời gian đó. Tồn kho an toàn chính là lớp đệm dự phòng trong khoảng thời gian trống ấy.',
        'Lớp đệm này cần phải được tính toán và xem xét đồng thời hai khía cạnh song song. Tồn kho quá nhiều thì đọng vốn, chiếm chỗ trong kho và hàng cũ dần trên kệ. Tồn kho quá ít thì kệ trống, mất doanh số và phải đặt hàng gấp. Mức tồn kho phù hợp phụ thuộc vào nhu cầu biến động ra sao, thời gian bổ sung hàng dài bao lâu và bạn chấp nhận hết hàng thường xuyên đến mức nào, và mỗi mã hàng có một mức khác nhau.',
      ],
    },
    where: {
      title: 'Quyết định tồn kho xuất hiện ở đâu',
      before: [
        'Ở mọi điểm mà hàng hóa phải chờ giữa hai bước của chuỗi cung ứng:',
      ],
      list: [
        'Nguyên liệu và linh kiện chờ đưa vào sản xuất.',
        'Thành phẩm trong kho nhà máy.',
        'Hàng tại trung tâm phân phối và kho khu vực.',
        'Kệ hàng và kho phía sau của cửa hàng bán lẻ.',
        'Phụ tùng thay thế cho bảo trì và dịch vụ.',
      ],
      after: [
        'Ở mỗi điểm, mỗi mã hàng đều cần hai con số: mức tồn kho để đặt hàng lại, và đặt bao nhiêu.',
      ],
    },
    who: {
      title: 'Ai cần công cụ tồn kho',
      before: [
        'Mọi doanh nghiệp có nhu cầu giữ hàng tồn: nhà sản xuất, nhà phân phối, nhà bán buôn và nhà bán lẻ. Các quyết định này thường thuộc về nhân viên hoạch định tồn kho và cung ứng, trưởng bộ phận mua hàng và quản lý kho, còn bộ phận tài chính theo dõi kết quả vì tồn kho chính là vốn lưu động.',
        'Các quy tắc kinh nghiệm như "giữ hai tuần hàng" không còn hiệu quả trong các trường hợp sau:',
      ],
      list: [
        'Có quá nhiều mã hàng để đặt mức bằng tay, và nhu cầu giữa các mã rất khác nhau.',
        'Thời gian giao hàng dài hoặc không ổn định.',
        'Ban lãnh đạo yêu cầu một mức phục vụ, ví dụ 95%, và không ai trả lời được cần bao nhiêu tồn kho cho mức đó.',
        'Hết hàng và thừa hàng xảy ra cùng lúc, ở những mã hàng khác nhau.',
      ],
    },
    tool: {
      title: 'Mô-đun Tối Ưu Hóa Tồn Kho của Operartis giúp gì',
      before: [
        'Tối Ưu Hóa Tồn Kho là mô-đun tồn kho của nền tảng Operartis. Bạn cung cấp dự báo nhu cầu cho từng mã hàng, thời gian giao hàng và mức phục vụ mong muốn, và mô-đun trả về chính sách đặt hàng lại cho từng mã.',
      ],
      list: [
        'Bắt đầu từ dự báo. Mô-đun đọc trực tiếp báo cáo dự báo của Operartis, kể cả mức sai số của dự báo, và tính tồn kho an toàn từ sai số đó.',
        'Đưa ra chính sách rõ ràng. Mỗi mã hàng có một điểm đặt hàng lại và một mức đặt hàng tối đa, được kiểm tra theo chu kỳ rà soát bạn chọn.',
        'Thử chính sách trước khi bạn dùng. Mô phỏng theo từng ngày cho thấy tồn kho hiện có, hàng đang về, các lần hàng về và mọi lần thiếu hàng, cùng mức phục vụ mà chính sách đạt được.',
      ],
      pictures: [
        { src: './assets/blog-inventory-page-vi.webp', width: 2016, height: 1442, alt: 'Mô-đun Tối Ưu Hóa Tồn Kho của Operartis hiển thị biểu đồ mô phỏng theo ngày của một mã hàng với tồn kho hiện có, điểm đặt hàng lại, mức đặt hàng tối đa, các lần hàng về và những ngày thiếu hàng', caption: 'Một mã hàng trong mô phỏng: tồn kho hiện có, điểm đặt hàng lại và mức đặt hàng tối đa, các lần hàng về và những ngày thiếu hàng được tô đỏ. Dữ liệu minh họa.' },
      ],
      after: [
        'Kết quả là một chính sách tồn kho tối ưu và riêng biệt cho từng mã hàng giúp bạn có thể trả lời: đặt lại mặt hàng nào, khi nào, và có thể kỳ vọng mức phục vụ bao nhiêu.',
      ],
    },
    end: { title: 'Thử ngay với dữ liệu tồn kho của chính bạn', text: 'Hãy gửi cho chúng tôi dữ liệu tồn kho của bạn, hoặc yêu cầu một buổi Demo. Chúng tôi sẽ trình bày cho bạn chính sách đặt hàng, mô phỏng tồn kho và ý nghĩa của tối ưu hoá tồn kho đối với kế hoạch kinh doanh.' },
  },
  de: {
    why: {
      title: 'Warum Bestand ein Balanceakt ist',
      before: [
        'Bestand gibt es, weil Nachschub Zeit braucht und der Bedarf unsicher ist. Eine heute ausgelöste Bestellung trifft Tage oder Wochen später ein, und niemand weiß genau, was Kunden in der Zwischenzeit kaufen. Bestand ist der Puffer, der diese Lücke überbrückt.',
        'Der Puffer hat auf beiden Seiten seinen Preis. Zu viel Bestand bindet Kapital, füllt das Lager und altert im Regal. Zu wenig bedeutet leere Regale, verlorene Verkäufe und Eilbestellungen. Das richtige Niveau hängt davon ab, wie stark der Bedarf schwankt, wie lange der Nachschub dauert und wie oft Sie einen Fehlbestand hinnehmen wollen, und es ist für jeden Artikel anders.',
      ],
    },
    where: {
      title: 'Wo Bestands&shy;entscheidungen anfallen',
      before: [
        'An jedem Punkt, an dem Ware zwischen zwei Schritten der Lieferkette wartet:',
      ],
      list: [
        'Rohmaterial und Komponenten vor der Produktion.',
        'Fertigware im Werkslager.',
        'Bestand in Distributionszentren und regionalen Lagern.',
        'Regale und Nebenlager im Einzelhandel.',
        'Ersatzteile für Instandhaltung und Service.',
      ],
      after: [
        'An jedem dieser Punkte müssen für jeden Artikel dieselben zwei Zahlen festgelegt werden: ab welchem Bestand nachbestellt wird und wie viel.',
      ],
    },
    who: {
      title: 'Wer ein Bestands&shy;werkzeug braucht',
      before: [
        'Jedes Unternehmen, das Ware lagert: Hersteller, Distributoren, Großhändler und Einzelhändler. Die Entscheidungen liegen meist bei Bestands- und Versorgungsplanern, Einkaufsleitern und Lagerleitern, und die Finanzabteilung beobachtet das Ergebnis, weil Bestand gebundenes Kapital ist.',
        'Faustregeln wie „zwei Wochen Bestand halten“ funktionieren in diesen Fällen nicht mehr:',
      ],
      list: [
        'Es gibt zu viele Artikel, um sie von Hand einzustellen, und ihr Bedarf unterscheidet sich stark.',
        'Lieferzeiten sind lang oder unzuverlässig.',
        'Die Geschäftsleitung verlangt einen Servicegrad, etwa 95 %, und niemand kann sagen, welchen Bestand das erfordert.',
        'Fehlbestände und Überbestände treten gleichzeitig auf, bei verschiedenen Artikeln.',
      ],
    },
    tool: {
      title: 'Wie der Inventory Optimizer von Operartis hilft',
      before: [
        'Der Inventory Optimizer ist das Bestandsmodul der Operartis-Plattform. Sie geben die Bedarfsprognose je Artikel, die Lieferzeit und den gewünschten Servicegrad vor und erhalten eine Bestellpolitik je Artikel.',
      ],
      list: [
        'Er geht von der Prognose aus. Er liest den Prognosebericht von Operartis direkt ein, einschließlich des bisherigen Prognosefehlers, und bemisst den Sicherheitsbestand an diesem Fehler.',
        'Er legt eine klare Politik fest. Für jeden Artikel erhalten Sie einen Bestellpunkt und ein Bestellniveau, geprüft im Überprüfungsintervall Ihrer Wahl.',
        'Er testet die Politik, bevor Sie sie einsetzen. Eine Simulation Tag für Tag zeigt Lagerbestand, offene Bestellungen, Wareneingänge und jeden Fehlbestand sowie den Servicegrad, den die Politik erreicht.',
      ],
      pictures: [
        { src: './assets/blog-inventory-page-de.webp', width: 2016, height: 1442, alt: 'Der Inventory Optimizer von Operartis mit einem tagesgenauen Simulationsdiagramm eines Artikels: Lagerbestand, Bestellpunkt, Bestellniveau, Wareneingänge und Tage mit Fehlbestand', caption: 'Ein Artikel in der Simulation: Lagerbestand, Bestellpunkt und Bestellniveau, Wareneingänge und, in Rot, die Tage mit Fehlbestand. Beispieldaten.' },
      ],
      after: [
        'Das Ergebnis ist eine Bestandspolitik, die Sie erklären können: was nachbestellt wird, wann und welcher Servicegrad davon zu erwarten ist.',
      ],
    },
    end: { title: 'Testen Sie es mit Ihren eigenen Bestandsdaten', text: 'Schicken Sie uns einen Auszug Ihrer Daten oder vereinbaren Sie eine Vorführung. Wir zeigen Ihnen die Bestellpolitik, die Simulation dahinter und was beides für Ihren Lagerbestand bedeutet.' },
  },
};
