// The terms of service. Written for the Vietnamese market: governed by Vietnamese law, the Vietnamese version prevails.
// This is a legal text: change it only on purpose, in all three languages, and with a new date.
import type { LegalText } from '../document';
import type { Lang } from '../../site/language';

export const terms: Record<Lang, LegalText> = {
  en: {
    title: 'Terms of Service',
    updated: 'Last updated: 22 December 2026',
    lead: 'These terms govern your use of operartis.io and the Operartis platform. By creating an account or using the platform, you agree to them.',
    contents: 'On this page',
    sections: [
      {
        id: 'agreement',
        title: 'Who these terms apply to',
        blocks: [
          'The service is provided by Operartis Analytics GmbH (“Operartis”, “we”). “You” means the person using the service and the organization you act for.',
          'If your organization has signed a separate agreement or quotation with Operartis, that document takes precedence over these terms where the two differ.',
        ],
      },
      {
        id: 'service',
        title: 'The service',
        blocks: [
          'Operartis is a software-as-a-service platform for planning and optimizing operations, including modules for demand forecasting, ABC-XYZ analysis, inventory optimization, vehicle routing, container loading, workforce scheduling and surgery scheduling. Modules marked as planned or beta are still in development and may change.',
          'The platform supports your decisions; it does not make them for you. Results depend on the data you provide, and you remain responsible for checking them and for the business decisions you take.',
        ],
      },
      {
        id: 'accounts',
        title: 'Accounts',
        blocks: [
          [
            'Provide accurate information when you register and keep it up to date.',
            'Keep your password confidential and tell us promptly if you suspect unauthorized access.',
            'Your organization’s administrators manage its users and are responsible for activity under their accounts.',
          ],
        ],
      },
      {
        id: 'use',
        title: 'Acceptable use',
        blocks: [
          'You agree not to:',
          [
            'use the service in breach of Vietnamese law or the rights of others;',
            'upload data you are not entitled to use, or malicious code;',
            'attempt to bypass security, disrupt the service or access other organizations’ data;',
            'copy, reverse engineer or resell the platform without our written consent.',
          ],
        ],
      },
      {
        id: 'data',
        title: 'Your data',
        blocks: [
          'You keep all rights to the data you upload and the results computed from it. You allow us to process that data solely to provide the service to your organization.',
          'Data you upload for a calculation and the results are deleted automatically after a limited retention period, so export anything you need to keep. Inputs you save in a library, together with the results saved with them, stay until you delete them. Personal data is handled as described in our Privacy Policy.',
        ],
      },
      {
        id: 'ip',
        title: 'Intellectual property',
        blocks: [
          'The platform, its software, models, design and documentation belong to Operartis. We grant you a limited, non-exclusive, non-transferable right to use them for your organization’s internal business purposes while your access is active.',
        ],
      },
      {
        id: 'fees',
        title: 'Fees',
        blocks: [
          'Fees and payment terms are set out in the agreement or quotation between Operartis and your organization. Prices exclude value-added tax unless stated otherwise.',
        ],
      },
      {
        id: 'liability',
        title: 'Availability and liability',
        blocks: [
          'We work to keep the service available and secure, but we do not guarantee that it will be uninterrupted or free of errors. We may carry out maintenance and change or discontinue features, and will give reasonable notice of significant changes.',
          'To the extent permitted by Vietnamese law, Operartis is not liable for indirect losses such as lost profit, lost revenue or business interruption, and our total liability is limited to the fees your organization paid for the service in the 12 months before the claim arose.',
        ],
      },
      {
        id: 'termination',
        title: 'Suspension and termination',
        blocks: [
          'You may stop using the service at any time. We may suspend or end access if these terms are breached, if fees remain unpaid, or if the law requires it. When access ends, your right to use the platform ends, and we delete your account data, the data you uploaded or saved and the results within 90 days, unless the law requires us to keep something longer.',
        ],
      },
      {
        id: 'law',
        title: 'Governing law and disputes',
        blocks: [
          'These terms are governed by the laws of Vietnam. We will first try to resolve any dispute through negotiation; if that fails, the dispute will be settled by the competent court in Vietnam.',
          'These terms are available in several languages. If the versions differ, the Vietnamese version prevails.',
        ],
      },
      {
        id: 'changes',
        title: 'Changes and contact',
        blocks: [
          'We may update these terms when the service or the law changes. The current version is always on this page, with the date of the last update at the top. Continued use of the service after an update means you accept the new terms.',
          'Questions about these terms: info@operartis.io.',
        ],
      },
    ],
  },
  vi: {
    title: 'Điều khoản dịch vụ',
    updated: 'Cập nhật lần cuối: 22/12/2026',
    lead: 'Các điều khoản này điều chỉnh việc bạn sử dụng operartis.io và nền tảng Operartis. Khi tạo tài khoản hoặc sử dụng nền tảng, bạn đồng ý với các điều khoản này.',
    contents: 'Trong trang này',
    sections: [
      {
        id: 'agreement',
        title: 'Đối tượng áp dụng',
        blocks: [
          'Dịch vụ được cung cấp bởi Operartis Analytics GmbH (“Operartis”, “chúng tôi”). “Bạn” là người sử dụng dịch vụ và tổ chức mà bạn đại diện.',
          'Nếu tổ chức của bạn đã ký hợp đồng hoặc báo giá riêng với Operartis, văn bản đó được ưu tiên áp dụng khi có khác biệt với các điều khoản này.',
        ],
      },
      {
        id: 'service',
        title: 'Dịch vụ',
        blocks: [
          'Operartis là nền tảng phần mềm dịch vụ (SaaS) cho hoạch định và tối ưu hoá vận hành, bao gồm các mô-đun dự báo nhu cầu, phân tích ABC-XYZ, tối ưu hoá tồn kho, định tuyến xe, xếp container, điều phối nhân sự và lập lịch phẫu thuật. Các mô-đun được đánh dấu là đã lên kế hoạch hoặc thử nghiệm (beta) vẫn đang được phát triển và có thể thay đổi.',
          'Nền tảng hỗ trợ bạn ra quyết định, không quyết định thay bạn. Kết quả phụ thuộc vào dữ liệu bạn cung cấp; bạn chịu trách nhiệm kiểm tra kết quả và về các quyết định kinh doanh của mình.',
        ],
      },
      {
        id: 'accounts',
        title: 'Tài khoản',
        blocks: [
          [
            'Cung cấp thông tin chính xác khi đăng ký và cập nhật khi có thay đổi.',
            'Giữ bí mật mật khẩu và thông báo ngay cho chúng tôi nếu nghi ngờ có truy cập trái phép.',
            'Quản trị viên của tổ chức quản lý người dùng của tổ chức và chịu trách nhiệm về hoạt động dưới các tài khoản đó.',
          ],
        ],
      },
      {
        id: 'use',
        title: 'Quy định sử dụng',
        blocks: [
          'Bạn cam kết không:',
          [
            'sử dụng dịch vụ trái pháp luật Việt Nam hoặc xâm phạm quyền của người khác;',
            'tải lên dữ liệu mà bạn không có quyền sử dụng, hoặc mã độc;',
            'tìm cách vượt qua biện pháp bảo mật, gây gián đoạn dịch vụ hoặc truy cập dữ liệu của tổ chức khác;',
            'sao chép, dịch ngược hoặc bán lại nền tảng khi chưa có sự đồng ý bằng văn bản của chúng tôi.',
          ],
        ],
      },
      {
        id: 'data',
        title: 'Dữ liệu của bạn',
        blocks: [
          'Bạn giữ mọi quyền đối với dữ liệu bạn tải lên và kết quả tính toán từ dữ liệu đó. Bạn cho phép chúng tôi xử lý dữ liệu này chỉ nhằm cung cấp dịch vụ cho tổ chức của bạn.',
          'Dữ liệu bạn tải lên cho một lần tính toán và kết quả của lần đó được tự động xoá sau một thời hạn lưu trữ nhất định, vì vậy hãy xuất những gì bạn cần lưu giữ. Dữ liệu đầu vào bạn lưu trong thư viện, cùng các kết quả lưu kèm, được giữ cho đến khi bạn xoá. Dữ liệu cá nhân được xử lý theo Chính sách bảo mật của chúng tôi.',
        ],
      },
      {
        id: 'ip',
        title: 'Sở hữu trí tuệ',
        blocks: [
          'Nền tảng, phần mềm, mô hình, thiết kế và tài liệu thuộc sở hữu của Operartis. Chúng tôi cấp cho bạn quyền sử dụng có giới hạn, không độc quyền, không thể chuyển nhượng, cho mục đích kinh doanh nội bộ của tổ chức bạn trong thời gian quyền truy cập còn hiệu lực.',
        ],
      },
      {
        id: 'fees',
        title: 'Phí dịch vụ',
        blocks: [
          'Phí và điều khoản thanh toán được quy định trong hợp đồng hoặc báo giá giữa Operartis và tổ chức của bạn. Giá chưa bao gồm thuế giá trị gia tăng, trừ khi có ghi chú khác.',
        ],
      },
      {
        id: 'liability',
        title: 'Tính sẵn sàng và trách nhiệm',
        blocks: [
          'Chúng tôi nỗ lực duy trì dịch vụ ổn định và an toàn, nhưng không cam kết dịch vụ hoạt động liên tục hoặc không có lỗi. Chúng tôi có thể bảo trì, thay đổi hoặc ngừng một số tính năng và sẽ thông báo trước hợp lý đối với các thay đổi quan trọng.',
          'Trong phạm vi pháp luật Việt Nam cho phép, Operartis không chịu trách nhiệm đối với các thiệt hại gián tiếp như mất lợi nhuận, mất doanh thu hoặc gián đoạn kinh doanh, và tổng trách nhiệm của chúng tôi được giới hạn ở mức phí mà tổ chức của bạn đã thanh toán cho dịch vụ trong 12 tháng trước khi phát sinh khiếu nại.',
        ],
      },
      {
        id: 'termination',
        title: 'Tạm ngừng và chấm dứt',
        blocks: [
          'Bạn có thể ngừng sử dụng dịch vụ bất cứ lúc nào. Chúng tôi có thể tạm ngừng hoặc chấm dứt quyền truy cập nếu các điều khoản này bị vi phạm, phí chưa được thanh toán, hoặc theo yêu cầu của pháp luật. Khi quyền truy cập chấm dứt, quyền sử dụng nền tảng của bạn chấm dứt, và chúng tôi xoá dữ liệu tài khoản, dữ liệu bạn đã tải lên hoặc lưu và các kết quả trong vòng 90 ngày, trừ khi pháp luật yêu cầu lưu lâu hơn.',
        ],
      },
      {
        id: 'law',
        title: 'Luật áp dụng và giải quyết tranh chấp',
        blocks: [
          'Các điều khoản này được điều chỉnh bởi pháp luật Việt Nam. Hai bên trước hết giải quyết tranh chấp thông qua thương lượng; nếu không thành, tranh chấp sẽ được giải quyết tại toà án có thẩm quyền của Việt Nam.',
          'Các điều khoản này có nhiều phiên bản ngôn ngữ. Nếu có khác biệt giữa các phiên bản, bản tiếng Việt được ưu tiên áp dụng.',
        ],
      },
      {
        id: 'changes',
        title: 'Thay đổi và liên hệ',
        blocks: [
          'Chúng tôi có thể cập nhật các điều khoản này khi dịch vụ hoặc pháp luật thay đổi. Phiên bản hiện hành luôn có tại trang này, kèm ngày cập nhật gần nhất ở phía trên. Việc tiếp tục sử dụng dịch vụ sau khi cập nhật đồng nghĩa với việc bạn chấp nhận điều khoản mới.',
          'Mọi câu hỏi về các điều khoản này: info@operartis.io.',
        ],
      },
    ],
  },
  de: {
    title: 'Nutzungsbedingungen',
    updated: 'Stand: 22. Dezember 2026',
    lead: 'Diese Bedingungen regeln Ihre Nutzung von operartis.io und der Operartis-Plattform. Mit der Erstellung eines Kontos oder der Nutzung der Plattform stimmen Sie ihnen zu.',
    contents: 'Auf dieser Seite',
    sections: [
      {
        id: 'agreement',
        title: 'Für wen diese Bedingungen gelten',
        blocks: [
          'Der Dienst wird von Operartis Analytics GmbH („Operartis“, „wir“) bereitgestellt. „Sie“ bezeichnet die Person, die den Dienst nutzt, und die Organisation, für die Sie handeln.',
          'Hat Ihre Organisation einen gesonderten Vertrag oder ein Angebot mit Operartis geschlossen, geht dieses Dokument bei Abweichungen diesen Bedingungen vor.',
        ],
      },
      {
        id: 'service',
        title: 'Der Dienst',
        blocks: [
          'Operartis ist eine Software-as-a-Service-Plattform für operative Planung und Optimierung, unter anderem mit Modulen für Bedarfsprognose, ABC-XYZ-Analyse, Bestandsoptimierung, Tourenplanung, Container-Beladung, Personaleinsatzplanung und OP-Planung. Als geplant oder Beta gekennzeichnete Module befinden sich noch in Entwicklung und können sich ändern.',
          'Die Plattform unterstützt Ihre Entscheidungen; sie trifft sie nicht für Sie. Die Ergebnisse hängen von den von Ihnen bereitgestellten Daten ab. Sie bleiben dafür verantwortlich, sie zu prüfen, und für Ihre geschäftlichen Entscheidungen.',
        ],
      },
      {
        id: 'accounts',
        title: 'Konten',
        blocks: [
          [
            'Machen Sie bei der Registrierung zutreffende Angaben und halten Sie sie aktuell.',
            'Halten Sie Ihr Passwort geheim und informieren Sie uns umgehend, wenn Sie einen unbefugten Zugriff vermuten.',
            'Die Administratoren Ihrer Organisation verwalten deren Nutzer und sind für Aktivitäten unter deren Konten verantwortlich.',
          ],
        ],
      },
      {
        id: 'use',
        title: 'Zulässige Nutzung',
        blocks: [
          'Sie verpflichten sich, Folgendes zu unterlassen:',
          [
            'den Dienst unter Verstoß gegen vietnamesisches Recht oder Rechte Dritter zu nutzen;',
            'Daten hochzuladen, zu deren Nutzung Sie nicht berechtigt sind, oder Schadcode;',
            'Sicherheitsmaßnahmen zu umgehen, den Dienst zu stören oder auf Daten anderer Organisationen zuzugreifen;',
            'die Plattform ohne unsere schriftliche Zustimmung zu kopieren, zurückzuentwickeln oder weiterzuverkaufen.',
          ],
        ],
      },
      {
        id: 'data',
        title: 'Ihre Daten',
        blocks: [
          'Sie behalten alle Rechte an den von Ihnen hochgeladenen Daten und den daraus berechneten Ergebnissen. Sie gestatten uns, diese Daten ausschließlich zur Erbringung des Dienstes für Ihre Organisation zu verarbeiten.',
          'Daten, die Sie für eine Berechnung hochladen, und die Ergebnisse daraus werden nach einer begrenzten Aufbewahrungsfrist automatisch gelöscht; exportieren Sie daher, was Sie aufbewahren möchten. Eingaben, die Sie in einer Bibliothek speichern, bleiben samt den dazu gespeicherten Ergebnissen erhalten, bis Sie sie löschen. Personenbezogene Daten werden gemäß unserer Datenschutzerklärung behandelt.',
        ],
      },
      {
        id: 'ip',
        title: 'Geistiges Eigentum',
        blocks: [
          'Die Plattform, ihre Software, Modelle, Gestaltung und Dokumentation gehören Operartis. Wir räumen Ihnen ein beschränktes, nicht ausschließliches, nicht übertragbares Recht ein, sie für die internen Geschäftszwecke Ihrer Organisation zu nutzen, solange Ihr Zugang besteht.',
        ],
      },
      {
        id: 'fees',
        title: 'Entgelte',
        blocks: [
          'Entgelte und Zahlungsbedingungen ergeben sich aus dem Vertrag oder Angebot zwischen Operartis und Ihrer Organisation. Preise verstehen sich ohne Umsatzsteuer, sofern nicht anders angegeben.',
        ],
      },
      {
        id: 'liability',
        title: 'Verfügbarkeit und Haftung',
        blocks: [
          'Wir bemühen uns, den Dienst verfügbar und sicher zu halten, garantieren jedoch keinen unterbrechungs- oder fehlerfreien Betrieb. Wir können Wartungen durchführen sowie Funktionen ändern oder einstellen und kündigen wesentliche Änderungen mit angemessener Frist an.',
          'Soweit nach vietnamesischem Recht zulässig, haftet Operartis nicht für mittelbare Schäden wie entgangenen Gewinn, Umsatzausfall oder Betriebsunterbrechung; unsere Gesamthaftung ist auf die Entgelte begrenzt, die Ihre Organisation in den 12 Monaten vor Entstehung des Anspruchs für den Dienst gezahlt hat.',
        ],
      },
      {
        id: 'termination',
        title: 'Sperrung und Beendigung',
        blocks: [
          'Sie können die Nutzung des Dienstes jederzeit beenden. Wir können den Zugang sperren oder beenden, wenn gegen diese Bedingungen verstoßen wird, Entgelte unbezahlt bleiben oder das Gesetz es verlangt. Mit dem Ende des Zugangs endet Ihr Nutzungsrecht an der Plattform, und wir löschen Ihre Kontodaten, die von Ihnen hochgeladenen oder gespeicherten Daten und die Ergebnisse innerhalb von 90 Tagen, sofern das Gesetz keine längere Aufbewahrung verlangt.',
        ],
      },
      {
        id: 'law',
        title: 'Anwendbares Recht und Streitigkeiten',
        blocks: [
          'Diese Bedingungen unterliegen dem Recht Vietnams. Streitigkeiten versuchen wir zunächst durch Verhandlung beizulegen; gelingt dies nicht, entscheidet das zuständige Gericht in Vietnam.',
          'Diese Bedingungen liegen in mehreren Sprachen vor. Bei Abweichungen ist die vietnamesische Fassung maßgeblich.',
        ],
      },
      {
        id: 'changes',
        title: 'Änderungen und Kontakt',
        blocks: [
          'Wir können diese Bedingungen anpassen, wenn sich der Dienst oder die Rechtslage ändert. Die aktuelle Fassung finden Sie stets auf dieser Seite, mit dem Stand oben. Nutzen Sie den Dienst nach einer Änderung weiter, gelten die neuen Bedingungen als angenommen.',
          'Fragen zu diesen Bedingungen: info@operartis.io.',
        ],
      },
    ],
  },
};
