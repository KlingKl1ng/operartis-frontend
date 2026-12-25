import { describe, expect, test } from 'vitest';
import { translator, type TextKey } from './index';
import { dialogMessages } from './dialogMessages';
import { en } from './en';

const LANGUAGES = ['en', 'vi', 'de'] as const;
const OTHERS = ['production', 'finance', 'other'] as const;
const KEYS = Object.entries(en).flatMap(([group, texts]) => Object.keys(texts).map((name) => `${group}.${name}` as TextKey));

// Words that belong to sales and stock.
const SALES_WORDS = {
  en: /\b(items?|products?|sales?|demand|sku|quantit\w+|stocks?|stock-outs?|inventory|promotions?|sells?|selling|sold|slow movers?)\b/i,
  vi: /sản phẩm|mặt hàng|mã hàng|doanh số|nhu cầu|tồn kho|số lượng|khuyến mãi|hết hàng|thừa hàng|hàng hóa|bán (được|chậm|hàng)/i,
  de: /produkt(?!ion)|artikel|verkauf|verkäuf|absatz|umsatz|umsätz|nachfrage|\bwaren?\b|langsamdreher|bestand|bestände|menge|\bsku/i,
};
// The demand classes stand only beside sales; the names of the types and their hints name them on purpose; the rest is
// about the company or in no view of this page.
const APART = new RegExp([
  '^settings\\.about', '^sidebar\\.(planning_class|demand_class|planning_band_class)', '^page\\.type_', '^page\\.start_lead$', '^mapping\\.(template_drivers_note|drivers_format|drivers_optional)$',
  '^dashboard\\.search_placeholder$',
].join('|'));

describe('the words of the types', () => {
  test('no text speaks of products, sales or stock where the forecast is about something else', () => {
    const left: string[] = [];
    for (const lang of LANGUAGES) for (const type of OTHERS) {
      const t = translator(lang, type);
      for (const key of KEYS) if (!APART.test(key) && SALES_WORDS[lang].test(t(key).replace(/\{\w+\}/g, ''))) left.push(`${lang} ${type} ${key}: ${t(key)}`);
      for (const message of Object.keys(dialogMessages)) if (SALES_WORDS[lang].test(t.dialog(message))) left.push(`${lang} ${type} dialog: ${t.dialog(message)}`);
    }
    expect(left).toStrictEqual([]);
  });

  test('sales keeps its texts as they are written', () => {
    for (const lang of LANGUAGES) for (const key of KEYS) expect(translator(lang, 'sales')(key)).toBe(translator(lang)(key));
    expect(translator('en', 'sales').dialog('Raises demand')).toBe('Raises demand');
  });

  test('the types are called the same whichever one is chosen', () => {
    const names = KEYS.filter((key) => key.startsWith('page.type_') && key !== 'page.type_note');
    expect(names).toHaveLength(9);
    for (const lang of LANGUAGES) for (const type of OTHERS) for (const key of names) expect(translator(lang, type)(key)).toBe(translator(lang)(key));
  });

  test('every text keeps the places for its values', () => {
    const places = (text: string) => (text.match(/\{\w+\}/g) || []).sort();
    for (const lang of LANGUAGES) for (const type of OTHERS) for (const key of KEYS) expect(places(translator(lang, type)(key)), `${lang} ${type} ${key}`).toStrictEqual(places(translator(lang)(key)));
  });

  test('a line is called what it is', () => {
    const say = (lang: 'en' | 'vi' | 'de', type: (typeof OTHERS)[number]) => [translator(lang, type)('page.items_all', { count: 9 }), translator(lang, type)('page.find'), translator(lang, type)('page.previous_item')];
    expect(say('en', 'finance')).toStrictEqual(['9 accounts', 'Find an account', 'Previous account']);
    expect(say('en', 'production')).toStrictEqual(['9 measures', 'Find a measure', 'Previous measure']);
    expect(say('vi', 'finance')).toStrictEqual(['9 khoản mục', 'Tìm khoản mục', 'Khoản mục trước']);
    expect(say('de', 'finance')).toStrictEqual(['9 Posten', 'Posten suchen', 'Vorheriger Posten']);
    expect(say('de', 'other')).toStrictEqual(['9 Reihen', 'Reihe suchen', 'Vorherige Reihe']);
  });

  test('German calls a measure and a line by one word in the data window too', () => {
    const t = translator('de', 'production');
    expect(t.dialog('All items')).toBe('Alle Messreihen');
    expect(t('sidebar.planning_bias_test')).toContain('dieser Messreihe von');
    expect(t('dashboard.select_required')).toBe('Bitte wählen Sie mindestens eine Messreihe aus.');
    expect(translator('de', 'finance').dialog('All items')).toBe('Alle Posten');
    for (const type of ['production', 'other'] as const) {
      const say = translator('de', type);
      for (const key of KEYS) expect(say(key)).not.toContain('Posten');
      for (const message of Object.keys(dialogMessages)) expect(say.dialog(message)).not.toContain('Posten');
    }
  });

  test('the name of a line is never changed, only the words around it', () => {
    expect(translator('en', 'finance')('page.open_item', { item: 'Item sales' })).toBe('Open Item sales');
    expect(translator('en', 'finance').dialog('Handling for Product sales')).toBe('Handling for Product sales');
    expect(translator('de', 'finance').dialog('Umsatz Produkt A')).toBe('Umsatz Produkt A');
    expect(translator('en', 'finance').dialog('3 empty quantities')).toBe('3 empty values');
  });
});
