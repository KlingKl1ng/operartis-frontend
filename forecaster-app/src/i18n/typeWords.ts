// The words of a forecast type. The texts of the page were written for sales: they speak of items, products,
// sales and demand. For the other types the same texts are used with other words:
// 1. OWN: what one type says in its own way,
// 2. PLAIN: sentences where changing single words would not do,
// 3. word rules for all the rest.
// The rules work on our own texts before anything is filled in, so the name of a line never changes.
import type { LangCode } from '../../../app-shared/hooks';
import type { ForecastType } from '../domain/types';
import type { TextKey } from './index';

export type OtherType = Exclude<ForecastType, 'sales'>;
type Texts = Partial<Record<TextKey, string>>;
type Rule = [RegExp, string];

/** What a line is called: "item" in the English texts, "mặt hàng" in the Vietnamese ones. German has cases, see below. */
const EN: Record<OtherType, { one: string; many: string; a: string }> = {
  production: { one: 'measure', many: 'measures', a: 'a' }, finance: { one: 'account', many: 'accounts', a: 'an' }, other: { one: 'line', many: 'lines', a: 'a' },
};
const VI: Record<OtherType, string> = { production: 'chỉ số', finance: 'khoản mục', other: 'chỉ tiêu' };

// Not "Kennzahl": the accuracy texts call the error figures so.
const DE: Record<'production' | 'other', [string, string]> = { production: ['Messreihe', 'Messreihen'], other: ['Reihe', 'Reihen'] };

/** From the masculine "Posten" to a feminine word. What names one thing comes first; all that is left is the plural. */
const feminine = (one: string, many: string): Rule[] => [
  [/\bdes Postens\b/g, `der ${one}`], [/\bdieses Postens\b/g, `dieser ${one}`], [/\beines Postens\b/g, `einer ${one}`], [/\bjedes Postens\b/g, `jeder ${one}`],
  [/\bob der Posten\b/g, `ob die ${one}`], [/\bden Posten\b/g, `die ${one}`], [/\beinen Posten\b/g, `eine ${one}`], [/\beinem Posten\b/g, `einer ${one}`],
  [/\b(je|pro) Posten\b/g, `je ${one}`], [/\bfür Posten, Datum\b/g, `für ${one}, Datum`], [/Posten muss\b/g, `${one} muss`],
  [/Posten-/g, `${one}-`], [/Posten(?=[a-zäöüß])/g, many], [/Posten/g, many],
];

const RULES: Record<LangCode, (type: OtherType) => Rule[]> = {
  en: (type) => {
    const { one, many, a } = EN[type];
    return [
      [/\ban item\b|\ba product\b/g, `${a} ${one}`], [/\b(items|products)\b/gi, many], [/\b(item|product)\b/gi, one],
      [/\bquantities\b/gi, 'values'], [/\bquantity\b/gi, 'value'], [/\bsales\b/gi, 'values'], [/\bdemand\b/gi, 'the value'],
    ];
  },
  vi: (type) => [
    [/mặt hàng|mã hàng|sản phẩm/gi, VI[type]], [/giá trị số lượng/gi, 'giá trị'], [/số lượng|doanh số|nhu cầu/gi, 'giá trị'],
  ],
  // "Posten" bends like "Artikel", so an account needs nothing more. A measure and a line are feminine.
  de: (type) => [
    [/Artikeln(?![a-zäöüß])/g, 'Posten'], [/Artikel/g, 'Posten'], [/Produkt(en|e)(?![a-zäöüß])/g, 'Posten'], [/Produkt/g, 'Posten'],
    [/Mengenwert/g, 'Wert'], [/Mengenspalte/g, 'Wertspalte'], [/Mengen(?![a-zäöüß])/g, 'Werte'], [/Menge(?![a-zäöüß])/g, 'Wert'],
    [/Umsätze|Verkäufe/g, 'Werte'], [/umsätze|verkäufe/g, 'werte'], [/Umsatz|Absatz/g, 'Wert'], [/umsatz|absatz/g, 'wert'],
    ...(type === 'finance' ? [] : feminine(...DE[type])),
  ],
};

const inPlace = (found: string, word: string) => (found[0] !== found[0].toLowerCase() ? word[0].toUpperCase() + word.slice(1) : word);
/** One of our texts in the words of a type. What stands in braces is the name of a value and stays. */
export const inWordsOf = (text: string, lang: LangCode, type: OtherType): string => (
  RULES[lang](type).reduce((all, [rule, word]) => all.split(/(\{\w+\})/).map((piece, index) => (index % 2 ? piece : piece.replace(rule, (found) => inPlace(found, word)))).join(''), text)
);

/** What one type says in its own way. */
const OWN: Record<LangCode, Record<OtherType, Texts>> = {
  en: {
    production: {
      'page.start_title': 'What will the plant deliver?',
      'page.start_lead': 'Give it your history. You get a forecast for output, yield, downtime or energy, and an honest account of how far off it can be.',
      'page.type_note': 'This continues the history. It is not a production plan: how much to make depends on orders, stock and capacity.',
      'mapping.drivers_format': 'Vertical with drivers · planned volume and maintenance',
      'mapping.template_drivers_note': 'Rows without a value are the plan: the volumes and maintenance of the months to forecast.',
      'mapping.drivers_optional': 'Optional: planned volume, maintenance',
      'mapping.sku_col': 'Measure column', 'mapping.quantity_col': 'Value column', 'dashboard.table_sku': 'Measure',
    },
    finance: {
      'page.start_title': 'How will the year end?',
      'page.start_lead': 'Give it your history. You get a forecast for revenue, costs or cash, and an honest account of how far off it can be.',
      'page.type_note': 'Only you can open your finance forecasts.',
      'mapping.drivers_format': 'Vertical with drivers · units sold and headcount',
      'mapping.template_drivers_note': 'Rows without an amount are the plan: the units sold and the headcount of the months to forecast.',
      'mapping.drivers_optional': 'Optional: sales volume, headcount',
      'mapping.sku_col': 'Account column', 'mapping.quantity_col': 'Amount column', 'dashboard.table_sku': 'Account',
    },
    other: {
      'page.start_title': 'What comes next?',
      'page.start_lead': 'Give it your history, whatever it counts. You get a forecast for every line and an honest account of how far off it can be.',
      'mapping.drivers_optional': 'Optional: columns you can plan ahead',
      'mapping.drivers_format': 'Vertical with drivers',
      'mapping.template_drivers_note': 'Rows without a value are the plan: the drivers of the months to forecast.',
      'mapping.sku_col': 'Line column', 'mapping.quantity_col': 'Value column', 'dashboard.table_sku': 'Line',
    },
  },
  vi: {
    production: {
      'page.start_title': 'Nhà máy sẽ làm được bao nhiêu?',
      'page.start_lead': 'Hãy đưa vào dữ liệu quá khứ. Bạn nhận được dự báo cho sản lượng, tỷ lệ đạt, thời gian dừng máy hoặc năng lượng, và biết rõ dự báo có thể lệch bao nhiêu.',
      'page.type_note': 'Đây là dự báo tiếp nối quá khứ, không phải kế hoạch sản xuất: làm bao nhiêu còn tùy vào đơn hàng, tồn kho và năng lực.',
      'mapping.drivers_format': 'Dọc kèm nhân tố tác động · sản lượng kế hoạch và bảo trì',
      'mapping.template_drivers_note': 'Các dòng không có giá trị là kế hoạch: sản lượng và bảo trì của những tháng cần dự báo.',
      'mapping.drivers_optional': 'Tùy chọn: sản lượng kế hoạch, bảo trì',
      'mapping.sku_col': 'Cột chỉ số', 'mapping.quantity_col': 'Cột giá trị', 'dashboard.table_sku': 'Chỉ số',
    },
    finance: {
      'page.start_title': 'Cuối năm sẽ ra sao?',
      'page.start_lead': 'Hãy đưa vào dữ liệu quá khứ. Bạn nhận được dự báo cho doanh thu, chi phí hoặc dòng tiền, và biết rõ dự báo có thể lệch bao nhiêu.',
      'page.type_note': 'Chỉ mình bạn mở được các dự báo tài chính của bạn.',
      'mapping.drivers_format': 'Dọc kèm nhân tố tác động · lượng bán và nhân sự',
      'mapping.template_drivers_note': 'Các dòng không có số tiền là kế hoạch: lượng bán và nhân sự của những tháng cần dự báo.',
      'mapping.drivers_optional': 'Tùy chọn: lượng bán, nhân sự',
      'mapping.sku_col': 'Cột khoản mục', 'mapping.quantity_col': 'Cột số tiền', 'dashboard.table_sku': 'Khoản mục',
    },
    other: {
      'page.start_title': 'Điều gì sẽ đến tiếp theo?',
      'page.start_lead': 'Hãy đưa vào dữ liệu quá khứ, dù đó là con số gì. Bạn nhận được dự báo cho từng chỉ tiêu và biết rõ dự báo có thể lệch bao nhiêu.',
      'mapping.drivers_optional': 'Tùy chọn: các cột bạn có thể lên kế hoạch trước',
      'mapping.drivers_format': 'Dọc kèm nhân tố tác động',
      'mapping.template_drivers_note': 'Các dòng không có giá trị là kế hoạch: nhân tố tác động của những tháng cần dự báo.',
      'mapping.sku_col': 'Cột chỉ tiêu', 'mapping.quantity_col': 'Cột giá trị', 'dashboard.table_sku': 'Chỉ tiêu',
    },
  },
  de: {
    production: {
      'page.start_title': 'Was wird das Werk leisten?',
      'page.start_lead': 'Geben Sie Ihre Historie ein. Sie bekommen eine Prognose für Ausstoß, Ausbeute, Stillstand oder Energie und erfahren ehrlich, wie weit sie danebenliegen kann.',
      'page.type_note': 'Das ist eine Fortschreibung der Historie, kein Produktionsplan: Wie viel zu fertigen ist, hängt von Aufträgen, Bestand und Kapazität ab.',
      'mapping.drivers_format': 'Vertikal mit Treibern · Planmenge und Wartung',
      'mapping.template_drivers_note': 'Die Zeilen ohne Wert sind der Plan: Volumen und Wartung der zu prognostizierenden Monate.',
      'mapping.drivers_optional': 'Optional: geplantes Volumen, Wartung',
      'mapping.sku_col': 'Messreihenspalte', 'mapping.quantity_col': 'Wertspalte', 'dashboard.table_sku': 'Messreihe',
      ...german(...DE.production),
    },
    finance: {
      'page.start_title': 'Wie wird das Jahr enden?',
      'page.start_lead': 'Geben Sie Ihre Historie ein. Sie bekommen eine Prognose für Erlöse, Kosten oder Liquidität und erfahren ehrlich, wie weit sie danebenliegen kann.',
      'page.type_note': 'Ihre Finanzprognosen können nur Sie öffnen.',
      'mapping.drivers_format': 'Vertikal mit Treibern · verkaufte Stück und Personal',
      'mapping.template_drivers_note': 'Die Zeilen ohne Betrag sind der Plan: verkaufte Stück und Personal der zu prognostizierenden Monate.',
      'mapping.drivers_optional': 'Optional: verkaufte Stück, Personal',
      'mapping.sku_col': 'Postenspalte', 'mapping.quantity_col': 'Betragsspalte', 'dashboard.table_sku': 'Posten',
    },
    other: {
      'page.start_title': 'Was kommt als Nächstes?',
      'page.start_lead': 'Geben Sie Ihre Historie ein, was immer sie zählt. Sie bekommen für jede Reihe eine Prognose und erfahren ehrlich, wie weit sie danebenliegen kann.',
      'mapping.drivers_optional': 'Optional: Spalten, die Sie vorausplanen können',
      'mapping.drivers_format': 'Vertikal mit Treibern',
      'mapping.template_drivers_note': 'Die Zeilen ohne Wert sind der Plan: die Treiber der zu prognostizierenden Monate.',
      'mapping.sku_col': 'Reihenspalte', 'mapping.quantity_col': 'Wertspalte', 'dashboard.table_sku': 'Reihe',
      ...german(...DE.other),
    },
  },
};

/** The short texts that name a line, for a feminine German noun. */
function german(one: string, many: string): Texts {
  return {
    'page.items_all': `{count} ${many}`, 'page.items_one': `1 ${one}`, 'page.items_some': `{count} von {total} ${many}`, 'page.items_none': `keine ${many}`,
    'page.find': `${one} suchen`, 'page.no_match': `Keine ${one} passt.`, 'page.all_items': `Alle ${many}`,
    'page.previous_item': `Vorherige ${one}`, 'page.next_item': `Nächste ${one}`, 'page.items_list': many,
    'page.rerun_title': `Diese ${many} neu berechnen?`, 'page.at_work': `{done} von {total} ${many} fertig`,
  };
}

/** Sentences about demand, stock or a sale, said for any line. */
const PLAIN: Record<LangCode, Texts> = {
  en: {
    'sidebar.model_group_slow_mover': 'Mostly at zero',
    'sidebar.model_group_slow_mover_note': 'Made for values that are at zero most of the time. They are switched off for this kind of data. When they are on, items with many periods at zero are forecast by these models only.',
    'sidebar.info_wape': 'Weighted absolute percentage error: the total absolute error divided by the total absolute actual value, times 100. Unlike MAPE, one period with a very small actual value cannot dominate it, so it is the percentage to read for items that are sometimes close to zero. Unavailable when all actual values are zero. Lower is better.',
    'sidebar.validation_planning_description': 'The chosen model was run again at past cutoffs across the history, each time with only the data known at that point.',
    'sidebar.planning_bias_note': 'Bias is the average of actual − forecast. Above zero: the actual value was higher than the forecast.',
    'sidebar.planning_band_tested': 'Tested on later cutoffs the bands were not built from: the actual value was inside the 10%–90% band in {inside} of {pairs} forecasts of {products} items (aim: at least 80%) · below it {below} · above it {above}.',
    'sidebar.planning_band_note': 'A band is the forecast plus the item\'s own error spread times the 10% and 90% points of past errors. The items of a run share the shape; the width is the item\'s own. The test builds the bands from the earlier half of the cutoffs only and holds them against the later half.',
    'sidebar.info_meaning_planning': 'Each row shows how far the actual value was from past forecasts made that many periods ahead. The chosen model was run again at past cutoffs across the history, using only the data known at each cutoff.',
    'sidebar.info_purpose_planning': 'A plan needs to know not only what to expect, but how wrong that expectation usually is. The larger these errors are, the more room a plan or a budget needs.',
    'sidebar.info_planning_spread': 'The typical size of the miss, with large misses counting more. Lower is better.',
    'sidebar.info_planning_bias': 'The average error with its sign. Above zero: the actual value was usually higher than the forecast. Below zero: it was usually lower. Near zero is best.',
    'sidebar.info_interpretation_planning': 'The actual value was typically about 19 away from the forecast, and on average 10 above it. A plan built on exactly 100 would have been too low in two of the three periods.',
    'sidebar.calendar_forecast_note': 'Expected values · {count} calendar days. Confirmed closures forecast zero. Calendar coverage ends {end}.',
    'drivers.effect': 'Effect on the value', 'drivers.effect_units_event': '{value} in a period with the event', 'drivers.effect_units_level': '{value} for each +1',
    'job.max_skus': 'A run can contain at most 100 items.',
    'dashboard.select_required': 'Select at least one item.',
    'mapping.invalid_vertical_mapping': 'Select distinct columns for the item, the date and the value. Use valid dates and numeric values, one row per item and date, and the same complete, regular date range for every item (at least two periods).',
    'mapping.invalid_mapping': 'Choose a column for the items outside the period range and a consecutive, supported date range with at least one item.',
  },
  vi: {
    'sidebar.model_group_slow_mover': 'Phần lớn bằng 0',
    'sidebar.model_group_slow_mover_note': 'Dành cho dữ liệu bằng 0 trong phần lớn thời gian. Các mô hình này được tắt với loại dữ liệu này. Khi bật, những mặt hàng có nhiều kỳ bằng 0 chỉ được dự báo bằng các mô hình này.',
    'sidebar.info_wape': 'Sai số phần trăm tuyệt đối có trọng số: tổng sai số tuyệt đối chia cho tổng trị tuyệt đối của giá trị thực tế, rồi nhân 100. Khác với MAPE, một kỳ có giá trị thực tế rất nhỏ không thể chi phối kết quả, nên đây là tỷ lệ phần trăm nên xem với mặt hàng có lúc gần bằng 0. Không có khi mọi giá trị thực tế đều bằng 0. Càng thấp càng tốt.',
    'sidebar.validation_planning_description': 'Mô hình được chọn được chạy lại tại các mốc trong quá khứ trên toàn bộ lịch sử, mỗi lần chỉ dùng dữ liệu đã biết tại mốc đó.',
    'sidebar.planning_bias_note': 'Độ lệch là trung bình của thực tế − dự báo. Lớn hơn 0: giá trị thực tế cao hơn dự báo.',
    'sidebar.planning_band_tested': 'Kiểm tra trên các mốc sau, không dùng để xây khoảng: giá trị thực tế nằm trong khoảng 10%–90% ở {inside} trên {pairs} dự báo của {products} mặt hàng (mục tiêu: ít nhất 80%) · thấp hơn khoảng {below} · cao hơn khoảng {above}.',
    'sidebar.info_meaning_planning': 'Mỗi dòng cho biết giá trị thực tế lệch bao xa so với các dự báo trước đây được đưa ra trước từng ấy kỳ. Mô hình được chọn được chạy lại tại các mốc trong quá khứ trên toàn bộ lịch sử, mỗi lần chỉ dùng dữ liệu đã biết tại mốc đó.',
    'sidebar.info_purpose_planning': 'Khi lập kế hoạch, bạn cần biết không chỉ giá trị dự kiến mà cả mức sai lệch thường gặp của dự kiến đó. Sai số càng lớn thì kế hoạch hoặc ngân sách càng cần nhiều khoảng dự phòng.',
    'sidebar.info_planning_spread': 'Độ lớn sai lệch thường gặp, trong đó các sai lệch lớn được tính nặng hơn. Càng thấp càng tốt.',
    'sidebar.info_planning_bias': 'Sai số trung bình có dấu. Lớn hơn 0: giá trị thực tế thường cao hơn dự báo. Nhỏ hơn 0: thường thấp hơn. Càng gần 0 càng tốt.',
    'sidebar.info_interpretation_planning': 'Giá trị thực tế thường lệch khoảng 19 so với dự báo và trung bình cao hơn dự báo 10. Một kế hoạch dựa đúng vào 100 sẽ quá thấp ở hai trong ba kỳ.',
    'sidebar.calendar_forecast_note': 'Giá trị kỳ vọng · {count} ngày theo lịch. Dự báo bằng 0 vào những ngày đóng cửa đã xác nhận. Phạm vi lịch kết thúc vào {end}.',
    'drivers.effect': 'Tác động lên giá trị', 'drivers.effect_units_event': '{value} trong kỳ có sự kiện', 'drivers.effect_units_level': '{value} cho mỗi +1',
    'job.max_skus': 'Mỗi lần chạy chỉ có thể chứa tối đa 100 mặt hàng.',
    'dashboard.select_required': 'Vui lòng chọn ít nhất một mặt hàng.',
    'mapping.invalid_vertical_mapping': 'Chọn các cột mặt hàng, ngày và giá trị riêng biệt. Dùng ngày hợp lệ và giá trị dạng số, mỗi mặt hàng và ngày chỉ có một dòng, cùng phạm vi ngày đầy đủ và đều đặn cho mọi mặt hàng (ít nhất hai kỳ).',
  },
  de: {
    'sidebar.model_group_slow_mover': 'Meist null',
    'sidebar.model_group_slow_mover_note': 'Gedacht für Werte, die die meiste Zeit bei null liegen. Für diese Art von Daten sind sie ausgeschaltet. Sind sie an, werden Artikel mit vielen Perioden bei null nur mit diesen Modellen prognostiziert.',
    'sidebar.info_wape': 'Gewichteter absoluter prozentualer Fehler: die Summe der absoluten Fehler geteilt durch die Summe der absoluten Istwerte, mal 100. Anders als bei MAPE kann eine einzelne Periode mit sehr kleinem Istwert das Ergebnis nicht dominieren; bei Artikeln, die zeitweise nahe null liegen, ist dies daher der aussagekräftigere Prozentwert. Nicht verfügbar, wenn alle Istwerte null sind. Je niedriger, desto besser.',
    'sidebar.validation_planning_description': 'Das gewählte Modell wurde an früheren Stichtagen über die gesamte Historie erneut gerechnet, jeweils nur mit den damals bekannten Daten.',
    'sidebar.planning_bias_note': 'Der Bias ist der Mittelwert aus Ist − Prognose. Über null: Der Istwert lag über der Prognose.',
    'sidebar.planning_band_tested': 'Geprüft an späteren Stichtagen, aus denen die Bänder nicht gebildet wurden: Der Istwert lag bei {inside} von {pairs} Prognosen für {products} Artikel im 10-%–90-%-Band (Ziel: mindestens 80 %) · darunter {below} · darüber {above}.',
    'sidebar.info_meaning_planning': 'Jede Zeile zeigt, wie weit der Istwert von früheren Prognosen mit diesem Abstand abwich. Das gewählte Modell wurde dafür an früheren Zeitpunkten der gesamten Historie erneut ausgeführt, jeweils nur mit den damals bekannten Daten.',
    'sidebar.info_purpose_planning': 'Für die Planung zählt nicht nur der erwartete Wert, sondern auch, wie stark er üblicherweise verfehlt wird. Je größer diese Fehler sind, desto mehr Spielraum braucht ein Plan oder ein Budget.',
    'sidebar.info_planning_spread': 'Die typische Größe der Abweichung, wobei große Abweichungen stärker zählen. Niedriger ist besser.',
    'sidebar.info_planning_bias': 'Der durchschnittliche Fehler mit Vorzeichen. Über null: Der Istwert lag meist über der Prognose. Unter null: Er lag meist darunter. Nahe null ist am besten.',
    'sidebar.info_interpretation_planning': 'Der Istwert wich typischerweise um etwa 19 von der Prognose ab und lag im Schnitt 10 darüber. Ein Plan mit genau 100 wäre in zwei von drei Perioden zu niedrig gewesen.',
    'sidebar.calendar_forecast_note': 'Erwartete Werte · {count} Kalendertage. Für bestätigte Schließtage beträgt die Prognose null. Die Kalenderabdeckung endet am {end}.',
    'drivers.effect': 'Wirkung auf den Wert', 'drivers.effect_units_event': '{value} in einer Periode mit dem Ereignis', 'drivers.effect_units_level': '{value} je +1',
    'job.max_skus': 'Ein Lauf darf höchstens 100 Artikel enthalten.',
    'dashboard.select_required': 'Bitte wählen Sie mindestens einen Artikel aus.',
    'mapping.invalid_vertical_mapping': 'Wählen Sie unterschiedliche Spalten für Artikel, Datum und Wert. Verwenden Sie gültige Datumswerte und numerische Werte, eine Zeile pro Artikel und Datum sowie denselben vollständigen, regelmäßigen Zeitraum für alle Artikel (mindestens zwei Perioden).',
  },
};

/** What the types themselves are called and hold: the same under every type. */
export const TYPE_NAMES = /^page\.type_(?!note$)/;
/** The text a type has for a key in place of the common one, if it has one. */
export const ownText = (key: TextKey, lang: LangCode, type: OtherType): string | undefined => {
  const own = OWN[lang][type][key];
  if (own != null) return own;
  const plain = PLAIN[lang][key];
  return plain == null ? undefined : inWordsOf(plain, lang, type);
};

/** Texts of the data window that need a sentence of their own, by their English wording for sales. */
export const PLAIN_DIALOG: Record<string, Record<LangCode, string>> = {
  Units: { en: 'Amount', vi: 'Giá trị tuyệt đối', de: 'Betrag' },
  'Intermittent activity: recorded zero sales alternate with occasional nonzero sales.': {
    en: 'Intermittent activity: recorded zeros alternate with occasional other values.', vi: 'Hoạt động gián đoạn: các kỳ ghi nhận giá trị bằng 0 xen kẽ với một số kỳ có giá trị khác 0.', de: 'Unregelmäßige Aktivität: Aufgezeichnete Nullwerte wechseln sich mit gelegentlichen anderen Werten ab.',
  },
  'The surrounding values do not tell us whether a missing period had zero sales or unrecorded sales, so no filling method is recommended.': {
    en: 'The surrounding values do not tell us whether a missing period was zero or was not recorded, so no filling method is recommended.', vi: 'Các giá trị xung quanh không cho biết kỳ thiếu có giá trị bằng 0 hay chưa được ghi nhận, nên chưa đề xuất phương pháp điền.', de: 'Die umgebenden Werte zeigen nicht, ob eine fehlende Periode null war oder nicht erfasst wurde. Deshalb wird keine Füllmethode empfohlen.',
  },
  'Check the sales or inventory records for each missing period. Enter zero only when no sales are confirmed; otherwise recover the missing sales totals and upload the corrected file.': {
    en: 'Check your records for each missing period. Enter zero only when the value is confirmed to be zero; otherwise recover the missing values and upload the corrected file.', vi: 'Kiểm tra bản ghi của bạn cho từng kỳ thiếu. Chỉ nhập 0 khi xác nhận giá trị đúng bằng 0; nếu không, khôi phục các giá trị thiếu và tải lên tệp đã sửa.', de: 'Prüfen Sie Ihre Aufzeichnungen zu jeder fehlenden Periode. Tragen Sie null nur ein, wenn der Wert bestätigt null ist; andernfalls ergänzen Sie die fehlenden Werte und laden Sie die korrigierte Datei hoch.',
  },
  'Filling may conceal a change in activity or invent sales before the item launch. Check the source history first.': {
    en: 'Filling may conceal a change in activity or invent values from before the item existed. Check the source history first.', vi: 'Việc điền có thể che khuất thay đổi hoạt động hoặc tạo giá trị trước khi mặt hàng tồn tại. Hãy kiểm tra lịch sử nguồn trước.', de: 'Das Füllen kann Aktivitätsänderungen verdecken oder Werte aus der Zeit vor dem Bestehen des Artikels erfinden. Prüfen Sie zuerst die Quellhistorie.',
  },
  'Recover the missing records from your sales or inventory system, then upload the corrected file.': {
    en: 'Recover the missing records from the system they come from, then upload the corrected file.', vi: 'Khôi phục các bản ghi thiếu từ hệ thống nguồn, rồi tải lên tệp đã sửa.', de: 'Stellen Sie die fehlenden Datensätze aus dem Quellsystem wieder her und laden Sie die korrigierte Datei hoch.',
  },
  'Missing values must not be treated as zero unless zero sales are confirmed.': {
    en: 'Missing values must not be treated as zero unless zero is confirmed.', vi: 'Không coi giá trị thiếu là 0 trừ khi đã xác nhận đúng bằng 0.', de: 'Fehlende Werte dürfen nur als null behandelt werden, wenn null bestätigt ist.',
  },
  'Check the item launch date first. Do not invent sales before the item existed.': {
    en: 'Check first since when the item exists. Do not invent values from before that.', vi: 'Kiểm tra trước xem mặt hàng có từ khi nào. Không tạo giá trị cho thời gian trước đó.', de: 'Prüfen Sie zuerst, seit wann es den Artikel gibt. Ergänzen Sie keine Werte für die Zeit davor.',
  },
  'Check that the item was still active and sales did not change during the missing periods.': {
    en: 'Check that the item was still active and its values did not change during the missing periods.', vi: 'Kiểm tra mặt hàng vẫn còn hoạt động và giá trị không thay đổi trong các kỳ thiếu.', de: 'Prüfen Sie, ob der Artikel noch aktiv war und sich der Wert während der fehlenden Perioden nicht verändert hat.',
  },
  'These values are far from the level of the periods around them. Keep a value that was real demand. Set aside one that was not, such as a stock-out, a data error or a one-off order.': {
    en: 'These values are far from the level of the periods around them. Keep a value that belongs to the normal course of things. Set aside one that does not, such as a data error or a one-off event.', vi: 'Các giá trị này lệch xa mức của các kỳ xung quanh. Giữ lại giá trị thuộc diễn biến bình thường. Loại ra giá trị không thuộc, ví dụ do lỗi dữ liệu hoặc sự kiện một lần.', de: 'Diese Werte liegen weit vom Niveau der umliegenden Perioden entfernt. Behalten Sie Werte, die zum normalen Verlauf gehören. Klammern Sie Werte aus, die es nicht tun, etwa bei Datenfehlern oder einmaligen Ereignissen.',
  },
  'A driver is a column that moves demand and that you can plan: a promotion, a price, an event. The forecast learns its effect from the history and applies your plan.': {
    en: 'A driver is a column that moves the value and that you can plan, such as a volume, a headcount or an event. The forecast learns its effect from the history and applies your plan.', vi: 'Nhân tố tác động là một cột làm thay đổi giá trị và bạn có thể lên kế hoạch trước, ví dụ một khối lượng, số nhân sự hoặc một sự kiện. Dự báo học tác động của nó từ lịch sử và áp dụng kế hoạch của bạn.', de: 'Ein Treiber ist eine Spalte, die den Wert bewegt und die Sie planen können, etwa ein Volumen, die Personalstärke oder ein Ereignis. Die Prognose lernt seine Wirkung aus der Historie und wendet Ihren Plan an.',
  },
  'To give the plan, add rows after the last sale of each item: the date and the driver values, with the quantity left empty. Where there is no plan, the forecast takes events and amounts as 0 and keeps the last level.': {
    en: 'To give the plan, add rows after the last value of each item: the date and the driver values, with the value itself left empty. Where there is no plan, the forecast takes events and amounts as 0 and keeps the last level.', vi: 'Để đưa kế hoạch vào, hãy thêm các dòng sau giá trị cuối cùng của mỗi mặt hàng: ngày và giá trị nhân tố, để trống giá trị cần dự báo. Khi không có kế hoạch, dự báo tính sự kiện và khoản là 0 và giữ mức gần nhất.', de: 'Für den Plan fügen Sie nach dem letzten Wert jedes Artikels Zeilen hinzu: das Datum und die Treiberwerte, der Wert selbst bleibt leer. Ohne Plan setzt die Prognose Ereignisse und Beträge auf 0 und behält das letzte Niveau bei.',
  },
  'Use Amount for a number where 0 means none, such as promotion spend or a discount. Use Level for a value that is always there, such as a price: as an amount it would drop to 0 after the plan.': {
    en: 'Use Amount for a number where 0 means none, such as hours of maintenance or a one-off payment. Use Level for a value that is always there, such as a headcount: as an amount it would drop to 0 after the plan.', vi: 'Dùng Khoản cho con số mà 0 nghĩa là không có, ví dụ giờ bảo trì hoặc một khoản chi một lần. Dùng Mức cho giá trị luôn có, ví dụ số nhân sự: nếu là khoản, nó sẽ về 0 sau kế hoạch.', de: 'Verwenden Sie Betrag für eine Zahl, bei der 0 keine bedeutet, etwa Wartungsstunden oder eine einmalige Zahlung. Verwenden Sie Niveau für einen Wert, der immer da ist, etwa die Personalstärke: Als Betrag fiele er nach dem Plan auf 0.',
  },
  'Percent suits prices and items of very different size. A direction is used by LightGBM only: it then never lets demand move the other way.': {
    en: 'Percent suits items of very different size. A direction is used by LightGBM only: it then never lets the value move the other way.', vi: 'Phần trăm phù hợp với các mặt hàng có quy mô rất khác nhau. Chiều tác động chỉ được LightGBM sử dụng: khi đó mô hình không bao giờ để giá trị đi theo chiều ngược lại.', de: 'Prozent passt zu Artikeln sehr unterschiedlicher Größe. Eine Richtung nutzt nur LightGBM: Der Wert bewegt sich dann nie in die Gegenrichtung.',
  },
  'Raises demand': { en: 'Raises the value', vi: 'Làm tăng giá trị', de: 'Erhöht den Wert' },
  'Lowers demand': { en: 'Lowers the value', vi: 'Làm giảm giá trị', de: 'Senkt den Wert' },
};
