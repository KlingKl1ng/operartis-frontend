// The questions at the top of the privacy policy and the terms. An answer is never written here in other words: it is a
// quotation from the text of the same language. Change the text, and the build tells which answer no longer fits.
import type { Lang } from '../site/language';
import type { Question } from './document';

export const privacyQuestions: Record<Lang, Question[]> = {
  en: [
    { ask: 'Do you sell my data?', answer: 'We do not sell personal data and we do not use it for advertising.' },
    { ask: 'Who can see what I upload?', answer: 'Data is separated by organization; users of one organization cannot see another organization’s data.' },
    { ask: 'Where is my data stored?', answer: 'Our servers are located in Germany, so your data is stored and processed outside Vietnam.' },
    { ask: 'How long do you keep my files?', answer: 'Data you upload for a calculation and the results are kept only for a limited retention period and then deleted automatically. Inputs you save in a library, together with the results saved with them, stay until you delete them; you can do that at any time.' },
    { ask: 'Do you use tracking cookies?', answer: 'We do not use analytics, advertising or tracking cookies.' },
    { ask: 'Who do I write to?', answer: 'To exercise these rights, write to info@operartis.io.' },
  ],
  vi: [
    { ask: 'Dữ liệu của tôi có bị bán không?', answer: 'Chúng tôi không bán dữ liệu cá nhân và không dùng dữ liệu cho mục đích quảng cáo.' },
    { ask: 'Ai xem được những gì tôi tải lên?', answer: 'Dữ liệu được tách biệt theo từng tổ chức; người dùng của tổ chức này không thể xem dữ liệu của tổ chức khác.' },
    { ask: 'Dữ liệu của tôi được lưu ở đâu?', answer: 'Máy chủ của chúng tôi đặt tại Đức, vì vậy dữ liệu của bạn được lưu trữ và xử lý ngoài Việt Nam.' },
    { ask: 'Tệp của tôi được giữ bao lâu?', answer: 'Dữ liệu bạn tải lên cho một lần tính toán và kết quả của lần đó chỉ được lưu trong một thời hạn nhất định, sau đó được tự động xoá. Dữ liệu đầu vào bạn lưu trong thư viện, cùng các kết quả lưu kèm, được giữ cho đến khi bạn xoá; bạn có thể xoá bất cứ lúc nào.' },
    { ask: 'Có cookie theo dõi không?', answer: 'Chúng tôi không dùng cookie phân tích, quảng cáo hay theo dõi.' },
    { ask: 'Tôi viết thư cho ai?', answer: 'Để thực hiện các quyền này, hãy viết thư đến info@operartis.io.' },
  ],
  de: [
    { ask: 'Verkaufen Sie meine Daten?', answer: 'Wir verkaufen keine personenbezogenen Daten und nutzen sie nicht für Werbung.' },
    { ask: 'Wer sieht, was ich hochlade?', answer: 'Daten sind nach Organisationen getrennt; Nutzer einer Organisation können die Daten einer anderen nicht einsehen.' },
    { ask: 'Wo liegen meine Daten?', answer: 'Unsere Server befinden sich in Deutschland, Ihre Daten werden also außerhalb Vietnams gespeichert und verarbeitet.' },
    { ask: 'Wie lange bleiben meine Dateien?', answer: 'Daten, die Sie für eine Berechnung hochladen, und die Ergebnisse daraus werden nur für eine begrenzte Aufbewahrungsfrist gespeichert und danach automatisch gelöscht. Eingaben, die Sie in einer Bibliothek speichern, bleiben samt den dazu gespeicherten Ergebnissen erhalten, bis Sie sie löschen; das können Sie jederzeit tun.' },
    { ask: 'Gibt es Tracking-Cookies?', answer: 'Analyse-, Werbe- oder Tracking-Cookies verwenden wir nicht.' },
    { ask: 'An wen schreibe ich?', answer: 'Zur Ausübung dieser Rechte schreiben Sie an info@operartis.io.' },
  ],
};

export const termsQuestions: Record<Lang, Question[]> = {
  en: [
    { ask: 'Who owns the data I upload?', answer: 'You keep all rights to the data you upload and the results computed from it.' },
    { ask: 'What does it cost?', answer: 'Fees and payment terms are set out in the agreement or quotation between Operartis and your organization.' },
    { ask: 'Does the platform decide for me?', answer: 'The platform supports your decisions; it does not make them for you.' },
    { ask: 'When can I stop?', answer: 'You may stop using the service at any time.' },
    { ask: 'What are you liable for?', answer: 'To the extent permitted by Vietnamese law, Operartis is not liable for indirect losses such as lost profit, lost revenue or business interruption, and our total liability is limited to the fees your organization paid for the service in the 12 months before the claim arose.' },
    { ask: 'Which law applies?', answer: 'These terms are governed by the laws of Vietnam.' },
    { ask: 'Which language version counts?', answer: 'If the versions differ, the Vietnamese version prevails.' },
  ],
  vi: [
    { ask: 'Dữ liệu tôi tải lên là của ai?', answer: 'Bạn giữ mọi quyền đối với dữ liệu bạn tải lên và kết quả tính toán từ dữ liệu đó.' },
    { ask: 'Chi phí được tính thế nào?', answer: 'Phí và điều khoản thanh toán được quy định trong hợp đồng hoặc báo giá giữa Operartis và tổ chức của bạn.' },
    { ask: 'Nền tảng có quyết định thay tôi không?', answer: 'Nền tảng hỗ trợ bạn ra quyết định, không quyết định thay bạn.' },
    { ask: 'Khi nào tôi có thể ngừng?', answer: 'Bạn có thể ngừng sử dụng dịch vụ bất cứ lúc nào.' },
    { ask: 'Operartis chịu trách nhiệm đến đâu?', answer: 'Trong phạm vi pháp luật Việt Nam cho phép, Operartis không chịu trách nhiệm đối với các thiệt hại gián tiếp như mất lợi nhuận, mất doanh thu hoặc gián đoạn kinh doanh, và tổng trách nhiệm của chúng tôi được giới hạn ở mức phí mà tổ chức của bạn đã thanh toán cho dịch vụ trong 12 tháng trước khi phát sinh khiếu nại.' },
    { ask: 'Luật nào được áp dụng?', answer: 'Các điều khoản này được điều chỉnh bởi pháp luật Việt Nam.' },
    { ask: 'Bản ngôn ngữ nào được ưu tiên?', answer: 'Nếu có khác biệt giữa các phiên bản, bản tiếng Việt được ưu tiên áp dụng.' },
  ],
  de: [
    { ask: 'Wem gehören meine Daten?', answer: 'Sie behalten alle Rechte an den von Ihnen hochgeladenen Daten und den daraus berechneten Ergebnissen.' },
    { ask: 'Was kostet es?', answer: 'Entgelte und Zahlungsbedingungen ergeben sich aus dem Vertrag oder Angebot zwischen Operartis und Ihrer Organisation.' },
    { ask: 'Entscheidet die Plattform für mich?', answer: 'Die Plattform unterstützt Ihre Entscheidungen; sie trifft sie nicht für Sie.' },
    { ask: 'Wann kann ich aufhören?', answer: 'Sie können die Nutzung des Dienstes jederzeit beenden.' },
    { ask: 'Wofür haften Sie?', answer: 'Soweit nach vietnamesischem Recht zulässig, haftet Operartis nicht für mittelbare Schäden wie entgangenen Gewinn, Umsatzausfall oder Betriebsunterbrechung; unsere Gesamthaftung ist auf die Entgelte begrenzt, die Ihre Organisation in den 12 Monaten vor Entstehung des Anspruchs für den Dienst gezahlt hat.' },
    { ask: 'Welches Recht gilt?', answer: 'Diese Bedingungen unterliegen dem Recht Vietnams.' },
    { ask: 'Welche Sprachfassung gilt?', answer: 'Bei Abweichungen ist die vietnamesische Fassung maßgeblich.' },
  ],
};
