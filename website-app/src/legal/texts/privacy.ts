// The privacy policy. Written for the Vietnamese market (Law on Personal Data Protection, No. 91/2025/QH15).
// This is a legal text: change it only on purpose, in all three languages, and with a new date.
// The retention period for the data of a calculation is deliberately not stated as a number. The 90 days after an account
// ends are; the terms (section 9) name them too.
import type { LegalText } from '../document';
import type { Lang } from '../../site/language';

export const privacy: Record<Lang, LegalText> = {
  en: {
    title: 'Privacy Policy',
    updated: 'Last updated: 22 December 2026',
    lead: 'Operartis provides an Advanced Planning & Scheduling (APS) system as software-as-a-service. This policy explains what personal data we collect, how we use it and what rights you have, in line with Vietnam’s Law on Personal Data Protection (Law No. 91/2025/QH15).',
    contents: 'On this page',
    sections: [
      {
        id: 'controller',
        title: 'Who we are',
        blocks: [
          'Your personal data is handled by:',
          [
            'Operartis Analytics GmbH',
            'Address: Yorckstraße 30, 67061 Ludwigshafen am Rhein, Germany',
            'Email: info@operartis.io',
          ],
        ],
      },
      {
        id: 'data',
        title: 'Data we collect',
        blocks: [
          [
            'Account data: email address, name, company name, optional phone number, your organization and your role. Passwords are stored only in hashed form.',
            'Planning data you upload: files such as sales history, item data and stock levels, and the results the platform computes from them. This is business data; you decide what you upload.',
            'Contact requests: your name, work email, company and message when you write to us or use the contact form.',
            'Technical data: browser type and a hashed form of your IP address when you sign in, plus a security log of sign-ins, password resets and administrative changes.',
          ],
        ],
      },
      {
        id: 'purposes',
        title: 'How we use it',
        blocks: [
          [
            'To create and manage your account and provide the platform.',
            'To run the forecasts, analyses and optimizations you request.',
            'To reply to your enquiries.',
            'To keep the service secure and prevent misuse.',
            'To meet our legal obligations.',
          ],
          'By creating an account or sending us a contact request, you agree to the processing described in this policy. We do not sell personal data and we do not use it for advertising.',
        ],
      },
      {
        id: 'business-data',
        title: 'Your business data stays yours',
        blocks: [
          [
            'We use the planning data you upload only to provide the service to your organization.',
            'Data is separated by organization; users of one organization cannot see another organization’s data.',
          ],
        ],
      },
      {
        id: 'cookies',
        title: 'Cookies',
        blocks: [
          'We use only what is needed for the site to work: a login cookie that keeps you signed in, a security token for your session, and your language and theme preference. We do not use analytics, advertising or tracking cookies.',
        ],
      },
      {
        id: 'sharing',
        title: 'Sharing and storage',
        blocks: [
          'We share personal data only with service providers that help us run the platform, such as hosting and email delivery, and with state authorities when the law requires it.',
          'Our servers are located in Germany, so your data is stored and processed outside Vietnam. We transfer it only as Vietnamese law permits.',
          'This site loads fonts from Google Fonts, so your browser connects to Google’s servers when you open a page.',
        ],
      },
      {
        id: 'retention',
        title: 'Retention and security',
        blocks: [
          [
            'Data you upload for a calculation and the results are kept only for a limited retention period and then deleted automatically. Inputs you save in a library, together with the results saved with them, stay until you delete them; you can do that at any time.',
            'Account data is kept for as long as your account exists. When your account ends, we delete it within 90 days, together with the data you uploaded or saved and the results, unless the law requires us to keep something longer.',
            'Contact requests are kept for as long as needed to handle them.',
            'We protect data with encrypted connections (HTTPS), hashed passwords, role-based access and separation by organization.',
          ],
        ],
      },
      {
        id: 'rights',
        title: 'Your rights',
        blocks: [
          'Under Vietnamese law you have the right to be informed about, access, correct and delete your personal data, to withdraw your consent, to restrict or object to processing, and to lodge a complaint with the competent state authority.',
          'To exercise these rights, write to info@operartis.io. If your account belongs to your employer’s organization, your organization’s administrator can often help directly.',
        ],
      },
      {
        id: 'changes',
        title: 'Changes to this policy',
        blocks: [
          'We may update this policy when the service or the law changes. The current version is always on this page, with the date of the last update at the top.',
        ],
      },
    ],
  },
  vi: {
    title: 'Chính sách bảo mật',
    updated: 'Cập nhật lần cuối: 22/12/2026',
    lead: 'Operartis cung cấp hệ thống Hoạch định & Lập lịch Nâng cao (APS) dưới dạng phần mềm dịch vụ (SaaS). Chính sách này giải thích chúng tôi thu thập dữ liệu cá nhân nào, sử dụng ra sao và bạn có những quyền gì, phù hợp với Luật Bảo vệ dữ liệu cá nhân (Luật số 91/2025/QH15).',
    contents: 'Trong trang này',
    sections: [
      {
        id: 'controller',
        title: 'Chúng tôi là ai',
        blocks: [
          'Dữ liệu cá nhân của bạn được xử lý bởi:',
          [
            'Operartis Analytics GmbH',
            'Địa chỉ: Yorckstraße 30, 67061 Ludwigshafen am Rhein, Đức',
            'Email: info@operartis.io',
          ],
        ],
      },
      {
        id: 'data',
        title: 'Dữ liệu chúng tôi thu thập',
        blocks: [
          [
            'Dữ liệu tài khoản: địa chỉ email, họ tên, tên công ty, số điện thoại (không bắt buộc), tổ chức và vai trò của bạn. Mật khẩu chỉ được lưu ở dạng đã băm.',
            'Dữ liệu hoạch định bạn tải lên: các tệp như lịch sử bán hàng, dữ liệu mặt hàng, mức tồn kho và kết quả nền tảng tính toán từ đó. Đây là dữ liệu kinh doanh; bạn là người quyết định tải lên những gì.',
            'Yêu cầu liên hệ: họ tên, email công việc, công ty và nội dung tin nhắn khi bạn viết thư cho chúng tôi hoặc dùng biểu mẫu liên hệ.',
            'Dữ liệu kỹ thuật: loại trình duyệt và địa chỉ IP ở dạng đã băm khi bạn đăng nhập, cùng nhật ký bảo mật về đăng nhập, đặt lại mật khẩu và thay đổi quản trị.',
          ],
        ],
      },
      {
        id: 'purposes',
        title: 'Mục đích sử dụng',
        blocks: [
          [
            'Tạo, quản lý tài khoản của bạn và cung cấp nền tảng.',
            'Chạy các dự báo, phân tích và bài toán tối ưu bạn yêu cầu.',
            'Phản hồi yêu cầu của bạn.',
            'Giữ an toàn cho dịch vụ và ngăn chặn lạm dụng.',
            'Thực hiện nghĩa vụ theo quy định của pháp luật.',
          ],
          'Khi tạo tài khoản hoặc gửi yêu cầu liên hệ, bạn đồng ý với việc xử lý dữ liệu nêu trong chính sách này. Chúng tôi không bán dữ liệu cá nhân và không dùng dữ liệu cho mục đích quảng cáo.',
        ],
      },
      {
        id: 'business-data',
        title: 'Dữ liệu kinh doanh vẫn là của bạn',
        blocks: [
          [
            'Chúng tôi chỉ sử dụng dữ liệu hoạch định bạn tải lên để cung cấp dịch vụ cho tổ chức của bạn.',
            'Dữ liệu được tách biệt theo từng tổ chức; người dùng của tổ chức này không thể xem dữ liệu của tổ chức khác.',
          ],
        ],
      },
      {
        id: 'cookies',
        title: 'Cookie',
        blocks: [
          'Chúng tôi chỉ dùng những gì cần thiết để trang hoạt động: cookie đăng nhập giữ phiên của bạn, mã bảo mật cho phiên làm việc, và lựa chọn ngôn ngữ, giao diện của bạn. Chúng tôi không dùng cookie phân tích, quảng cáo hay theo dõi.',
        ],
      },
      {
        id: 'sharing',
        title: 'Chia sẻ và lưu trữ',
        blocks: [
          'Chúng tôi chỉ chia sẻ dữ liệu cá nhân với các nhà cung cấp dịch vụ hỗ trợ vận hành nền tảng, như lưu trữ hạ tầng và gửi email, và với cơ quan nhà nước khi pháp luật yêu cầu.',
          'Máy chủ của chúng tôi đặt tại Đức, vì vậy dữ liệu của bạn được lưu trữ và xử lý ngoài Việt Nam. Chúng tôi chỉ chuyển dữ liệu theo quy định của pháp luật Việt Nam.',
          'Trang này tải phông chữ từ Google Fonts, nên trình duyệt của bạn sẽ kết nối đến máy chủ của Google khi mở trang.',
        ],
      },
      {
        id: 'retention',
        title: 'Lưu trữ và bảo mật',
        blocks: [
          [
            'Dữ liệu bạn tải lên cho một lần tính toán và kết quả của lần đó chỉ được lưu trong một thời hạn nhất định, sau đó được tự động xoá. Dữ liệu đầu vào bạn lưu trong thư viện, cùng các kết quả lưu kèm, được giữ cho đến khi bạn xoá; bạn có thể xoá bất cứ lúc nào.',
            'Dữ liệu tài khoản được lưu trong suốt thời gian tài khoản tồn tại. Khi tài khoản kết thúc, chúng tôi xoá dữ liệu đó trong vòng 90 ngày, cùng với dữ liệu bạn đã tải lên hoặc lưu và các kết quả, trừ khi pháp luật yêu cầu lưu lâu hơn.',
            'Yêu cầu liên hệ được lưu trong thời gian cần thiết để xử lý.',
            'Chúng tôi bảo vệ dữ liệu bằng kết nối mã hoá (HTTPS), mật khẩu được băm, phân quyền theo vai trò và tách biệt theo tổ chức.',
          ],
        ],
      },
      {
        id: 'rights',
        title: 'Quyền của bạn',
        blocks: [
          'Theo pháp luật Việt Nam, bạn có quyền được biết, truy cập, chỉnh sửa và xoá dữ liệu cá nhân của mình, rút lại sự đồng ý, hạn chế hoặc phản đối việc xử lý dữ liệu, và khiếu nại đến cơ quan nhà nước có thẩm quyền.',
          'Để thực hiện các quyền này, hãy viết thư đến info@operartis.io. Nếu tài khoản của bạn thuộc tổ chức nơi bạn làm việc, quản trị viên của tổ chức thường có thể hỗ trợ trực tiếp.',
        ],
      },
      {
        id: 'changes',
        title: 'Thay đổi chính sách',
        blocks: [
          'Chúng tôi có thể cập nhật chính sách này khi dịch vụ hoặc pháp luật thay đổi. Phiên bản hiện hành luôn có tại trang này, kèm ngày cập nhật gần nhất ở phía trên.',
        ],
      },
    ],
  },
  de: {
    title: 'Datenschutzerklärung',
    updated: 'Stand: 22. Dezember 2026',
    lead: 'Operartis stellt ein Advanced-Planning-&-Scheduling-System (APS) als Software-as-a-Service bereit. Diese Erklärung erläutert, welche personenbezogenen Daten wir erheben, wie wir sie nutzen und welche Rechte Sie haben – im Einklang mit dem vietnamesischen Gesetz zum Schutz personenbezogener Daten (Gesetz Nr. 91/2025/QH15).',
    contents: 'Auf dieser Seite',
    sections: [
      {
        id: 'controller',
        title: 'Wer wir sind',
        blocks: [
          'Ihre personenbezogenen Daten werden verarbeitet von:',
          [
            'Operartis Analytics GmbH',
            'Anschrift: Yorckstraße 30, 67061 Ludwigshafen am Rhein, Deutschland',
            'E-Mail: info@operartis.io',
          ],
        ],
      },
      {
        id: 'data',
        title: 'Welche Daten wir erheben',
        blocks: [
          [
            'Kontodaten: E-Mail-Adresse, Name, Firmenname, optionale Telefonnummer, Ihre Organisation und Ihre Rolle. Passwörter werden nur in gehashter Form gespeichert.',
            'Planungsdaten, die Sie hochladen: Dateien wie Absatzhistorie, Artikeldaten und Bestände sowie die daraus berechneten Ergebnisse. Dies sind Geschäftsdaten; Sie entscheiden, was Sie hochladen.',
            'Kontaktanfragen: Name, geschäftliche E-Mail-Adresse, Unternehmen und Nachricht, wenn Sie uns schreiben oder das Kontaktformular nutzen.',
            'Technische Daten: Browsertyp und Ihre IP-Adresse in gehashter Form bei der Anmeldung sowie ein Sicherheitsprotokoll über Anmeldungen, Passwortzurücksetzungen und administrative Änderungen.',
          ],
        ],
      },
      {
        id: 'purposes',
        title: 'Wofür wir sie nutzen',
        blocks: [
          [
            'Zur Einrichtung und Verwaltung Ihres Kontos und zur Bereitstellung der Plattform.',
            'Zur Durchführung der von Ihnen angeforderten Prognosen, Analysen und Optimierungen.',
            'Zur Beantwortung Ihrer Anfragen.',
            'Zur Sicherheit des Dienstes und zur Verhinderung von Missbrauch.',
            'Zur Erfüllung gesetzlicher Pflichten.',
          ],
          'Mit der Erstellung eines Kontos oder dem Absenden einer Kontaktanfrage stimmen Sie der in dieser Erklärung beschriebenen Verarbeitung zu. Wir verkaufen keine personenbezogenen Daten und nutzen sie nicht für Werbung.',
        ],
      },
      {
        id: 'business-data',
        title: 'Ihre Geschäftsdaten bleiben Ihre Daten',
        blocks: [
          [
            'Wir verwenden die von Ihnen hochgeladenen Planungsdaten ausschließlich, um den Dienst für Ihre Organisation zu erbringen.',
            'Daten sind nach Organisationen getrennt; Nutzer einer Organisation können die Daten einer anderen nicht einsehen.',
          ],
        ],
      },
      {
        id: 'cookies',
        title: 'Cookies',
        blocks: [
          'Wir setzen nur ein, was für den Betrieb der Website nötig ist: ein Anmelde-Cookie, das Sie angemeldet hält, ein Sicherheitstoken für Ihre Sitzung sowie Ihre Sprach- und Design-Einstellung. Analyse-, Werbe- oder Tracking-Cookies verwenden wir nicht.',
        ],
      },
      {
        id: 'sharing',
        title: 'Weitergabe und Speicherung',
        blocks: [
          'Wir geben personenbezogene Daten nur an Dienstleister weiter, die uns beim Betrieb der Plattform unterstützen, etwa für Hosting und E-Mail-Versand, sowie an staatliche Stellen, wenn das Gesetz es verlangt.',
          'Unsere Server befinden sich in Deutschland, Ihre Daten werden also außerhalb Vietnams gespeichert und verarbeitet. Wir übermitteln sie nur, soweit das vietnamesische Recht dies erlaubt.',
          'Diese Website lädt Schriftarten von Google Fonts; Ihr Browser verbindet sich daher beim Aufruf einer Seite mit Servern von Google.',
        ],
      },
      {
        id: 'retention',
        title: 'Speicherdauer und Sicherheit',
        blocks: [
          [
            'Daten, die Sie für eine Berechnung hochladen, und die Ergebnisse daraus werden nur für eine begrenzte Aufbewahrungsfrist gespeichert und danach automatisch gelöscht. Eingaben, die Sie in einer Bibliothek speichern, bleiben samt den dazu gespeicherten Ergebnissen erhalten, bis Sie sie löschen; das können Sie jederzeit tun.',
            'Kontodaten werden gespeichert, solange Ihr Konto besteht. Endet Ihr Konto, löschen wir sie innerhalb von 90 Tagen zusammen mit den Daten, die Sie hochgeladen oder gespeichert haben, und den Ergebnissen, sofern das Gesetz keine längere Aufbewahrung verlangt.',
            'Kontaktanfragen werden so lange gespeichert, wie es zu ihrer Bearbeitung erforderlich ist.',
            'Wir schützen Daten durch verschlüsselte Verbindungen (HTTPS), gehashte Passwörter, rollenbasierte Zugriffe und die Trennung nach Organisationen.',
          ],
        ],
      },
      {
        id: 'rights',
        title: 'Ihre Rechte',
        blocks: [
          'Nach vietnamesischem Recht haben Sie das Recht, über Ihre personenbezogenen Daten informiert zu werden, sie einzusehen, berichtigen und löschen zu lassen, Ihre Einwilligung zu widerrufen, die Verarbeitung einzuschränken oder ihr zu widersprechen und sich bei der zuständigen staatlichen Stelle zu beschweren.',
          'Zur Ausübung dieser Rechte schreiben Sie an info@operartis.io. Gehört Ihr Konto zur Organisation Ihres Arbeitgebers, kann der Administrator Ihrer Organisation oft direkt helfen.',
        ],
      },
      {
        id: 'changes',
        title: 'Änderungen dieser Erklärung',
        blocks: [
          'Wir können diese Erklärung anpassen, wenn sich der Dienst oder die Rechtslage ändert. Die aktuelle Fassung finden Sie stets auf dieser Seite, mit dem Stand oben.',
        ],
      },
    ],
  },
};
