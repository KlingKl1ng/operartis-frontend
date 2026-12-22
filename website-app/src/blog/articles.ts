// The articles of the blog, newest first: when they were written, their headlines and their first words.
import type { Topic } from '../contact/message';
import type { Lang } from '../site/language';
import { MODULES, type Module } from '../site/modules';

export interface Article {
  /** The module it is about; its address is in site/modules.ts. */
  module: Module;
  date: string;
  minutes: number;
  /** What a reader who books a demo wants to talk about. */
  topic: Topic;
  words: Record<Lang, { title: string; lead: string }>;
}

export const ARTICLES: Article[] = [
  {
    module: 'surgery', date: '2026-12-22', minutes: 3, topic: 'theatres',
    words: {
      en: {
        title: 'Why surgery is hard to schedule',
        lead: 'Every waiting list raises one question: which operation takes place on which day, and in which theatre? Here is why that question is hard, where it comes up and who has to answer it, followed by a short look at the Operartis Surgery Scheduling module.',
      },
      vi: {
        title: 'Vì sao xếp lịch mổ là một bài toán khó',
        lead: 'Mỗi danh sách chờ mổ đều đặt ra một câu hỏi: ca nào mổ ngày nào, ở phòng mổ nào? Bài viết này nói về lý do đây là một câu hỏi khó, câu hỏi này xuất hiện ở đâu và ai phải trả lời, sau đó giới thiệu ngắn về mô-đun Lập Lịch Phẫu Thuật của Operartis.',
      },
      de: {
        title: 'Warum OP-Pläne schwer zu erstellen sind',
        lead: 'Jede Warteliste stellt eine Frage: Welche Operation findet an welchem Tag in welchem Saal statt? Dieser Beitrag erklärt, warum die Frage schwierig ist, wo sie auftaucht und wer sie beantworten muss, und stellt danach kurz das Modul OP-Planung von Operartis vor.',
      },
    },
  },
  {
    module: 'workforce', date: '2026-12-15', minutes: 3, topic: 'rosters',
    words: {
      en: {
        title: 'Why hospital rosters are hard to plan',
        lead: 'Every roster starts with one question: who works which shift, on which ward? Here is why that question is hard, where it comes up and who has to answer it, followed by a short look at the Operartis Workforce Scheduling module.',
      },
      vi: {
        title: 'Vì sao xếp lịch trực bệnh viện là một bài toán khó',
        lead: 'Mỗi lịch trực đều bắt đầu từ một câu hỏi: ai trực ca nào, ở khoa nào? Bài viết này nói về lý do đây là một câu hỏi khó, câu hỏi này xuất hiện ở đâu và ai phải trả lời, sau đó giới thiệu ngắn về mô-đun Điều Phối Nhân Sự của Operartis.',
      },
      de: {
        title: 'Warum Dienstpläne im Krankenhaus schwer zu planen sind',
        lead: 'Jeder Dienstplan beginnt mit einer Frage: Wer arbeitet in welcher Schicht auf welcher Station? Dieser Beitrag erklärt, warum die Frage schwierig ist, wo sie auftaucht und wer sie beantworten muss, und stellt danach kurz das Modul Personaleinsatzplanung von Operartis vor.',
      },
    },
  },
  {
    module: 'container', date: '2026-12-15', minutes: 3, topic: 'loads',
    words: {
      en: {
        title: 'Why loading containers well is hard',
        lead: 'Every shipment starts with one question: how do we fit these goods into as few containers or trucks as possible, safely, and in the right order? Here is why that question is hard, where it comes up and who has to answer it, followed by a short look at the Operartis Container Optimization module.',
      },
      vi: {
        title: 'Vì sao xếp hàng vào container cho tốt là một bài toán khó',
        lead: 'Mỗi lô hàng đều bắt đầu từ một câu hỏi: làm sao xếp số hàng này vào ít container hoặc xe tải nhất, an toàn và đúng thứ tự giao? Bài viết này nói về lý do đây là một câu hỏi khó, câu hỏi này xuất hiện ở đâu và ai phải trả lời, sau đó giới thiệu ngắn về mô-đun Tối Ưu Hóa Container của Operartis.',
      },
      de: {
        title: 'Warum gutes Beladen von Containern schwierig ist',
        lead: 'Jede Sendung beginnt mit einer Frage: Wie passen diese Waren in möglichst wenige Container oder Lkw, sicher und in der richtigen Reihenfolge? Dieser Beitrag erklärt, warum die Frage schwierig ist, wo sie auftaucht und wer sie beantworten muss, und stellt danach kurz das Modul Container-Optimierung von Operartis vor.',
      },
    },
  },
  {
    module: 'forecasting', date: '2026-11-15', minutes: 3, topic: 'demand',
    words: {
      en: {
        title: 'Why every plan starts with a forecast',
        lead: 'Every plan in a supply chain starts with one question: how much will we sell? Here is why that question matters, where the answer is used and who needs it, followed by a short look at the Operartis forecaster.',
      },
      vi: {
        title: 'Vì sao mọi kế hoạch đều bắt đầu từ dự báo',
        lead: 'Mọi kế hoạch trong chuỗi cung ứng đều bắt đầu từ một câu hỏi: chúng ta sẽ bán được bao nhiêu? Bài viết này nói về lý do câu hỏi đó quan trọng, câu trả lời được dùng ở đâu và ai cần điều đó, sau đó giới thiệu ngắn về công cụ dự báo của Operartis.',
      },
      de: {
        title: 'Warum jeder Plan mit einer Prognose beginnt',
        lead: 'Jeder Plan in der Lieferkette beginnt mit einer Frage: Wie viel werden wir verkaufen? Dieser Beitrag erklärt, warum die Frage wichtig ist, wo die Antwort gebraucht wird und wer sie braucht, und zeigt dann kurz den Forecaster von Operartis.',
      },
    },
  },
  {
    module: 'routing', date: '2026-11-15', minutes: 3, topic: 'routes',
    words: {
      en: {
        title: 'Why delivery routes are hard to plan',
        lead: 'Every delivery day starts with one question: which vehicle visits which customer, and in what order? Here is why that question is hard, where it comes up and who has to answer it, followed by a short look at the Operartis Vehicle Routing module.',
      },
      vi: {
        title: 'Vì sao lập tuyến giao hàng là một bài toán khó',
        lead: 'Mỗi ngày giao hàng đều bắt đầu từ một câu hỏi: một đội xe tải nên được điều tuyến giao hàng đến khách hàng nào, và theo thứ tự ra sao? Bài viết này nói về lý do đây là một câu hỏi khó, câu hỏi này xuất hiện ở đâu và ai phải trả lời, sau đó giới thiệu ngắn về mô-đun Định Tuyến Xe của Operartis.',
      },
      de: {
        title: 'Warum Liefertouren schwer zu planen sind',
        lead: 'Jeder Liefertag beginnt mit einer Frage: Welches Fahrzeug fährt zu welchem Kunden, und in welcher Reihenfolge? Dieser Beitrag erklärt, warum die Frage schwierig ist, wo sie sich stellt und wer sie beantworten muss, und zeigt dann kurz das Modul Vehicle Routing von Operartis.',
      },
    },
  },
  {
    module: 'inventory', date: '2026-11-15', minutes: 3, topic: 'stock',
    words: {
      en: {
        title: 'Why stock levels are hard to set',
        lead: 'Every stocked item raises the same question: how much safety stock do we need, and when do we reorder? Here is why that question is hard, where it comes up and who has to answer it, followed by a short look at the Operartis Inventory Optimizer.',
      },
      vi: {
        title: 'Vì sao khó xác định mức tồn kho an toàn',
        lead: 'Đối với mỗi mã hàng trong kho đều phải cần đặt ra cùng một câu hỏi: cần bao nhiêu tồn kho an toàn, và khi nào nên đặt hàng lại, và số lượng đặt hàng nên là bao nhiêu? Bài viết này nói về lý do tối ưu hoá tồn kho là một bài toán khó, vấn đề này xuất hiện ở đâu và ai phải giải quyết vấn đề này, sau đó giới thiệu ngắn về mô-đun Tối Ưu Hóa Tồn Kho của Operartis.',
      },
      de: {
        title: 'Warum Bestände schwer festzulegen sind',
        lead: 'Jeder gelagerte Artikel stellt dieselbe Frage: Wie viel Sicherheitsbestand brauchen wir, und wann bestellen wir nach? Dieser Beitrag erklärt, warum die Frage schwierig ist, wo sie sich stellt und wer sie beantworten muss, und zeigt dann kurz den Inventory Optimizer von Operartis.',
      },
    },
  },
  {
    module: 'abcxyz', date: '2026-11-15', minutes: 3, topic: 'stock',
    words: {
      en: {
        title: 'Why not every item deserves the same attention',
        lead: 'Every planner with a long item list faces the same question: which items deserve the tightest control? Here is why that question matters, where the answer is used and who needs it, followed by a short look at the Operartis ABC-XYZ Analysis.',
      },
      vi: {
        title: 'Vì sao không phải mã hàng nào cũng cần đuọc quan tâm như nhau',
        lead: 'Người lập kế hoạch có danh mục hàng dài thường gặp cùng một câu hỏi: mã hàng nào cần được kiểm soát chặt nhất? Bài viết này nói về lý do câu hỏi đó quan trọng, câu trả lời được dùng ở đâu và ai cần quan tâm vấn đề này, sau đó giới thiệu ngắn về mô-đun Phân Tích ABC-XYZ của Operartis.',
      },
      de: {
        title: 'Warum nicht jeder Artikel dieselbe Aufmerksamkeit verdient',
        lead: 'Jeder Planer mit einer langen Artikelliste steht vor derselben Frage: Welche Artikel verdienen die strengste Kontrolle? Dieser Beitrag erklärt, warum die Frage wichtig ist, wo die Antwort gebraucht wird und wer sie braucht, und zeigt dann kurz die ABC-XYZ-Analyse von Operartis.',
      },
    },
  },
];

export const articleAbout = (module: Module) => ARTICLES.find((article) => article.module === module)!;
export const addressOf = ({ module }: Article) => MODULES[module].article;
/** The page an article is built into, such as blog-vehicle-routing.html. */
export const pageOf = (article: Article) => `${addressOf(article).slice(2)}.html`;

const reading: Record<Lang, (minutes: number) => string> = {
  en: (minutes) => `${minutes} min read`,
  vi: (minutes) => `${minutes} phút đọc`,
  de: (minutes) => `${minutes} Min. Lesezeit`,
};
export const renderDate = ({ date, minutes }: Article, lang: Lang) => {
  const written = new Date(date).toLocaleDateString(lang === 'en' ? 'en-GB' : lang, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return `<time datetime="${date}">${written}</time><span>${reading[lang](minutes)}</span>`;
};
