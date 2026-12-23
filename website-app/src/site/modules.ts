// The modules of the platform: names, questions, pictures and articles, the same on every page.
import type { Lang } from './language';

export type Capability = 'demand' | 'movement' | 'schedules';
export type Module = 'forecasting' | 'inventory' | 'abcxyz' | 'routing' | 'container' | 'workforce' | 'surgery';

export const GROUPS: Record<Capability, Module[]> = {
  demand: ['forecasting', 'inventory', 'abcxyz'],
  movement: ['routing', 'container'],
  schedules: ['workforce', 'surgery'],
};
export const CAPABILITIES = Object.keys(GROUPS) as Capability[];

/** Each module's article and picture, a screenshot of its page. * stands for the language: there is one per language. */
export const MODULES: Record<Module, { article: string; picture: string }> = {
  forecasting: { article: './blog-ml-forecaster', picture: 'blog-forecaster-page-*.webp' },
  inventory: { article: './blog-inventory-optimizer', picture: 'blog-inventory-page-*.webp' },
  abcxyz: { article: './blog-abc-xyz-analysis', picture: 'blog-abcxyz-page-*.webp' },
  routing: { article: './blog-vehicle-routing', picture: 'blog-routing-page-*.webp' },
  container: { article: './blog-container-optimization', picture: 'blog-container-page-*.webp' },
  workforce: { article: './blog-workforce-scheduling', picture: 'blog-workforce-page-*.webp' },
  surgery: { article: './blog-surgery-scheduling', picture: 'blog-surgery-page-*.webp' },
};
export const pictureOf = (module: Module, lang: Lang) => `./assets/${MODULES[module].picture.replace('*', lang)}`;

interface ModuleText {
  capabilities: Record<Capability, { name: string; promise: string }>;
  modules: Record<Module, { name: string; question: string; caption: string }>;
  screenshot: (module: string) => string;
}

export const moduleText: Record<Lang, ModuleText> = {
  en: {
    capabilities: {
      demand: { name: 'Demand and stock', promise: 'What you need, and when.' },
      movement: { name: 'Movement', promise: 'How it gets there.' },
      schedules: { name: 'Schedules', promise: 'Who does what, where and when.' },
    },
    modules: {
      forecasting: { name: 'Forecasting', question: 'What will sell', caption: 'A demand forecast with its validation, from the sample data.' },
      inventory: { name: 'Inventory', question: 'When and how much to order', caption: 'A reorder policy, tested by simulation before you use it.' },
      abcxyz: { name: 'ABC-XYZ', question: 'Which items deserve attention', caption: 'Items sorted by value and by how steady their demand is.' },
      routing: { name: 'Vehicle routing', question: 'Which vehicle, which stops', caption: 'A delivery day in Ho Chi Minh City: 30 customers, every one served.' },
      container: { name: 'Container loading', question: 'What goes in, and where', caption: 'A 40-foot container packed in unloading order, with its centre of gravity.' },
      workforce: { name: 'Workforce', question: 'Who works which shift', caption: 'Four weeks for 67 people in the Berlin demo hospital.' },
      surgery: { name: 'Surgery', question: 'Which operation, room and day', caption: 'Two weeks in the operating theatres of the Berlin demo hospital.' },
    },
    screenshot: (module) => `${module} in Operartis`,
  },
  vi: {
    capabilities: {
      demand: { name: 'Nhu cầu và tồn kho', promise: 'Bạn cần gì, và khi nào.' },
      movement: { name: 'Vận chuyển', promise: 'Hàng đến nơi bằng cách nào.' },
      schedules: { name: 'Lịch làm việc', promise: 'Ai làm gì, ở đâu và khi nào.' },
    },
    modules: {
      forecasting: { name: 'Dự báo', question: 'Sẽ bán được bao nhiêu', caption: 'Một dự báo nhu cầu kèm phần kiểm chứng, từ dữ liệu mẫu.' },
      inventory: { name: 'Tồn kho', question: 'Khi nào đặt, đặt bao nhiêu', caption: 'Một chính sách đặt hàng, được thử bằng mô phỏng trước khi bạn dùng.' },
      abcxyz: { name: 'ABC-XYZ', question: 'Mặt hàng nào cần chú ý', caption: 'Các mặt hàng xếp theo giá trị và độ ổn định của nhu cầu.' },
      routing: { name: 'Định tuyến xe', question: 'Xe nào, điểm giao nào', caption: 'Một ngày giao hàng ở Thành phố Hồ Chí Minh: 30 khách, không bỏ sót ai.' },
      container: { name: 'Xếp container', question: 'Xếp gì, ở đâu', caption: 'Một container 40 feet xếp theo thứ tự dỡ hàng, kèm trọng tâm.' },
      workforce: { name: 'Điều phối nhân sự', question: 'Ai làm ca nào', caption: 'Bốn tuần cho 47 người ở bệnh viện mẫu tại TP. Hồ Chí Minh.' },
      surgery: { name: 'Lập lịch phẫu thuật', question: 'Ca mổ nào, phòng và ngày nào', caption: 'Hai tuần trong các phòng mổ của bệnh viện mẫu tại Berlin.' },
    },
    screenshot: (module) => `${module} trong Operartis`,
  },
  de: {
    capabilities: {
      demand: { name: 'Bedarf und Bestand', promise: 'Was Sie brauchen, und wann.' },
      movement: { name: 'Transport', promise: 'Wie es ans Ziel kommt.' },
      schedules: { name: 'Einsatzplanung', promise: 'Wer was macht, wo und wann.' },
    },
    modules: {
      forecasting: { name: 'Prognose', question: 'Was sich verkaufen wird', caption: 'Eine Bedarfsprognose mit ihrer Validierung, aus den Beispieldaten.' },
      inventory: { name: 'Bestand', question: 'Wann und wie viel bestellen', caption: 'Eine Bestellregel, vor dem Einsatz in der Simulation getestet.' },
      abcxyz: { name: 'ABC-XYZ', question: 'Welche Artikel Aufmerksamkeit brauchen', caption: 'Artikel nach Wert und nach der Stetigkeit ihres Bedarfs sortiert.' },
      routing: { name: 'Tourenplanung', question: 'Welches Fahrzeug, welche Stopps', caption: 'Ein Liefertag in Ho-Chi-Minh-Stadt: 30 Kunden, alle beliefert.' },
      container: { name: 'Container-Beladung', question: 'Was hineinpasst, und wohin', caption: 'Ein 40-Fuß-Container, in Entladereihenfolge gepackt, mit Schwerpunkt.' },
      workforce: { name: 'Personaleinsatz', question: 'Wer übernimmt welchen Dienst', caption: 'Vier Wochen für 67 Personen im Berliner Demo-Krankenhaus.' },
      surgery: { name: 'OP-Planung', question: 'Welche Operation, Saal und Tag', caption: 'Zwei Wochen in den OP-Sälen des Berliner Demo-Krankenhauses.' },
    },
    screenshot: (module) => `${module} in Operartis`,
  },
};
