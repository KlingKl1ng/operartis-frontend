// The body of the article. Its headline and first words are in ../articles.ts.
import type { Lang } from '../../site/language';
import type { ArticleText } from '../article';

export const containerText: Record<Lang, ArticleText> = {
  en: {
    why: {
      title: 'Why loading is a hard problem',
      before: [
        'Packing boxes into a container sounds like a puzzle for an afternoon. With a few hundred cartons and pallets in a dozen sizes, each of which can stand in several orientations, the number of possible arrangements is far beyond what anyone can try. Finding the best one is a classic hard problem in mathematics, known as three-dimensional bin packing.',
        'In practice, filling space is only half of it. Heavy goods belong at the bottom, fragile ones may carry only so much on top, the weight must stay balanced, and goods for the first stop must be at the door. A load that looks full on paper can be unsafe or impossible to unload in the right order.',
      ],
    },
    where: {
      title: 'Where loading decisions come up',
      before: [
        'Wherever goods leave a site in containers, trailers or trucks:',
      ],
      list: [
        'Exporters and importers shipping sea containers, where each extra container is a large cost.',
        'Distributors and wholesalers loading trucks for several customers on one tour.',
        'Manufacturers sending parts and finished goods between plants and warehouses.',
        'Cold chain and chemicals, where chilled goods need a reefer and dangerous goods must be kept apart.',
      ],
      after: [
        'The limits are similar everywhere: the inside size and payload of the container or truck, how each item may be turned and stacked, the balance of the load and the limits of each axle, and the order in which customers are served.',
      ],
    },
    who: {
      title: 'Who needs a loading tool',
      before: [
        'Any business that ships more than a handful of containers or trucks a week. The work usually falls on shipping planners and warehouse leads, who plan the load from experience and a spreadsheet, or leave it to the loading team on the day.',
        'Planning by hand reaches its limit in these cases:',
      ],
      list: [
        'Orders mix many box sizes, so it is hard to tell how many containers you really need.',
        'Containers are booked too early, and one too many or one too few costs money or a missed sailing.',
        'Trucks serve several stops, and goods for the first customer end up behind the rest.',
        'Weight limits, axle loads or dangerous goods rules must be checked for every load.',
      ],
    },
    tool: {
      title: 'How Operartis Container Optimization helps',
      before: [
        'Container Optimization is the loading module of the Operartis platform. You enter your goods, with sizes, weights, quantities, stops and handling rules, from an Excel template or directly on the page, choose a container or truck, and it returns a load plan that you can turn and inspect in 3D or read as a 2D plan.',
      ],
      list: [
        'It uses as few containers as possible. Next to the result it shows the smallest number that volume and weight allow, so you can see how close the plan is.',
        'It loads in unloading order. Goods for the first stop go near the door, and no box blocks the goods of an earlier stop.',
        'It keeps the load safe. Rotation, the weight a box may carry on top, the centre of gravity and, for trucks, every axle limit are checked, also after each stop.',
        'It respects special goods. Chilled and frozen goods go only into reefers, and dangerous goods of different classes are kept in separate containers.',
      ],
      pictures: [
        { src: './assets/blog-container-load-en.webp', width: 2400, height: 1524, alt: 'Side and top view of a 40 ft High Cube container loaded with goods for three stops, with the goods for the first stop at the door', caption: 'An example from the Container template: 682 units for three customers fit into two 40 ft High Cube containers, the smallest number possible. This is the first container, with the goods for each stop placed so they can be unloaded in order.' },
        { src: './assets/blog-container-page-en.webp', width: 2016, height: 1442, alt: 'The Container Optimization page with a 40 ft High Cube container loaded in 3D, the key figures above it and the centre of gravity and load distribution beside it', caption: 'The same template in the Container Optimization module, from another run. The load plan is shown in 3D, with the key figures above it and the centre of gravity and load distribution beside it. You can turn the container, play the loading step by step, or switch to the side, top and 2D views.' },
      ],
      after: [
        'The result is a load plan the warehouse can follow: which box goes where and in which order, which rules were checked, and what, if anything, did not fit.',
      ],
    },
    end: { title: 'Try it on your own shipment', text: 'Send us a typical packing list, or ask for a walkthrough. We will show you the load plan, the checks behind it and how many containers it needs.' },
  },
  vi: {
    why: {
      title: 'Vì sao xếp hàng là một bài toán khó',
      before: [
        'Xếp thùng vào container nghe như một trò xếp hình trong một buổi chiều. Với vài trăm thùng và pallet ở hàng chục kích thước, mỗi kiện lại có thể đặt theo nhiều hướng, số cách sắp xếp vượt xa những gì ai đó có thể thử. Tìm cách tốt nhất là một bài toán khó kinh điển trong toán học, gọi là bài toán xếp hộp ba chiều.',
        'Trong thực tế, lấp đầy không gian mới chỉ là một nửa. Hàng nặng phải ở dưới, hàng dễ vỡ chỉ chịu được một sức nặng nhất định bên trên, tải phải cân bằng, và hàng cho điểm giao đầu tiên phải nằm ở cửa. Một phương án trông đầy đủ trên giấy vẫn có thể không an toàn hoặc không dỡ được theo đúng thứ tự.',
      ],
    },
    where: {
      title: 'Câu hỏi xếp hàng xuất hiện ở đâu',
      before: [
        'Ở bất cứ nơi nào hàng rời kho bằng container, rơ-moóc hoặc xe tải:',
      ],
      list: [
        'Doanh nghiệp xuất nhập khẩu gửi container đường biển, nơi mỗi container thêm là một khoản chi lớn.',
        'Nhà phân phối và bán buôn xếp xe tải cho nhiều khách hàng trên một chuyến.',
        'Nhà sản xuất chuyển linh kiện và thành phẩm giữa các nhà máy và kho.',
        'Chuỗi lạnh và hóa chất, nơi hàng mát cần container lạnh và hàng nguy hiểm phải được tách riêng.',
      ],
      after: [
        'Các điều kiện ở mọi nơi đều giống nhau: kích thước bên trong và tải trọng của container hoặc xe, cách mỗi kiện được xoay và chồng lên nhau, sự cân bằng của tải và giới hạn của từng trục, và thứ tự phục vụ khách hàng.',
      ],
    },
    who: {
      title: 'Ai cần một công cụ xếp hàng',
      before: [
        'Bất kỳ doanh nghiệp nào gửi nhiều hơn vài container hoặc xe tải mỗi tuần. Việc này thường do nhân viên kế hoạch vận chuyển và trưởng kho đảm nhận, xếp hàng theo kinh nghiệm và bảng tính, hoặc để đội bốc xếp tự xử lý trong ngày.',
        'Xếp hàng bằng tay đạt đến giới hạn trong các trường hợp sau:',
      ],
      list: [
        'Đơn hàng gồm nhiều kích thước thùng khác nhau, nên khó biết thực sự cần bao nhiêu container.',
        'Container phải đặt trước, và thừa hay thiếu một chiếc đều tốn tiền hoặc lỡ chuyến tàu.',
        'Xe tải giao nhiều điểm, và hàng của khách đầu tiên lại nằm sau cùng.',
        'Giới hạn tải trọng, tải trục hoặc quy định hàng nguy hiểm phải được kiểm tra cho từng chuyến.',
      ],
    },
    tool: {
      title: 'Mô-đun Tối Ưu Hóa Container của Operartis giúp gì',
      before: [
        'Tối Ưu Hóa Container là mô-đun xếp hàng của nền tảng Operartis. Bạn nhập hàng hóa với kích thước, trọng lượng, số lượng, điểm giao và quy tắc bốc xếp, qua mẫu Excel hoặc trực tiếp trên trang, chọn container hoặc xe tải, và hệ thống trả về phương án xếp hàng mà bạn có thể xoay và xem trong 3D hoặc đọc dưới dạng sơ đồ 2D.',
      ],
      list: [
        'Dùng ít container nhất có thể. Bên cạnh kết quả là số nhỏ nhất mà thể tích và trọng lượng cho phép, để bạn thấy phương án gần mức tối thiểu đến đâu.',
        'Xếp theo thứ tự dỡ hàng. Hàng cho điểm giao đầu tiên nằm gần cửa, và không kiện nào chắn hàng của điểm giao trước.',
        'Giữ tải an toàn. Hướng xoay, sức nặng một kiện chịu được bên trên, trọng tâm và, với xe tải, giới hạn từng trục đều được kiểm tra, kể cả sau mỗi điểm giao.',
        'Tôn trọng hàng đặc biệt. Hàng mát và đông lạnh chỉ vào container lạnh, và hàng nguy hiểm thuộc các loại khác nhau được xếp vào các container riêng.',
      ],
      pictures: [
        { src: './assets/blog-container-load-vi.webp', width: 2400, height: 1524, alt: 'Hình nhìn từ bên hông và từ trên xuống của một container 40 ft High Cube chứa hàng cho ba điểm giao, hàng cho điểm giao đầu tiên nằm ở cửa', caption: 'Ví dụ từ mẫu Container: 682 kiện cho ba khách hàng vừa trong hai container 40 ft High Cube, số nhỏ nhất có thể. Đây là container thứ nhất, hàng của mỗi điểm giao được đặt sao cho dỡ được theo đúng thứ tự.' },
        { src: './assets/blog-container-page-vi.webp', width: 2016, height: 1442, alt: 'Trang Tối Ưu Hóa Container với một container 40 ft High Cube xếp hàng ở dạng 3D, các chỉ số chính ở phía trên, trọng tâm và phân bố tải ở bên cạnh', caption: 'Cùng mẫu dữ liệu đó trong mô-đun Tối Ưu Hóa Container, ở một lần chạy khác. Phương án xếp hàng hiện ở dạng 3D, các chỉ số chính ở phía trên, trọng tâm và phân bố tải ở bên cạnh. Bạn có thể xoay container, xem lại từng bước xếp hàng, hoặc chuyển sang hình nhìn bên, nhìn từ trên và bản vẽ 2D.' },
      ],
      after: [
        'Kết quả là một phương án xếp hàng mà kho có thể làm theo: kiện nào đặt ở đâu và theo thứ tự nào, những điều kiện nào đã được kiểm tra, và kiện nào, nếu có, không xếp được.',
      ],
    },
    end: { title: 'Thử với lô hàng của bạn', text: 'Gửi cho chúng tôi một danh sách đóng gói điển hình, hoặc đặt lịch trình diễn. Chúng tôi sẽ cho bạn xem phương án xếp hàng, phần kiểm tra phía sau và số container cần dùng.' },
  },
  de: {
    why: {
      title: 'Warum Beladung ein schwieriges Problem ist',
      before: [
        'Kisten in einen Container zu packen klingt nach einem Puzzle für einen Nachmittag. Bei einigen hundert Kartons und Paletten in einem Dutzend Größen, die jeweils in mehreren Lagen stehen können, gibt es weit mehr Anordnungen, als irgendjemand ausprobieren kann. Die beste zu finden ist ein klassisch schweres Problem der Mathematik, das dreidimensionale Packproblem.',
        'In der Praxis ist das Füllen des Raums nur die halbe Sache. Schwere Waren gehören nach unten, empfindliche dürfen oben nur begrenzt belastet werden, das Gewicht muss ausgeglichen sein, und Waren für den ersten Stopp müssen an der Tür stehen. Eine Ladung, die auf dem Papier voll aussieht, kann unsicher sein oder sich nicht in der richtigen Reihenfolge entladen lassen.',
      ],
    },
    where: {
      title: 'Wo Beladung geplant werden muss',
      before: [
        'Überall dort, wo Waren in Containern, Aufliegern oder Lkw einen Standort verlassen:',
      ],
      list: [
        'Exporteure und Importeure mit Seecontainern, bei denen jeder zusätzliche Container viel kostet.',
        'Händler und Großhändler, die Lkw für mehrere Kunden auf einer Tour beladen.',
        'Hersteller, die Teile und Fertigwaren zwischen Werken und Lagern versenden.',
        'Kühlkette und Chemie, wo gekühlte Waren einen Kühlcontainer brauchen und Gefahrgut getrennt werden muss.',
      ],
      after: [
        'Die Rahmenbedingungen ähneln sich überall: Innenmaße und Nutzlast des Containers oder Lkw, wie jedes Packstück gedreht und gestapelt werden darf, die Gewichtsverteilung und die Grenzen jeder Achse, und die Reihenfolge, in der die Kunden beliefert werden.',
      ],
    },
    who: {
      title: 'Wer ein Werkzeug für die Beladung braucht',
      before: [
        'Jedes Unternehmen, das mehr als eine Handvoll Container oder Lkw pro Woche verschickt. Die Arbeit liegt meist bei Versandplanung und Lagerleitung, die die Ladung aus Erfahrung und mit einer Tabelle planen oder sie am Tag dem Verladeteam überlassen.',
        'Die Planung von Hand stößt in diesen Fällen an ihre Grenzen:',
      ],
      list: [
        'Aufträge mischen viele Kartongrößen, sodass kaum zu sagen ist, wie viele Container wirklich nötig sind.',
        'Container werden früh gebucht, und einer zu viel oder zu wenig kostet Geld oder ein verpasstes Schiff.',
        'Lkw fahren mehrere Stopps an, und die Waren für den ersten Kunden stehen hinter allen anderen.',
        'Gewichtsgrenzen, Achslasten oder Gefahrgutregeln müssen für jede Ladung geprüft werden.',
      ],
    },
    tool: {
      title: 'Wie die Container-Optimierung von Operartis hilft',
      before: [
        'Die Container-Optimierung ist das Beladungsmodul der Operartis-Plattform. Sie geben Ihre Waren mit Maßen, Gewichten, Mengen, Stopps und Handhabungsregeln ein, über eine Excel-Vorlage oder direkt auf der Seite, wählen einen Container oder Lkw und erhalten einen Ladeplan, den Sie in 3D drehen und prüfen oder als 2D-Plan lesen können.',
      ],
      list: [
        'Sie braucht so wenige Container wie möglich. Neben dem Ergebnis steht die kleinste Zahl, die Volumen und Gewicht zulassen, damit Sie sehen, wie nah der Plan daran liegt.',
        'Sie belädt in Entladereihenfolge. Waren für den ersten Stopp stehen nahe der Tür, und kein Packstück versperrt Waren eines früheren Stopps.',
        'Sie hält die Ladung sicher. Drehung, die Last, die ein Packstück oben tragen darf, der Schwerpunkt und bei Lkw jede Achslast werden geprüft, auch nach jedem Stopp.',
        'Sie beachtet besondere Waren. Gekühlte und tiefgekühlte Waren kommen nur in Kühlcontainer, und Gefahrgut verschiedener Klassen wird auf getrennte Container verteilt.',
      ],
      pictures: [
        { src: './assets/blog-container-load-de.webp', width: 2400, height: 1524, alt: 'Seiten- und Draufsicht eines 40-Fuß-High-Cube-Containers mit Waren für drei Stopps, die Waren für den ersten Stopp an der Tür', caption: 'Ein Beispiel aus der Container-Vorlage: 682 Packstücke für drei Kunden passen in zwei 40-Fuß-High-Cube-Container, die kleinstmögliche Zahl. Das ist der erste Container, die Waren jedes Stopps so platziert, dass sie in der richtigen Reihenfolge entladen werden können.' },
        { src: './assets/blog-container-page-de.webp', width: 2016, height: 1442, alt: 'Die Seite Container-Optimierung mit einem beladenen 40-Fuß-High-Cube-Container in 3D, darüber die wichtigsten Kennzahlen, daneben Schwerpunkt und Lastverteilung', caption: 'Dieselbe Vorlage im Modul Container-Optimierung, aus einem anderen Lauf. Der Ladeplan erscheint in 3D, darüber die wichtigsten Kennzahlen, daneben Schwerpunkt und Lastverteilung. Sie können den Container drehen, die Beladung Schritt für Schritt abspielen oder zur Seiten-, Drauf- und 2D-Ansicht wechseln.' },
      ],
      after: [
        'Das Ergebnis ist ein Ladeplan, dem das Lager folgen kann: welches Packstück wohin und in welcher Reihenfolge, welche Regeln geprüft wurden und was gegebenenfalls nicht gepasst hat.',
      ],
    },
    end: { title: 'Testen Sie es mit Ihrer eigenen Sendung', text: 'Schicken Sie uns eine typische Packliste oder vereinbaren Sie eine Vorführung. Wir zeigen Ihnen den Ladeplan, die Prüfungen dahinter und wie viele Container er braucht.' },
  },
};
