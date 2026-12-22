// Texts of the Contact page. English for the markup is in contact.html, its translations are at the end of this file
// under the same data-t or data-l key. The build stops if a translation is missing.
import type { Lang, MarkupText } from '../site/language';
import type { Problem } from './message';

export interface ContactText {
  title: string;
  send: string;
  sending: string;
  problems: Record<Problem, string>;
  failed: string;
  thanks: (name: string) => string;
  answer: (email: string) => string;
  /** Under the drawing: with nothing, one, two and three parts filled in, and after sending. */
  states: [string, string, string, string, string];
}

export const contactText: Record<Lang, ContactText> = {
  en: {
    title: 'Operartis | Contact',
    send: 'Send message',
    sending: 'Sending…',
    problems: { missing: 'Please fill this in.', email: 'This email address does not look right.' },
    failed: 'Your message could not be sent. Please try again in a few minutes, or write to info@operartis.io. Everything you wrote is still here.',
    thanks: (name) => `Thank you, ${name}.`,
    answer: (email) => `Your message is on its way to us. We will answer to ${email}.`,
    states: ['Still a tangle.', 'Clearer already.', 'Nearly there.', 'Ready to send.', 'Sent.'],
  },
  vi: {
    title: 'Operartis | Liên hệ',
    send: 'Gửi tin nhắn',
    sending: 'Đang gửi…',
    problems: { missing: 'Vui lòng điền mục này.', email: 'Địa chỉ email này có vẻ chưa đúng.' },
    failed: 'Không gửi được tin nhắn. Vui lòng thử lại sau vài phút, hoặc viết thư đến info@operartis.io. Những gì bạn đã viết vẫn còn ở đây.',
    thanks: (name) => `Cảm ơn ${name}.`,
    answer: (email) => `Tin nhắn của bạn đang được gửi đến chúng tôi. Chúng tôi sẽ trả lời qua ${email}.`,
    states: ['Vẫn còn rối.', 'Đã rõ hơn rồi.', 'Sắp xong rồi.', 'Sẵn sàng để gửi.', 'Đã gửi.'],
  },
  de: {
    title: 'Operartis | Kontakt',
    send: 'Nachricht senden',
    sending: 'Wird gesendet…',
    problems: { missing: 'Bitte füllen Sie dieses Feld aus.', email: 'Diese E-Mail-Adresse scheint nicht zu stimmen.' },
    failed: 'Ihre Nachricht konnte nicht gesendet werden. Bitte versuchen Sie es in einigen Minuten noch einmal oder schreiben Sie an info@operartis.io. Ihr Text ist noch da.',
    thanks: (name) => `Vielen Dank, ${name}.`,
    answer: (email) => `Ihre Nachricht ist auf dem Weg zu uns. Wir antworten an ${email}.`,
    states: ['Noch ein Knäuel.', 'Schon klarer.', 'Fast geschafft.', 'Bereit zum Senden.', 'Gesendet.'],
  },
};

const vi = {
  'ask.h': 'Bạn thấy điều gì khó lên kế\u00a0hoạch?',
  'ask.p': 'Bạn có thể viết bằng tiếng Việt, tiếng Anh hoặc tiếng Đức. Chúng tôi trả lời qua email.',
  'ask.or': 'Hoặc viết thư trực tiếp đến',

  'f.wish': 'Tôi muốn',
  'wish.demo': 'Xem demo',
  'wish.advice': 'Được tư vấn',
  'wish.build': 'Đặt làm một công cụ',
  'wish.partner': 'Hợp tác',
  'wish.other': 'Hỏi việc khác',
  'f.topic': 'Về',
  'topic.demand': 'Nhu cầu',
  'topic.stock': 'Tồn kho',
  'topic.loads': 'Xếp container',
  'topic.routes': 'Tuyến giao hàng',
  'topic.rosters': 'Lịch trực',
  'topic.theatres': 'Phòng mổ',
  'topic.else': 'Chủ đề khác',
  'f.message': 'Bạn cần quyết định điều gì, và vì sao khó?',
  'f.optional': 'không bắt buộc',
  'f.name': 'Họ tên',
  'f.email': 'Email công việc',
  'f.company': 'Công ty',
  'f.privacy': 'Chúng tôi dùng thông tin của bạn để trả lời bạn, như mô tả trong',
  'f.policy': 'chính sách bảo mật',
  'f.again': 'Viết một tin nhắn khác',

  'next.h': 'Tiếp theo sẽ thế nào.',
  'next.1': 'Chúng tôi đọc và trả lời',
  'next.1p': 'Qua email, bằng tiếng Việt, tiếng Anh hoặc tiếng Đức.',
  'next.2': 'Chúng ta trao đổi về bài toán của bạn',
  'next.2p': 'Trong một buổi demo hoặc tư vấn: hiện nay bạn lập kế hoạch thế nào, điều gì khiến việc đó khó và bạn muốn đạt được gì.',
  'next.3': 'Bạn thử với dữ liệu của mình',
  'next.3p': 'Công cụ có sẵn nhận tệp Excel của bạn. Với công cụ riêng, chúng tôi làm trước một bản mẫu để đội ngũ của bạn thử nghiệm.',

  'help.h': 'Điều giúp chúng tôi trả lời tốt hơn.',
  'help.p': 'Một câu là đủ để bắt đầu. Nếu muốn viết nhiều hơn, bốn điều này cho chúng tôi biết nhiều nhất.',
  'help.1': 'Quyết định',
  'help.1p': 'Bạn quyết định điều gì, và bao lâu một lần?',
  'help.2': 'Quy mô',
  'help.2p': 'Bao nhiêu đơn hàng, mặt hàng, xe, nhân viên hay phòng?',
  'help.3': 'Giới hạn',
  'help.3p': 'Những quy tắc nào luôn phải được tuân thủ?',
  'help.4': 'Mục tiêu',
  'help.4p': 'Thế nào là tốt hơn: ít ki-lô-mét hơn, ít tồn kho hơn, ca làm công bằng hơn?',

  'find.mail': 'Email',
  'find.post': 'Địa chỉ',
  'find.de': 'Đức',
  'find.data': 'Thông tin của bạn',
  'find.datap': 'Chúng tôi không bán dữ liệu cá nhân và không dùng cho quảng cáo.',
  'find.policy': 'Đọc chính sách bảo mật',
};

const de: Record<keyof typeof vi, string> = {
  'ask.h': 'Sagen Sie uns, was schwer zu planen ist.',
  'ask.p': 'Schreiben Sie auf Deutsch, Englisch oder Vietnamesisch. Wir antworten per E-Mail.',
  'ask.or': 'Oder schreiben Sie direkt an',

  'f.wish': 'Ich möchte',
  'wish.demo': 'Eine Demo sehen',
  'wish.advice': 'Beraten werden',
  'wish.build': 'Ein Werkzeug bauen lassen',
  'wish.partner': 'Zusammenarbeiten',
  'wish.other': 'Etwas anderes fragen',
  'f.topic': 'Es geht um',
  'topic.demand': 'Bedarf',
  'topic.stock': 'Bestand',
  'topic.loads': 'Containerladungen',
  'topic.routes': 'Touren',
  'topic.rosters': 'Dienstpläne',
  'topic.theatres': 'OP-Säle',
  'topic.else': 'Etwas anderes',
  'f.message': 'Was müssen Sie entscheiden, und was macht es schwer?',
  'f.optional': 'optional',
  'f.name': 'Name',
  'f.email': 'Geschäftliche E-Mail',
  'f.company': 'Unternehmen',
  'f.privacy': 'Wir nutzen Ihre Angaben, um Ihnen zu antworten, wie beschrieben in der',
  'f.policy': 'Datenschutzerklärung',
  'f.again': 'Noch eine Nachricht schreiben',

  'next.h': 'Wie es weitergeht.',
  'next.1': 'Wir lesen und antworten',
  'next.1p': 'Per E-Mail, auf Deutsch, Englisch oder Vietnamesisch.',
  'next.2': 'Wir sprechen über Ihre Aufgabe',
  'next.2p': 'In einer Demo oder einem Beratungstermin: wie Sie heute planen, was es schwer macht und was Sie erreichen möchten.',
  'next.3': 'Sie probieren es mit Ihren Daten',
  'next.3p': 'Ein fertiges Werkzeug nimmt Ihre Excel-Datei. Für ein eigenes Werkzeug bauen wir zuerst einen Prototyp, den Ihr Team testen kann.',

  'help.h': 'Was uns hilft, gut zu antworten.',
  'help.p': 'Ein Satz genügt für den Anfang. Wenn Sie mehr schreiben möchten, sagen uns diese vier Dinge am meisten.',
  'help.1': 'Die Entscheidung',
  'help.1p': 'Was entscheiden Sie, und wie oft?',
  'help.2': 'Die Größe',
  'help.2p': 'Wie viele Aufträge, Artikel, Fahrzeuge, Menschen oder Räume?',
  'help.3': 'Die Grenzen',
  'help.3p': 'Welche Regeln müssen immer gelten?',
  'help.4': 'Das Ziel',
  'help.4p': 'Was wäre besser: weniger Kilometer, weniger Bestand, fairere Dienste?',

  'find.mail': 'E-Mail',
  'find.post': 'Anschrift',
  'find.de': 'Deutschland',
  'find.data': 'Ihre Angaben',
  'find.datap': 'Wir verkaufen keine personenbezogenen Daten und nutzen sie nicht für Werbung.',
  'find.policy': 'Datenschutzerklärung lesen',
};

export const contactMarkup: MarkupText<keyof typeof vi> = { vi, de };
