// The body of the article. Its headline and first words are in ../articles.ts.
import type { Lang } from '../../site/language';
import type { ArticleText } from '../article';

export const surgeryText: Record<Lang, ArticleText> = {
  en: {
    why: {
      title: 'Why surgery scheduling is a hard problem',
      before: [
        'A hospital with five theatres and 130 operations on its waiting list has more possible two-week plans than anyone could ever write down. Only a tiny share of them work: the surgeon has to be there, the theatre needs the right equipment, a theatre team has to be on duty, and a bed has to be free afterwards.',
        'These limits meet at every single date. A heart operation may fit into the theatre on Tuesday and still have to wait, because the intensive care bed it needs is taken until Thursday. And among the plans that work, some are clearly better than others: urgent patients should come first, due dates should be met, and teams should not finish late. One surgeon calling in sick can undo the plan the next morning.',
      ],
    },
    where: {
      title: 'Where the question comes up',
      before: [
        'Wherever planned operations share theatres, people and beds:',
      ],
      list: [
        'Hospitals where several specialties use the same theatres, for example orthopaedics, general surgery and urology.',
        'Specialist clinics, for example for joint replacement or eye surgery.',
        'Day surgery centres, where every patient goes home the same evening.',
        'Other rooms with a team and special equipment, such as endoscopy or heart catheter labs.',
      ],
      after: [
        'The limits are similar everywhere: the opening times and equipment of each theatre, the hours of each surgeon, how many teams are on duty, the beds in intensive care and on the ward, and the date by which each patient should be treated.',
      ],
    },
    who: {
      title: 'Who needs a surgery scheduling tool',
      before: [
        'Any hospital where several theatres and surgeons share one waiting list. The work usually falls on theatre managers and surgical departments, who build the plan in a spreadsheet, from experience, and settle the rest by phone.',
        'Planning by hand reaches its limit in these cases:',
      ],
      list: [
        'Operations are cancelled on the day because no intensive care bed is free.',
        'Some theatres run late while others stand half empty.',
        'Patients wait past their due date because nobody sees the whole list at once.',
        'A surgeon falls ill, and finding new dates takes hours of phone calls.',
      ],
    },
    tool: {
      title: 'How Operartis Surgery Scheduling helps',
      before: [
        'Surgery Scheduling is the theatre planning module of the Operartis platform. You enter your theatres, surgeons, beds and waiting list from an Excel template, and it gives each operation a day and a theatre. The order within the day stays with your theatre team.',
      ],
      list: [
        'It looks at all limits together. Theatre time, surgeon hours, equipment, teams and beds are hard limits, and every finished plan is checked again, separately, before you see it.',
        'It puts urgent patients first. Urgency and due dates decide who comes first, and you can set how much each goal counts.',
        'It says why a case is still waiting. For every case without a date you see what is missing: theatre time, a bed, a team or the surgeon.',
        'It handles the daily changes. When a surgeon is away or a theatre closes, it plans again, keeps the dates of the next few days and lists every date that changed. You can also move a case by hand, and it shows which days are possible.',
        'It works with your staff roster. From a roster saved in Workforce Scheduling it reads which surgeons are on duty and how many theatres can run at the same time.',
      ],
      pictures: [
        { src: './assets/blog-surgery-plan-en.svg', width: 1110, height: 664, alt: 'One week in five theatres, with eight operations that need intensive care afterwards, and below it the two intensive care beds, both taken every night, the ward beds in use and the four theatre teams', caption: 'One week in an invented hospital. Both intensive care beds are taken every night, so the cardiac theatre often has time left but cannot take another heart operation. Four teams are on duty, so no more than four theatres run at the same time.' },
        { src: './assets/blog-surgery-app-en.jpg', width: 2000, height: 1194, alt: 'The Surgery Scheduling page with the two-week plan of the demo hospital, the key figures above it and the settings in the sidebar', caption: 'The same hospital in the Surgery Scheduling module. The plan took about ten seconds: 121 of 130 cases get a date within two weeks, no due date is missed and no rule is broken. Eight of the nine cases still waiting need an intensive care bed. The colours show how urgent a case is, and a lock marks a date that had to stay.' },
      ],
      after: [
        'The result is a plan a theatre manager can check and pass on: which case is planned for which day and theatre, which limits were checked, and which cases are still waiting and why. Each case carries only a number, so the module needs no patient names.',
      ],
    },
    end: { title: 'Try it on your own waiting list', text: 'Send us a typical waiting list for two weeks, with case numbers instead of names, or ask for a walkthrough. We will show you the plan, the check behind it and what happens when a surgeon is away.' },
  },
  vi: {
    why: {
      title: 'Vì sao xếp lịch mổ là một bài toán khó',
      before: [
        'Một bệnh viện có năm phòng mổ và 130 ca trong danh sách chờ có nhiều cách xếp lịch cho hai tuần hơn bất kỳ ai có thể viết ra. Chỉ một phần rất nhỏ trong số đó thực hiện được: phẫu thuật viên phải có mặt, phòng mổ cần đúng thiết bị, phải có kíp mổ trực, và sau ca mổ phải còn giường trống.',
        'Các điều kiện này gặp nhau ở từng ngày mổ. Một ca mổ tim có thể vừa giờ phòng mổ vào thứ Ba mà vẫn phải chờ, vì giường hồi sức cần cho ca đó có người nằm đến thứ Năm. Và trong các lịch thực hiện được, có lịch rõ ràng tốt hơn lịch khác: bệnh nhân khẩn cần được mổ trước, các ca cần đúng hạn, và kíp mổ không nên về muộn. Chỉ một phẫu thuật viên báo ốm có thể làm hỏng lịch ngay sáng hôm sau.',
      ],
    },
    where: {
      title: 'Câu hỏi này xuất hiện ở đâu',
      before: [
        'Ở bất cứ nơi nào các ca mổ có kế hoạch dùng chung phòng mổ, nhân sự và giường bệnh:',
      ],
      list: [
        'Bệnh viện có nhiều chuyên khoa dùng chung phòng mổ, ví dụ chấn thương chỉnh hình, ngoại tổng quát và tiết niệu.',
        'Bệnh viện chuyên khoa, ví dụ thay khớp hoặc phẫu thuật mắt.',
        'Trung tâm mổ trong ngày, nơi mọi bệnh nhân về nhà ngay buổi tối.',
        'Những phòng khác cần một kíp và thiết bị riêng, như nội soi hoặc thông tim.',
      ],
      after: [
        'Các điều kiện ở mọi nơi đều giống nhau: giờ mở và thiết bị của từng phòng mổ, giờ làm của từng phẫu thuật viên, số kíp mổ trực, số giường hồi sức và giường khoa, và hạn mổ của từng bệnh nhân.',
      ],
    },
    who: {
      title: 'Ai cần một công cụ xếp lịch mổ',
      before: [
        'Bất kỳ bệnh viện nào có nhiều phòng mổ và phẫu thuật viên dùng chung một danh sách chờ. Việc này thường do quản lý khu mổ và các khoa ngoại đảm nhận, xếp lịch trên bảng tính theo kinh nghiệm, phần còn lại trao đổi qua điện thoại.',
        'Xếp lịch bằng tay đạt đến giới hạn trong các trường hợp sau:',
      ],
      list: [
        'Ca mổ bị hủy ngay trong ngày vì không còn giường hồi sức.',
        'Có phòng mổ làm quá giờ trong khi phòng khác trống một nửa.',
        'Bệnh nhân chờ quá hạn vì không ai nhìn được cả danh sách cùng lúc.',
        'Một phẫu thuật viên bị ốm, và phải gọi điện hàng giờ để tìm ngày mổ mới.',
      ],
    },
    tool: {
      title: 'Mô-đun Lập Lịch Phẫu Thuật của Operartis giúp gì',
      before: [
        'Lập Lịch Phẫu Thuật là mô-đun hoạch định phòng mổ của nền tảng Operartis. Bạn nhập phòng mổ, phẫu thuật viên, giường bệnh và danh sách chờ qua mẫu Excel, và hệ thống xếp cho mỗi ca một ngày và một phòng mổ. Thứ tự các ca trong ngày vẫn do kíp mổ của bạn quyết định.',
      ],
      list: [
        'Xem xét mọi điều kiện cùng lúc. Giờ phòng mổ, giờ của phẫu thuật viên, thiết bị, kíp mổ và giường bệnh là điều kiện bắt buộc, và mỗi lịch hoàn chỉnh đều được kiểm tra lại, độc lập, trước khi hiển thị.',
        'Ưu tiên bệnh nhân khẩn. Mức độ khẩn và hạn mổ quyết định ai được mổ trước, và bạn có thể đặt mức quan trọng của từng mục tiêu.',
        'Cho biết vì sao một ca còn phải chờ. Với mỗi ca chưa có ngày mổ, bạn thấy điều gì còn thiếu: giờ phòng mổ, giường bệnh, kíp mổ hay phẫu thuật viên.',
        'Xử lý thay đổi hằng ngày. Khi phẫu thuật viên vắng hoặc một phòng mổ đóng cửa, hệ thống lập lịch lại, giữ nguyên ngày mổ của vài ngày tới và liệt kê mọi ngày mổ bị thay đổi. Bạn cũng có thể chuyển một ca bằng tay, và hệ thống cho thấy những ngày nào có thể.',
        'Dùng được lịch trực của bạn. Từ lịch trực đã lưu trong Điều Phối Nhân Sự, hệ thống đọc phẫu thuật viên nào đi làm và bao nhiêu phòng mổ có thể chạy cùng lúc.',
      ],
      pictures: [
        { src: './assets/blog-surgery-plan-vi.svg', width: 1110, height: 664, alt: 'Một tuần ở năm phòng mổ, với tám ca cần giường hồi sức sau mổ, bên dưới là hai giường hồi sức đêm nào cũng có người, số giường khoa đang dùng và bốn kíp mổ', caption: 'Một tuần ở một bệnh viện giả định. Cả hai giường hồi sức đêm nào cũng có người, nên phòng mổ tim thường còn giờ trống nhưng không nhận thêm được ca mổ tim nào. Có bốn kíp mổ trực, nên không quá bốn phòng mổ chạy cùng lúc.' },
        { src: './assets/blog-surgery-app-vi.jpg', width: 2000, height: 1194, alt: 'Trang Lập Lịch Phẫu Thuật với lịch mổ hai tuần của bệnh viện mẫu, các chỉ số chính ở phía trên và phần cài đặt ở thanh bên', caption: 'Cùng bệnh viện đó trong mô-đun Lập Lịch Phẫu Thuật. Lập lịch mất khoảng mười giây: 121 trên 130 ca có ngày mổ trong hai tuần, không ca nào trễ hạn và không vi phạm quy định nào. Tám trong chín ca còn chờ cần giường hồi sức. Màu sắc cho biết mức độ khẩn, và biểu tượng khóa đánh dấu ngày mổ phải giữ nguyên.' },
      ],
      after: [
        'Kết quả là một lịch mổ mà quản lý khu mổ có thể kiểm tra và chuyển đi: ca nào mổ ngày nào và ở phòng nào, những điều kiện nào đã được kiểm tra, và ca nào còn chờ, vì sao. Mỗi ca chỉ mang một mã số, nên mô-đun không cần tên bệnh nhân.',
      ],
    },
    end: { title: 'Thử với danh sách chờ của bạn', text: 'Gửi cho chúng tôi một danh sách chờ điển hình cho hai tuần, dùng mã ca thay cho tên, hoặc đặt lịch trình diễn. Chúng tôi sẽ cho bạn xem lịch mổ, phần kiểm tra phía sau và điều gì xảy ra khi một phẫu thuật viên vắng mặt.' },
  },
  de: {
    why: {
      title: 'Warum OP-Planung ein schwieriges Problem ist',
      before: [
        'Ein Krankenhaus mit fünf Sälen und 130 Operationen auf der Warteliste hat mehr mögliche Zweiwochenpläne, als je jemand aufschreiben könnte. Nur ein winziger Teil davon ist machbar: Der Operateur muss da sein, der Saal braucht die richtige Ausstattung, ein OP-Team muss Dienst haben, und danach muss ein Bett frei sein.',
        'Diese Bedingungen treffen bei jedem einzelnen Termin aufeinander. Eine Herzoperation passt am Dienstag vielleicht in den Saal und muss trotzdem warten, weil das nötige Intensivbett bis Donnerstag belegt ist. Und unter den machbaren Plänen sind manche deutlich besser als andere: Dringende Fälle sollen zuerst drankommen, Zieltermine eingehalten werden und Teams pünktlich fertig sein. Eine einzige Krankmeldung kann den Plan am nächsten Morgen wieder umwerfen.',
      ],
    },
    where: {
      title: 'Wo die Frage auftaucht',
      before: [
        'Überall dort, wo sich geplante Operationen Säle, Personal und Betten teilen:',
      ],
      list: [
        'Krankenhäuser, in denen mehrere Fachgebiete dieselben Säle nutzen, etwa Orthopädie, Allgemeinchirurgie und Urologie.',
        'Fachkliniken, etwa für Gelenkersatz oder Augenchirurgie.',
        'Ambulante OP-Zentren, in denen alle am selben Abend nach Hause gehen.',
        'Andere Räume mit Team und besonderer Ausstattung, etwa Endoskopie oder Herzkatheterlabor.',
      ],
      after: [
        'Die Bedingungen ähneln sich überall: Öffnungszeiten und Ausstattung jedes Saals, die Stunden jedes Operateurs, die Zahl der Teams im Dienst, die Betten auf der Intensivstation und der Normalstation und der Termin, bis zu dem jeder Fall operiert sein soll.',
      ],
    },
    who: {
      title: 'Wer ein Werkzeug für die OP-Planung braucht',
      before: [
        'Jedes Krankenhaus, in dem sich mehrere Säle und Operateure eine Warteliste teilen. Die Arbeit liegt meist beim OP-Management und bei den chirurgischen Abteilungen, die den Plan in einer Tabelle aus Erfahrung aufstellen und den Rest am Telefon klären.',
        'Die Planung von Hand stößt in diesen Fällen an ihre Grenzen:',
      ],
      list: [
        'Operationen werden am selben Tag abgesagt, weil kein Intensivbett frei ist.',
        'Einige Säle überziehen, während andere halb leer stehen.',
        'Fälle warten über den Zieltermin hinaus, weil niemand die ganze Liste auf einmal überblickt.',
        'Ein Operateur wird krank, und neue Termine zu finden kostet stundenlanges Telefonieren.',
      ],
    },
    tool: {
      title: 'Wie die OP-Planung von Operartis hilft',
      before: [
        'Die OP-Planung ist das Modul für Operationssäle auf der Operartis-Plattform. Sie geben Säle, Operateure, Betten und Warteliste über eine Excel-Vorlage ein, und jede Operation erhält einen Tag und einen Saal. Die Reihenfolge am Tag selbst bleibt bei Ihrem OP-Team.',
      ],
      list: [
        'Sie betrachtet alle Bedingungen zusammen. Saalzeit, Stunden der Operateure, Ausstattung, Teams und Betten sind feste Grenzen, und jeder fertige Plan wird vor der Anzeige noch einmal getrennt geprüft.',
        'Sie zieht dringende Fälle vor. Dringlichkeit und Zieltermin entscheiden, wer zuerst drankommt, und Sie legen fest, wie viel jedes Ziel zählt.',
        'Sie sagt, warum ein Fall noch wartet. Für jeden Fall ohne Termin sehen Sie, was fehlt: Saalzeit, ein Bett, ein Team oder der Operateur.',
        'Sie hilft im Alltag. Fällt ein Operateur aus oder schließt ein Saal, plant sie neu, hält die Termine der nächsten Tage und listet jeden geänderten Termin auf. Sie können einen Fall auch von Hand verschieben, und sie zeigt, welche Tage möglich sind.',
        'Sie arbeitet mit Ihrem Dienstplan. Aus einem Dienstplan, der in der Personaleinsatzplanung gespeichert ist, liest sie, welche Operateure Dienst haben und wie viele Säle gleichzeitig laufen können.',
      ],
      pictures: [
        { src: './assets/blog-surgery-plan-de.svg', width: 1110, height: 664, alt: 'Eine Woche in fünf OP-Sälen mit acht Operationen, die danach ein Intensivbett brauchen, darunter die beiden Intensivbetten, jede Nacht belegt, die belegten Stationsbetten und die vier OP-Teams', caption: 'Eine Woche in einem erfundenen Krankenhaus. Beide Intensivbetten sind jede Nacht belegt, deshalb hat der Herz-Saal oft noch Zeit, kann aber keine weitere Herzoperation aufnehmen. Vier Teams haben Dienst, also laufen höchstens vier Säle gleichzeitig.' },
        { src: './assets/blog-surgery-app-de.jpg', width: 2000, height: 1194, alt: 'Die Seite OP-Planung mit dem Zweiwochenplan der Demo-Klinik, darüber die wichtigsten Kennzahlen, in der Seitenleiste die Einstellungen', caption: 'Dasselbe Krankenhaus im Modul OP-Planung. Die Planung dauerte etwa zehn Sekunden: 121 von 130 Fällen erhalten einen Termin innerhalb von zwei Wochen, kein Zieltermin wird verpasst und keine Regel verletzt. Acht der neun Fälle, die noch warten, brauchen ein Intensivbett. Die Farben zeigen die Dringlichkeit, ein Schloss markiert einen Termin, der bleiben musste.' },
      ],
      after: [
        'Das Ergebnis ist ein Plan, den das OP-Management prüfen und weitergeben kann: welcher Fall an welchem Tag in welchem Saal geplant ist, welche Bedingungen geprüft wurden und welche Fälle noch warten und warum. Jeder Fall trägt nur eine Nummer, das Modul braucht also keine Patientennamen.',
      ],
    },
    end: { title: 'Testen Sie es mit Ihrer eigenen Warteliste', text: 'Schicken Sie uns eine typische Warteliste für zwei Wochen, mit Fallnummern statt Namen, oder vereinbaren Sie eine Vorführung. Wir zeigen Ihnen den Plan, die Prüfung dahinter und was passiert, wenn ein Operateur ausfällt.' },
  },
};
