import { describe, expect, test } from 'vitest';
import { translator, type TextKey } from '../i18n';
import { de } from '../i18n/de';
import { en } from '../i18n/en';
import { vi } from '../i18n/vi';
import {
  driverEffectText, driverPlanGaps, FINE_EFFECT_DIGITS, driverRangeText, driverScenarioColumns, driverScenarioCsv, driverScenarioForecast, driverScenarioValue, forecastPlanNote,
  type ScenarioColumn,
} from './drivers';
import type { DriverColumn, DriverReport } from './types';

const LANGUAGES = ['en', 'vi', 'de'] as const;

describe('plan of the drivers', () => {
  const tFor = translator, t = tFor('en');

  test('no note while the horizon stays within the plan of every item', () => {
    expect(forecastPlanNote({ most: 6, fewest: 6 }, 6, t)).toBe('');
    expect(forecastPlanNote({ most: 6, fewest: 6 }, '4', t)).toBe('');
    expect(forecastPlanNote(null, 7, t)).toBe('');
    expect(forecastPlanNote({ most: 6, fewest: 6 }, '', t)).toBe('');
  });

  test('a horizon past the plan names the periods without a plan', () => {
    expect(forecastPlanNote({ most: 6, fewest: 6 }, 7, t)).toBe('The file plans the drivers for 6 periods. For period 7 events and amounts are taken as 0, and levels such as a price keep their last value. You can change this in the Drivers tab after the run.');
    expect(forecastPlanNote({ most: 6, fewest: 6 }, '9', t)).toMatch(/For periods 7–9 events and amounts are taken as 0/);
    expect(forecastPlanNote({ most: 6, fewest: 6 }, 7, tFor('vi'))).toMatch(/cho 6 kỳ\. Với kỳ 7,/);
    expect(forecastPlanNote({ most: 6, fewest: 6 }, 8, tFor('de'))).toMatch(/Für die Perioden 7–8 gelten Ereignisse und Beträge als 0/);
  });

  test('items with shorter plans and files without a plan get their own note', () => {
    expect(forecastPlanNote({ most: 6, fewest: 3 }, 5, t)).toMatch(/^Some items plan only 3 periods\./);
    expect(forecastPlanNote({ most: 6, fewest: 3 }, 7, t)).toMatch(/For period 7/);
    expect(forecastPlanNote({ most: 0, fewest: 0 }, 6, t)).toMatch(/^The file has no plan for the drivers\./);
  });

  test('the Drivers tab marks the periods after the plan of a planned driver', () => {
    const drivers: { columns: Array<Pick<DriverColumn, 'name' | 'planned' | 'future_planned'>> } = {
      columns: [
        { name: 'Promotion', planned: true, future_planned: [true, true, false] },
        { name: 'Price', planned: true, future_planned: [true, true, false] },
        { name: 'Weather', planned: false, future_planned: [false, false, false] },
      ]
    };
    expect([...driverPlanGaps(drivers, 3)]).toStrictEqual([2]);
    // A driver without any plan does not mark every period, and an older result without the field marks none.
    expect([...driverPlanGaps({ columns: [drivers.columns[2]] }, 3)]).toStrictEqual([]);
    expect([...driverPlanGaps({ columns: [{ planned: true }] }, 3)]).toStrictEqual([]);
  });

  test('the texts of the notes exist in every language', () => {
    for (const lang of LANGUAGES) {
      for (const key of ['drivers.plan_file_part', 'drivers.no_plan', 'drivers.no_plan_note', 'sidebar.plan_gap', 'sidebar.plan_gap_period', 'sidebar.plan_gap_periods', 'sidebar.plan_gap_some', 'sidebar.plan_gap_none'] as TextKey[])
        expect(tFor(lang)(key), key).not.toBe(key);
    }
  });
});

describe('what-if', () => {
  const columnsOf = driverScenarioColumns, valueOf = driverScenarioValue, forecast = driverScenarioForecast, csv = driverScenarioCsv;
  const effect = driverEffectText, range = driverRangeText, t = translator('en');
  // A result as the backend gives it: a promotion worth 262 units, a price that takes 10.9 units per unit.
  const units: DriverReport = {
    used: true, model: 'regression_drivers', method: 'joint', scale: 'units', columns: [
      { name: 'Promotion', type: 'event', planned: true, status: 'estimated', future: [0, 1, 0], effect: 262.12, effect_low: 213.99, effect_high: 310.25, effect_unit: 'units', distinct_from_zero: true, coefficient: 262.12, reference: 0, logged: false },
      { name: 'Price', type: 'level', planned: true, status: 'estimated', future: [21, 21, 22], effect: -10.9, effect_low: -22.96, effect_high: 1.15, effect_unit: 'units', distinct_from_zero: false, coefficient: -10.9, reference: 20, logged: false },
      { name: 'Stores', type: 'level', planned: false, status: 'constant', future: [5, 5, 5] }]
  };
  const percent: DriverReport = {
    used: true, model: 'regression_drivers', method: 'joint', scale: 'percent', columns: [
      { name: 'Promotion', type: 'event', planned: true, status: 'estimated', future: [0, 1, 0], effect: 29.87, effect_low: 24.71, effect_high: 35.25, effect_unit: 'percent', distinct_from_zero: true, coefficient: 0.261389, reference: 0, logged: false },
      { name: 'Price', type: 'level', planned: true, status: 'estimated', future: [22, 22, 21], effect: -0.1597, effect_low: -0.466, effect_high: 0.1467, effect_unit: 'elasticity', distinct_from_zero: false, coefficient: -0.159653, reference: 3.091, logged: true }]
  };
  const plan = [{ date: '2024-07-01', future_forecast: 1060 }, { date: '2024-08-01', future_forecast: 1328 }, { date: '2024-09-01', future_forecast: 975 }];

  test('without a change the what-if is the plan', () => {
    expect(forecast(units, plan, {}, 'nonnegative').map((row) => [row.scenario, row.change])).toStrictEqual([[1060, 0], [1328, 0], [975, 0]]);
    expect(columnsOf(units).map((column) => column.name)).toStrictEqual(['Promotion', 'Price']);     // a driver without an effect cannot be changed
    expect(columnsOf({ ...units, used: false })).toStrictEqual([]);                                    // nor a forecast that does not use the drivers
    expect(columnsOf(null)).toStrictEqual([]);
  });

  test('on the units scale a forecast moves by the effect times the change of the plan', () => {
    const rows = forecast(units, plan, { Promotion: { 0: 1, 1: 0 }, Price: { 2: '24' } }, 'nonnegative');
    expect(rows.map((row) => row.scenario)).toStrictEqual([1060 + 262, 1328 - 262, Math.round(975 - 10.9 * 2)]);
    expect(rows.map((row) => row.change)).toStrictEqual([262, -262, -22]);
    // A forecast with decimals keeps them.
    const fine = forecast(units, plan.map((point) => ({ ...point, future_forecast: point.future_forecast + 0.5 })), { Price: { 0: '22' } }, 'nonnegative');
    expect(Math.abs(fine[0].scenario - (1060.5 - 10.9)) < 1e-9).toBeTruthy();
  });

  test('on the percent scale it moves by a factor, with the price in logarithms', () => {
    const rows = forecast(percent, plan, { Promotion: { 0: 1 }, Price: { 1: '24.2' } }, 'nonnegative');
    expect(rows[0].scenario).toBe(Math.round(1060 * Math.exp(0.261389)));
    expect(rows[1].scenario).toBe(Math.round(1328 * Math.pow(24.2 / 22, -0.159653)));        // +10 % price, elasticity -0.16
    expect(rows[2].scenario).toBe(975);
  });

  test('a bias correction stays as it is: the factor acts on the forecast before it', () => {
    // Before correction 1000 (900 without drivers, 100 from the price), corrected by +60 to 1060.
    const corrected = { ...percent, baseline: [900, 1200, 950], contributions: [{ date: '2024-07-01', Promotion: 0, Price: 100 }, { date: '2024-08-01', Promotion: 128, Price: 0 }, { date: '2024-09-01', Promotion: 0, Price: 25 }] };
    const rows = forecast(corrected, plan, { Promotion: { 0: 1 } }, 'nonnegative');
    expect(rows[0].scenario).toBe(Math.round(1060 + 1000 * (Math.exp(0.261389) - 1)));
    expect(rows.slice(1).map((row) => row.scenario)).toStrictEqual([1328, 975]);
  });

  test('an entry that is no value leaves the plan as it is', () => {
    for (const edits of [{ Price: { 0: '' } }, { Price: { 0: 'abc' } }, { Promotion: { 0: 2 } }, { Price: { 0: '21' } }, { Stores: { 0: '9' } }])
      expect(forecast(units, plan, edits, 'nonnegative')[0].scenario, JSON.stringify(edits)).toBe(1060);
    expect(forecast(percent, plan, { Price: { 0: '0' } }, 'nonnegative')[0].scenario).toBe(1060);  // no logarithm of zero
    expect(valueOf(percent.columns[1] as ScenarioColumn, 0, { Price: { 0: '-3' } })).toStrictEqual({ planned: 22, value: 22, edited: false, valid: false });
    expect(valueOf(units.columns[1] as ScenarioColumn, 0, { Price: { 0: '23.5' } })).toStrictEqual({ planned: 21, value: 23.5, edited: true, valid: true });
  });

  test('a forecast of quantities does not go below zero, a signed one may', () => {
    const edits = { Price: { 0: '200' } };
    expect(forecast(units, plan, edits, 'nonnegative')[0].scenario).toBe(0);
    expect(forecast(units, plan, edits, 'signed')[0].scenario).toBe(Math.round(1060 - 10.9 * 179));
  });

  test('an effect is told in the words of its scale', () => {
    expect(effect(units.columns[0], t)).toBe('+262.1 units in a period with the event');
    expect(effect(units.columns[1], t)).toBe('-10.9 units for each +1');
    expect(effect(percent.columns[0], t)).toBe('+29.9 % in a period with the event');
    expect(effect(percent.columns[1], t)).toBe('-0.16 % for each +1 %');
    expect(effect(units.columns[2], t)).toBe('Never changed in the history, so no effect can be estimated');
    expect(range(units.columns[0], t)).toBe('+214 – +310.3');
    expect(range(percent.columns[1], t)).toBe('-0.47 – +0.15');
    expect(range(units.columns[2], t)).toBe('—');
    expect(range({ ...percent.columns[1], effect_high: 0.003 }, t)).toBe('-0.47 – 0');                // what rounds to nothing has no sign
    expect(range({ ...percent.columns[1], effect_high: -0.003 }, t)).toBe('-0.47 – 0');
    // A small effect per unit, such as spend in dollars, keeps two significant digits.
    const spend: DriverColumn = { name: 'Spend', type: 'amount', status: 'estimated', effect: 0.257296, effect_low: 0.228595, effect_high: 0.285997, effect_unit: 'units' };
    expect(effect(spend, t)).toBe('+0.26 units for each +1');
    expect(range(spend, t)).toBe('+0.23 – +0.29');
    expect(effect({ ...spend, effect: 0.0123 }, t)).toBe('+0.012 units for each +1');
    expect(effect({ ...spend, effect: 0.00001234 }, t)).toBe('0 units for each +1');
    // A yield moves by millionths for each planned unit.
    const tiny: DriverColumn = { ...spend, effect: -0.0000031, effect_low: -0.0000052, effect_high: -0.000001 };
    expect(effect(tiny, translator('en', 'production'), FINE_EFFECT_DIGITS)).toBe('-0.0000031 for each +1');
    expect(driverRangeText(tiny, t, FINE_EFFECT_DIGITS)).toBe('-0.0000052 – -0.000001');
    expect(driverRangeText({ ...tiny, effect: 0, effect_low: -0.00001, effect_high: 0.000012 }, t, FINE_EFFECT_DIGITS)).toBe('-0.00001 – +0.000012');
    expect(driverRangeText({ ...tiny, effect: 0, effect_low: -0.00001, effect_high: 0.000012 }, t)).toBe('0 – 0');
    expect(effect(units.columns[0], translator('de'))).toBe('+262,1 Einheiten in einer Periode mit dem Ereignis');
    expect(effect(units.columns[1], translator('vi'))).toBe('-10,9 đơn vị cho mỗi +1');
  });

  test('the download holds the changed plan and both forecasts, and no header a spreadsheet would run', () => {
    const edits = { Promotion: { 0: 1 } };
    const text = csv([{ ...units.columns[0], name: '=Promo' }, units.columns[1]] as ScenarioColumn[], forecast(units, plan, edits, 'nonnegative'), { '=Promo': { 0: 1 } },
      { period: 'Period', plan: 'Forecast (plan)', scenario: 'Forecast (what-if)', change: 'Change' });
    expect(text.split('\r\n')).toStrictEqual([
      '"Period","\'=Promo","Price","Forecast (plan)","Forecast (what-if)","Change"',
      '"2024-07-01","1","21","1060","1322","262"', '"2024-08-01","1","21","1328","1328","0"', '"2024-09-01","0","22","975","975","0"']);
  });

  test('the results refuse a negative what-if value for an amount', () => {
    const column: Pick<ScenarioColumn, 'name' | 'type' | 'future'> = { name: 'Spend', type: 'amount', future: [1000, 0] };
    expect(valueOf(column, 0, { Spend: { 0: '-10' } })).toStrictEqual({ planned: 1000, value: 1000, edited: false, valid: false });
    expect(valueOf(column, 1, { Spend: { 1: '500' } })).toStrictEqual({ planned: 0, value: 500, edited: true, valid: true });
  });
});

describe('texts of the Drivers view', () => {
  test('every text of the Drivers view exists in English, Vietnamese and German', () => {
    expect(Object.keys(vi.drivers)).toStrictEqual(Object.keys(en.drivers));
    expect(Object.keys(de.drivers)).toStrictEqual(Object.keys(en.drivers));
    for (const [key, value] of Object.entries(en.drivers)) for (const other of [vi.drivers, de.drivers]) {
      const text = other[key as keyof typeof other];
      expect(text.trim(), key).toBeTruthy();
      expect((text.match(/\{\w+\}/g) || []).sort(), key).toStrictEqual((value.match(/\{\w+\}/g) || []).sort());
    }
    for (const key of ['effect_units_event', 'effect_units_level', 'effect_percent_event', 'effect_percent_level', 'effect_elasticity', 'type_event', 'type_level', 'type_amount',
      'status_constant', 'status_too_few_changes', 'status_follows_season', 'status_follows_other_driver', 'used_joint', 'used_cleansed', 'used_learned', 'not_used',
      'plan_file', 'plan_none_event', 'plan_none_level', 'plan_none_amount', 'evidence_clear', 'evidence_unclear']) expect(key in en.drivers, key).toBeTruthy();
    for (const value of Object.values(vi.drivers)) expect(!/ràng buộc/i.test(value)).toBeTruthy();
  });

  test('the results name the amount type and its plan rule', () => {
    for (const lang of LANGUAGES) {
      expect(translator(lang)('drivers.type_amount')).not.toBe('drivers.type_amount');
      expect(translator(lang)('drivers.plan_none_amount')).not.toBe('drivers.plan_none_amount');
      expect(translator(lang)('sidebar.plan_gap')).toMatch(/amounts|khoản|Beträge/);
    }
  });
});

describe('the what-if of a line with decimals', () => {
  const drivers = { scale: 'units', used: true, columns: [{ name: 'Volume', type: 'level', status: 'estimated', coefficient: 0.0011, future: [100, 100] }] } as unknown as DriverReport;
  const at = (...values: number[]) => values.map((future_forecast, index) => ({ date: `2025-0${index + 1}-01`, future_forecast }));
  const rows = (values: number[], volume: string, more?: Parameters<typeof driverScenarioForecast>[4]) => driverScenarioForecast(drivers, at(...values), { Volume: { 0: volume } }, 'nonnegative', more).map((row) => row.scenario);

  test('keeps the decimals of the forecast, also when a forecast happens to be whole', () => {
    expect(rows([0.95, 0.96], '110', { decimals: 3 })).toEqual([0.961, 0.96]);
    expect(rows([1, 2], '110', { decimals: 3 })).toEqual([1.011, 2]);
    expect(rows([1, 2], '110')).toEqual([1, 2]);
  });

  test('stays at the highest value a rate can reach', () => {
    expect(rows([0.95, 0.96], '300', { decimals: 3, upperLimit: 1 })).toEqual([1, 0.96]);
  });
});
