// The body of the article. Its headline and first words are in ../articles.ts.
import type { Lang } from '../../site/language';
import type { ArticleText } from '../article';

export const routingText: Record<Lang, ArticleText> = {
  en: {
    why: {
      title: 'Why routing is a hard problem',
      before: [
        'Ten customers can be visited in more than three million different orders. Add a second vehicle, delivery time windows and load limits, and no person can compare the options any more. This is the vehicle routing problem, one of the classic problems of operations research.',
        'The cost of a poor answer is paid every day: more kilometres and fuel, more vehicles on the road than needed, drivers on overtime and customers who receive their goods late. Because the plan is rebuilt daily, even a small improvement per day adds up over a year.',
      ],
    },
    where: {
      title: 'Where routing decisions come up',
      before: [
        'Wherever goods or people have to reach many addresses from one or more starting points:',
      ],
      list: [
        'Distribution: delivering from warehouses to shops, dealers and restaurants.',
        'Last mile: parcels and online orders to homes.',
        'Collection: pickup rounds at suppliers, waste collection and returns.',
        'Field service: technicians and sales staff visiting customers.',
      ],
      after: [
        'In each case the plan must respect the same kinds of limits: what a vehicle can carry, when a customer can receive, when a driver’s shift ends, and where vehicles start and return.',
      ],
    },
    who: {
      title: 'Who needs a routing tool',
      before: [
        'Any company that runs its own vehicles or pays carriers by the trip: manufacturers, distributors, retailers and logistics providers. The work usually falls on a dispatcher or transport planner who builds the routes by hand each morning, from experience.',
        'Planning by hand reaches its limit in these cases:',
      ],
      list: [
        'There are more stops per day than one person can keep in view.',
        'Customers ask for delivery windows, and late arrivals cost money or goodwill.',
        'Vehicles differ in size and cost, or reload at the depot for a second trip.',
        'Nobody can say whether yesterday’s plan was a good one.',
      ],
    },
    tool: {
      title: 'How Operartis Vehicle Routing helps',
      before: [
        'Vehicle Routing is the transport module of the Operartis platform. You enter your depots, customers, vehicles and planning rules, and it returns a route plan for the day.',
      ],
      list: [
        'It plans the whole fleet at once. Several depots, vehicles of different sizes and costs, driver shifts and reloads for further trips are handled in one plan.',
        'It keeps the rules. Vehicle capacity and customer time windows are treated as hard limits, and every finished plan is checked again, customer by customer, before you see it.',
        'It shows the result three ways. You see the routes on a map, a timeline of every vehicle’s trips, and the totals for distance, vehicles used and cost.',
      ],
      pictures: [
        { src: './assets/blog-routing-page-en.webp', width: 2016, height: 1442, alt: 'The Operartis Vehicle Routing module showing colour-coded routes on a city map, a timeline of vehicle trips and the plan totals', caption: 'An example plan in Ho Chi Minh City: 30 customers served from two depots with three of six vehicles, in 165 km.' },
      ],
      after: [
        'The result is a plan a dispatcher can check and act on: who drives where, when, and at what cost.',
      ],
    },
    end: { title: 'Try it on your own delivery day', text: 'Send us a typical delivery day, or ask for a walkthrough. We will show you the route plan, the check behind it and what it means for your transport cost.' },
  },
  vi: {
    why: {
      title: 'Vì sao định tuyến là bài toán khó',
      before: [
        'Mười khách hàng có thể được giao bởi hơn ba triệu (10!) thứ tự khác nhau bởi một xe tải. Nếu có thêm một xe thứ hai, yêu cầu khung giờ nhận hàng và giới hạn tải trọng phải được tuân thủ, số lượng đáp án cho bàn toán sẽ bùng nổ và đáp án tối ưu hay một kế hoạch giao hàng tối ưu không thể được tìm thấy trong một khoảng thời gian tính toán cho phép. Đây là bài toán định tuyến xe, một trong những bài toán kinh điển của vận trù học.',
        'Cái giá của một phương án kém phải trả mỗi ngày: thêm quãng đường và nhiên liệu, nhiều xe chạy hơn mức cần thiết, tài xế làm thêm giờ và khách nhận hàng trễ. Bởi vì kế hoạch được thiết lập hằng ngày, chỉ cần một cải thiện nhỏ mỗi ngày cũng có thể cộng dồn thành một con số lớn sau một năm.',
      ],
    },
    where: {
      title: 'Bài toán định tuyến xuất hiện ở đâu',
      before: [
        'Ở bất cứ nơi nào hàng hóa hoặc con người phải đến nhiều địa chỉ từ một hay nhiều điểm xuất phát:',
      ],
      list: [
        'Phân phối: giao hàng từ kho đến cửa hàng, đại lý và nhà hàng.',
        'Giao chặng cuối: bưu kiện và đơn hàng trực tuyến đến tận nhà.',
        'Thu gom: lấy hàng theo tuyến từ nhà cung cấp, thu gom rác và hàng trả về.',
        'Dịch vụ tại chỗ: kỹ thuật viên và nhân viên bán hàng đi gặp khách.',
      ],
      after: [
        'Trong mọi trường hợp, kế hoạch định tuyến phải luôn tuân thủ những điều kiện và giới hạn như: trọng tải xe, khung giờ giao nhận hàng, ca làm việc của tài xế, điểm bắt đầu và kết thúc của một tuyến, cùng nhiều điều kiện thực tế khác.',
      ],
    },
    who: {
      title: 'Ai cần công cụ định tuyến',
      before: [
        'Mọi doanh nghiệp hoặc có đội xe riêng và tự cung cấp và quản lý dịch vụ vận chuyển, hoặc trả tiền cho bên vận chuyển thứ ba: nhà sản xuất, nhà phân phối, nhà bán lẻ và công ty logistics. Công việc này thường thuộc về điều phối viên hoặc nhân viên kế hoạch vận tải, những người trực tiếp lập kế hoạch giao hàng mỗi ngày.',
        'Lập kế hoạch giao hàng thủ công sẽ đạt giới hạn trong các trường hợp sau:',
      ],
      list: [
        'Số điểm giao mỗi ngày nhiều hơn mức một người có thể bao quát.',
        'Khách yêu cầu khung giờ giao hàng, và giao trễ làm mất tiền hoặc mất uy tín.',
        'Các xe khác nhau về tải trọng và chi phí, hoặc quay về kho nạp hàng để chạy chuyến thứ hai.',
        'Không ai biết chính xác câu trả lời liệu kế hoạch giao hàng hôm qua có tốt hay có tối ưu hay chưa, tiết kiệm được chi phí vận chuyển bao nhiêu, hay chỉ đơn giản là một kế hoạch giao hàng tạm thời chỉ cần khách hàng có thể nhận được hàng là đủ mà không cần quan tâm tới các khía cạnh khác.',
      ],
    },
    tool: {
      title: 'Mô-đun Định Tuyến Xe của Operartis giúp gì',
      before: [
        'Định Tuyến Xe là mô-đun vận tải của nền tảng Operartis. Bạn nhập kho, khách hàng, xe và các quy tắc lập kế hoạch, và mô-đun trả về kế hoạch giao hàng hằng ngày.',
      ],
      list: [
        'Lập kế hoạch cho cả đội xe cùng lúc. Nhiều kho, xe có tải trọng và chi phí khác nhau, ca làm việc của tài xế và việc nạp hàng lại cho các chuyến tiếp theo đều nằm trong một kế hoạch.',
        'Tuân thủ quy tắc. Tải trọng xe và khung giờ của khách là giới hạn cứng, và mỗi kế hoạch hoàn chỉnh được kiểm tra lại theo từng khách hàng trước khi bạn được đề xuất một kế hoạch giao hàng tối ưu.',
        'Hiển thị kết quả theo ba cách. Bạn thấy tuyến đường trên bản đồ, dòng thời gian các chuyến của từng xe, và tổng quãng đường, số xe sử dụng cùng chi phí.',
        'Tiết kiệm thời gian, công sức và chi phí tính toán. Sai sót được giảm thiểu, trong khi kế hoạch giao hàng vẫn đảm bảo tối ưu hóa chi phí vận chuyển, thời gian giao hàng và sự hài lòng của khách hàng.',
      ],
      pictures: [
        { src: './assets/blog-routing-page-vi.webp', width: 2016, height: 1442, alt: 'Mô-đun Định Tuyến Xe của Operartis hiển thị các tuyến theo màu trên bản đồ thành phố, dòng thời gian các chuyến xe và các con số tổng của kế hoạch', caption: 'Một kế hoạch ví dụ tại TP. Hồ Chí Minh: 30 khách hàng được phục vụ từ hai kho bằng ba trong sáu xe, với 165 km.' },
      ],
      after: [
        'Kết quả là một kế hoạch mà điều phối viên có thể kiểm tra và thực hiện: ai chạy đi đâu, lúc nào, và với chi phí bao nhiêu.',
      ],
    },
    end: { title: 'Thử ngay với kế hoạch giao hàng hằng ngày của chính bạn', text: 'Hãy gửi cho chúng tôi một kế hoạch giao hàng, hoặc yêu cầu một buổi Demo. Chúng tôi sẽ trình bày cho bạn kế hoạch định tuyến tuyến, phép kiểm tra tương ứng và chi phí vận tải của bạn.' },
  },
  de: {
    why: {
      title: 'Warum Tourenplanung ein schwieriges Problem ist',
      before: [
        'Zehn Kunden lassen sich in mehr als drei Millionen verschiedenen Reihenfolgen anfahren. Kommen ein zweites Fahrzeug, Lieferzeitfenster und Ladegrenzen hinzu, kann kein Mensch die Möglichkeiten mehr vergleichen. Das ist das Vehicle Routing Problem, eines der klassischen Probleme des Operations Research.',
        'Der Preis einer schlechten Antwort wird jeden Tag bezahlt: mehr Kilometer und Kraftstoff, mehr Fahrzeuge auf der Straße als nötig, Überstunden für Fahrer und Kunden, die ihre Ware zu spät erhalten. Weil der Plan täglich neu entsteht, summiert sich schon eine kleine Verbesserung pro Tag über ein Jahr.',
      ],
    },
    where: {
      title: 'Wo Touren&shy;entscheidungen anfallen',
      before: [
        'Überall dort, wo Waren oder Menschen von einem oder mehreren Startpunkten aus viele Adressen erreichen müssen:',
      ],
      list: [
        'Distribution: Belieferung von Filialen, Händlern und Restaurants aus dem Lager.',
        'Letzte Meile: Pakete und Onlinebestellungen bis zur Haustür.',
        'Abholung: Sammeltouren bei Lieferanten, Entsorgung und Retouren.',
        'Außendienst: Techniker und Vertriebsmitarbeiter auf Kundenbesuch.',
      ],
      after: [
        'In jedem Fall muss der Plan dieselben Arten von Grenzen einhalten: was ein Fahrzeug laden kann, wann ein Kunde annehmen kann, wann die Schicht eines Fahrers endet und wo Fahrzeuge starten und zurückkehren.',
      ],
    },
    who: {
      title: 'Wer ein Werkzeug für die Tourenplanung braucht',
      before: [
        'Jedes Unternehmen, das eigene Fahrzeuge betreibt oder Spediteure pro Tour bezahlt: Hersteller, Distributoren, Händler und Logistikdienstleister. Die Arbeit liegt meist bei einem Disponenten oder Transportplaner, der die Touren jeden Morgen von Hand und aus Erfahrung zusammenstellt.',
        'Die Planung von Hand stößt in diesen Fällen an ihre Grenze:',
      ],
      list: [
        'Es gibt mehr Stopps pro Tag, als eine Person überblicken kann.',
        'Kunden verlangen Lieferzeitfenster, und Verspätungen kosten Geld oder Vertrauen.',
        'Fahrzeuge unterscheiden sich in Größe und Kosten oder laden im Depot für eine zweite Tour nach.',
        'Niemand kann sagen, ob der Plan von gestern gut war.',
      ],
    },
    tool: {
      title: 'Wie Vehicle Routing von Operartis hilft',
      before: [
        'Vehicle Routing ist das Transportmodul der Operartis-Plattform. Sie erfassen Ihre Depots, Kunden, Fahrzeuge und Planungsregeln und erhalten einen Tourenplan für den Tag.',
      ],
      list: [
        'Es plant die ganze Flotte auf einmal. Mehrere Depots, Fahrzeuge unterschiedlicher Größe und Kosten, Fahrerschichten und das Nachladen für weitere Touren werden in einem Plan berücksichtigt.',
        'Es hält die Regeln ein. Fahrzeugkapazität und Kundenzeitfenster gelten als harte Grenzen, und jeder fertige Plan wird noch einmal Kunde für Kunde geprüft, bevor Sie ihn sehen.',
        'Es zeigt das Ergebnis auf drei Arten. Sie sehen die Touren auf einer Karte, eine Zeitleiste der Fahrten jedes Fahrzeugs und die Summen für Strecke, eingesetzte Fahrzeuge und Kosten.',
      ],
      pictures: [
        { src: './assets/blog-routing-page-de.webp', width: 2016, height: 1442, alt: 'Das Modul Vehicle Routing von Operartis mit farbig markierten Touren auf einer Stadtkarte, einer Zeitleiste der Fahrten und den Summen des Plans', caption: 'Ein Beispielplan in Ho-Chi-Minh-Stadt: 30 Kunden, beliefert aus zwei Depots mit drei von sechs Fahrzeugen, auf 165 km.' },
      ],
      after: [
        'Das Ergebnis ist ein Plan, den ein Disponent prüfen und umsetzen kann: wer wohin fährt, wann und zu welchen Kosten.',
      ],
    },
    end: { title: 'Testen Sie es mit Ihrem eigenen Liefertag', text: 'Schicken Sie uns einen typischen Liefertag oder vereinbaren Sie eine Vorführung. Wir zeigen Ihnen den Tourenplan, die Prüfung dahinter und was beides für Ihre Transportkosten bedeutet.' },
  },
};
