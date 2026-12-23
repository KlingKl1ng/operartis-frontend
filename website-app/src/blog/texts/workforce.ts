// The body of the article. Its headline and first words are in ../articles.ts.
import type { Lang } from '../../site/language';
import type { ArticleText } from '../article';

export const workforceText: Record<Lang, ArticleText> = {
  en: {
    why: {
      title: 'Why rostering is a hard problem',
      before: [
        'A ward with 16 nurses and three shifts a day has more possible monthly rosters than anyone could ever write down. Only a tiny share of them are allowed: every shift needs enough people with the right qualifications, nobody may start an early shift straight after a night, and weekly hours, leave and contracts all have to fit.',
        'Among the allowed rosters, some are clearly better than others. Nights and weekends should be shared fairly, wishes for days off should be kept where possible, and nobody should work seven days in a row. Weighing all of this by hand takes a planner days every month, and one sick note can undo the plan the next morning.',
      ],
    },
    where: {
      title: 'Where rostering decisions come up',
      before: [
        'Wherever work runs around the clock or in fixed shifts:',
      ],
      list: [
        'Hospitals and clinics: nurses and doctors on wards, intensive care and on call.',
        'Care homes and home care: day, late and night cover with qualified staff on every shift.',
        'Emergency services, pharmacies and other services that must be open at all times.',
        'Factories and warehouses that run in two or three shifts.',
      ],
      after: [
        'The limits are similar everywhere: how many people each shift needs and with which skills, the legal rest between shifts and the maximum working time, leave and training days, and what each contract allows.',
      ],
    },
    who: {
      title: 'Who needs a rostering tool',
      before: [
        'Any organisation that plans shifts for more than a handful of people. In a hospital the work usually falls on ward managers and nursing directors, who build the roster in a spreadsheet, from experience, alongside their clinical work.',
        'Planning by hand reaches its limit in these cases:',
      ],
      list: [
        'Several wards share staff, so one change ripples across the house.',
        'Qualifications matter for every shift, for example intensive care or senior nurses.',
        'Staff complain that nights, weekends or wishes are not shared fairly.',
        'A sick note means hours of phone calls to fill the gap without breaking the rest rules.',
      ],
    },
    tool: {
      title: 'How Operartis Workforce Scheduling helps',
      before: [
        'Workforce Scheduling is the rostering module of the Operartis platform. You enter your wards, shifts, staff, needs per shift, leave and wishes, from an Excel template, and it returns a roster for the whole period.',
      ],
      list: [
        'It plans several wards at once. Staff who may work on more than one ward are used where they are needed most.',
        'It keeps the rules. Qualifications per shift, rest times, working time limits and leave are hard limits, and every finished roster is checked again, person by person and shift by shift, before you see it.',
        'It shares the work fairly. Nights, weekends and wishes for days off are weighed for every person, and the result shows how evenly they were spread.',
        'It handles the daily changes. When someone reports sick, it repairs the roster from that day on and changes as few shifts as possible, in seconds. You can also change shifts by hand and lock them, and it checks your changes.',
      ],
      pictures: [
        { src: './assets/blog-workforce-roster-en.webp', width: 2400, height: 1638, alt: 'Two weeks of an intensive care roster for 16 nurses, with early, late and night shifts, leave and days off, and three nurses staffed on every shift', caption: 'An example from the Berlin demo hospital: two weeks of the intensive care roster, 16 nurses, three on every shift each day, leave respected and days off given as wished where possible.' },
        { src: './assets/blog-workforce-page-en.webp', width: 2016, height: 1442, alt: 'The Workforce Scheduling page with a four-week roster of the Berlin demo hospital and the key figures above it', caption: 'The Berlin demo hospital in the Workforce Scheduling module: all three wards over four weeks, here the start of internal medicine. The key figures above the roster show that every minimum is covered and no rule is broken. Click a shift to change or lock it, and the check shows at once which rules a choice would break.' },
      ],
      after: [
        'The result is a roster a ward manager can check and publish: who works when and where, which rules were checked, and what is still open.',
      ],
    },
    end: { title: 'Try it on your own ward', text: 'Send us a typical month for one or two wards, or ask for a walkthrough. We will show you the roster, the check behind it and how it handles a sick note.' },
  },
  vi: {
    why: {
      title: 'Vì sao xếp lịch trực là một bài toán khó',
      before: [
        'Một khoa có 16 điều dưỡng và ba ca mỗi ngày có nhiều cách xếp lịch trong một tháng hơn bất kỳ ai có thể viết ra. Chỉ một phần rất nhỏ trong số đó là hợp lệ: ca nào cũng cần đủ người với đúng chuyên môn, không ai được vào ca sáng ngay sau ca đêm, và số giờ mỗi tuần, ngày nghỉ phép cùng hợp đồng đều phải khớp.',
        'Trong các lịch hợp lệ, có lịch rõ ràng tốt hơn lịch khác. Ca đêm và cuối tuần cần được chia đều, nguyện vọng ngày nghỉ nên được giữ khi có thể, và không ai nên làm bảy ngày liền. Cân nhắc tất cả những điều này bằng tay khiến người xếp lịch mất nhiều ngày mỗi tháng, và chỉ một người nghỉ ốm có thể làm hỏng lịch ngay sáng hôm sau.',
      ],
    },
    where: {
      title: 'Câu hỏi xếp lịch xuất hiện ở đâu',
      before: [
        'Ở bất cứ nơi nào công việc diễn ra suốt ngày đêm hoặc theo ca cố định:',
      ],
      list: [
        'Bệnh viện và phòng khám: điều dưỡng và bác sĩ ở các khoa, hồi sức tích cực và trực.',
        'Viện dưỡng lão và chăm sóc tại nhà: đủ người có chuyên môn cho ca ngày, ca chiều và ca đêm.',
        'Cấp cứu, nhà thuốc và các dịch vụ phải mở cửa liên tục.',
        'Nhà máy và kho hàng làm việc hai hoặc ba ca.',
      ],
      after: [
        'Các điều kiện ở mọi nơi đều giống nhau: mỗi ca cần bao nhiêu người và với chuyên môn nào, thời gian nghỉ bắt buộc giữa hai ca và thời gian làm việc tối đa, ngày nghỉ phép và ngày đào tạo, và những gì mỗi hợp đồng cho phép.',
      ],
    },
    who: {
      title: 'Ai cần một công cụ xếp lịch trực',
      before: [
        'Bất kỳ tổ chức nào xếp ca cho nhiều hơn vài người. Ở bệnh viện, việc này thường do điều dưỡng trưởng khoa và phòng điều dưỡng đảm nhận, xếp lịch trên bảng tính theo kinh nghiệm, bên cạnh công việc chuyên môn.',
        'Xếp lịch bằng tay đạt đến giới hạn trong các trường hợp sau:',
      ],
      list: [
        'Nhiều khoa dùng chung nhân sự, nên một thay đổi ảnh hưởng đến cả bệnh viện.',
        'Ca nào cũng cần đúng chuyên môn, ví dụ điều dưỡng hồi sức hoặc điều dưỡng trưởng ca.',
        'Nhân viên phàn nàn rằng ca đêm, cuối tuần hoặc nguyện vọng không được chia công bằng.',
        'Một người nghỉ ốm là hàng giờ gọi điện để lấp chỗ trống mà không vi phạm thời gian nghỉ.',
      ],
    },
    tool: {
      title: 'Mô-đun Điều Phối Nhân Sự của Operartis giúp gì',
      before: [
        'Điều Phối Nhân Sự là mô-đun xếp lịch trực của nền tảng Operartis. Bạn nhập các khoa, ca, nhân viên, nhu cầu mỗi ca, ngày nghỉ phép và nguyện vọng, qua mẫu Excel, và hệ thống trả về lịch trực cho cả kỳ.',
      ],
      list: [
        'Xếp lịch cho nhiều khoa cùng lúc. Nhân viên có thể làm ở nhiều khoa được bố trí vào nơi cần nhất.',
        'Giữ đúng các điều kiện. Chuyên môn mỗi ca, thời gian nghỉ, giới hạn giờ làm và ngày nghỉ phép là điều kiện bắt buộc, và mỗi lịch hoàn chỉnh đều được kiểm tra lại, từng người và từng ca, trước khi hiển thị.',
        'Chia việc công bằng. Ca đêm, cuối tuần và nguyện vọng ngày nghỉ được cân nhắc cho từng người, và kết quả cho thấy chúng được chia đều đến mức nào.',
        'Xử lý thay đổi hằng ngày. Khi có người báo ốm, hệ thống sửa lịch từ ngày đó trở đi và thay đổi ít ca nhất có thể, chỉ trong vài giây. Bạn cũng có thể đổi ca bằng tay và khóa lại, và hệ thống sẽ kiểm tra thay đổi của bạn.',
      ],
      pictures: [
        { src: './assets/blog-workforce-roster-vi.webp', width: 2400, height: 1638, alt: 'Hai tuần lịch trực hồi sức tích cực cho 16 điều dưỡng, với ca sáng, ca chiều, ca đêm, ngày nghỉ phép và ngày nghỉ, mỗi ca đủ ba điều dưỡng', caption: 'Ví dụ từ bệnh viện mẫu Berlin: hai tuần lịch trực khoa hồi sức tích cực, 16 điều dưỡng, mỗi ca mỗi ngày đủ ba người, tôn trọng ngày nghỉ phép và cho nghỉ theo nguyện vọng khi có thể.' },
        { src: './assets/blog-workforce-page-vi.webp', width: 2016, height: 1442, alt: 'Trang Điều Phối Nhân Sự với lịch trực bốn tuần của bệnh viện mẫu TP. Hồ Chí Minh, các chỉ số chính ở phía trên', caption: 'Bệnh viện mẫu TP. Hồ Chí Minh trong mô-đun Điều Phối Nhân Sự: cả hai khoa trong bốn tuần, ở đây là phần đầu của Khoa Nội. Các chỉ số phía trên lịch trực cho thấy mọi mức tối thiểu đều đủ người và không vi phạm quy định nào. Nhấn vào một ca để đổi hoặc khóa, hệ thống cho biết ngay lựa chọn đó vi phạm quy định nào.' },
      ],
      after: [
        'Kết quả là một lịch trực mà điều dưỡng trưởng có thể kiểm tra và công bố: ai làm khi nào và ở đâu, những điều kiện nào đã được kiểm tra, và điều gì còn cần xử lý.',
      ],
    },
    end: { title: 'Thử với khoa của bạn', text: 'Gửi cho chúng tôi một tháng điển hình của một hoặc hai khoa, hoặc đặt lịch trình diễn. Chúng tôi sẽ cho bạn xem lịch trực, phần kiểm tra phía sau và cách hệ thống xử lý khi có người nghỉ ốm.' },
  },
  de: {
    why: {
      title: 'Warum Dienstplanung ein schwieriges Problem ist',
      before: [
        'Eine Station mit 16 Pflegekräften und drei Schichten am Tag hat mehr mögliche Monatspläne, als je jemand aufschreiben könnte. Nur ein winziger Teil davon ist zulässig: Jede Schicht braucht genug Personal mit der passenden Qualifikation, niemand darf direkt nach einem Nachtdienst in den Frühdienst, und Wochenstunden, Urlaub und Verträge müssen passen.',
        'Unter den zulässigen Plänen sind manche deutlich besser als andere. Nächte und Wochenenden sollen fair verteilt, Wünsche nach freien Tagen möglichst erfüllt werden, und niemand soll sieben Tage am Stück arbeiten. All das von Hand abzuwägen kostet Planende jeden Monat Tage, und eine Krankmeldung kann den Plan am nächsten Morgen wieder umwerfen.',
      ],
    },
    where: {
      title: 'Wo Dienstplanung gebraucht wird',
      before: [
        'Überall dort, wo rund um die Uhr oder in festen Schichten gearbeitet wird:',
      ],
      list: [
        'Krankenhäuser und Kliniken: Pflege und ärztlicher Dienst auf Stationen, Intensivstation und Bereitschaft.',
        'Pflegeheime und ambulante Pflege: Früh-, Spät- und Nachtdienst mit qualifiziertem Personal in jeder Schicht.',
        'Rettungsdienste, Apotheken und andere Dienste, die jederzeit erreichbar sein müssen.',
        'Fabriken und Lager im Zwei- oder Dreischichtbetrieb.',
      ],
      after: [
        'Die Rahmenbedingungen ähneln sich überall: wie viele Personen jede Schicht mit welchen Qualifikationen braucht, die gesetzliche Ruhezeit zwischen zwei Schichten und die Höchstarbeitszeit, Urlaub und Fortbildungstage, und was jeder Vertrag erlaubt.',
      ],
    },
    who: {
      title: 'Wer ein Werkzeug für die Dienstplanung braucht',
      before: [
        'Jede Organisation, die Schichten für mehr als eine Handvoll Menschen plant. Im Krankenhaus liegt die Arbeit meist bei Stationsleitungen und der Pflegedirektion, die den Plan in einer Tabelle aus Erfahrung aufstellen, neben ihrer Arbeit am Patienten.',
        'Die Planung von Hand stößt in diesen Fällen an ihre Grenzen:',
      ],
      list: [
        'Mehrere Stationen teilen sich Personal, sodass eine Änderung das ganze Haus betrifft.',
        'Für jede Schicht zählt die Qualifikation, etwa Intensivpflege oder Schichtleitung.',
        'Mitarbeitende beklagen, dass Nächte, Wochenenden oder Wünsche nicht fair verteilt sind.',
        'Eine Krankmeldung bedeutet stundenlanges Telefonieren, um die Lücke ohne Verstoß gegen die Ruhezeiten zu schließen.',
      ],
    },
    tool: {
      title: 'Wie die Personaleinsatz&shy;planung von Operartis hilft',
      before: [
        'Die Personaleinsatzplanung ist das Dienstplanmodul der Operartis-Plattform. Sie geben Stationen, Schichten, Personal, Bedarf je Schicht, Urlaub und Wünsche ein, über eine Excel-Vorlage, und erhalten einen Dienstplan für den ganzen Zeitraum.',
      ],
      list: [
        'Sie plant mehrere Stationen auf einmal. Personal, das auf mehr als einer Station arbeiten darf, wird dort eingesetzt, wo es am meisten fehlt.',
        'Sie hält die Regeln ein. Qualifikation je Schicht, Ruhezeiten, Arbeitszeitgrenzen und Urlaub sind feste Bedingungen, und jeder fertige Plan wird vor der Anzeige noch einmal geprüft, Person für Person und Schicht für Schicht.',
        'Sie verteilt die Arbeit fair. Nächte, Wochenenden und Wünsche nach freien Tagen werden für jede Person abgewogen, und das Ergebnis zeigt, wie gleichmäßig sie verteilt sind.',
        'Sie hilft im Alltag. Meldet sich jemand krank, repariert sie den Plan ab diesem Tag und ändert dabei so wenige Schichten wie möglich, in Sekunden. Sie können Schichten auch von Hand ändern und festsetzen, und sie prüft Ihre Änderungen.',
      ],
      pictures: [
        { src: './assets/blog-workforce-roster-de.webp', width: 2400, height: 1638, alt: 'Zwei Wochen Dienstplan einer Intensivstation für 16 Pflegekräfte mit Früh-, Spät- und Nachtdienst, Urlaub und freien Tagen, drei Pflegekräfte in jeder Schicht', caption: 'Ein Beispiel aus dem Demo-Krankenhaus Berlin: zwei Wochen Dienstplan der Intensivstation, 16 Pflegekräfte, jeden Tag drei in jeder Schicht, Urlaub berücksichtigt und freie Tage möglichst wie gewünscht.' },
        { src: './assets/blog-workforce-page-de.webp', width: 2016, height: 1442, alt: 'Die Seite Personaleinsatzplanung mit einem vierwöchigen Dienstplan des Demo-Krankenhauses Berlin, darüber die wichtigsten Kennzahlen', caption: 'Das Demo-Krankenhaus Berlin im Modul Personaleinsatzplanung: alle drei Stationen über vier Wochen, hier der Anfang der Inneren Medizin. Die Kennzahlen über dem Dienstplan zeigen, dass jede Mindestbesetzung erreicht und keine Regel verletzt ist. Ein Klick auf eine Schicht ändert oder sperrt sie, und die Prüfung zeigt sofort, welche Regeln eine Wahl verletzen würde.' },
      ],
      after: [
        'Das Ergebnis ist ein Dienstplan, den eine Stationsleitung prüfen und veröffentlichen kann: wer wann und wo arbeitet, welche Regeln geprüft wurden und was noch offen ist.',
      ],
    },
    end: { title: 'Testen Sie es mit Ihrer eigenen Station', text: 'Schicken Sie uns einen typischen Monat für ein oder zwei Stationen oder vereinbaren Sie eine Vorführung. Wir zeigen Ihnen den Dienstplan, die Prüfung dahinter und wie er mit einer Krankmeldung umgeht.' },
  },
};
