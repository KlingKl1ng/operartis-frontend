const assert = require('node:assert/strict');
const {test} = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../forecaster.html'), 'utf8');
const helpers = source.slice(source.indexOf('const driverPlanGaps ='), source.indexOf('const driverScenarioColumns ='));
const {driverPlanGaps, forecastPlanNote} = new Function(helpers + ';return {driverPlanGaps, forecastPlanNote};')();

// The texts of one language, read from the page's catalog: the first block is English.
const catalog = (lang) => {
    const start = source.indexOf(lang === 'en' ? 'plan_gap: "' : lang === 'vi' ? 'plan_gap: "Tệp' : 'plan_gap: "Die');
    const block = source.slice(start, source.indexOf('\n', source.indexOf('plan_gap_none:', start)));
    return Object.fromEntries([...block.matchAll(/(plan_gap\w*): "([^"]*)"/g)].map(m => [`sidebar.${m[1]}`, m[2]]));
};
const tFor = (lang) => { const texts = catalog(lang); return key => texts[key] ?? key; };
const t = tFor('en');

test('no note while the horizon stays within the plan of every item', () => {
    assert.equal(forecastPlanNote({most: 6, fewest: 6}, 6, t), '');
    assert.equal(forecastPlanNote({most: 6, fewest: 6}, '4', t), '');
    assert.equal(forecastPlanNote(null, 7, t), '');
    assert.equal(forecastPlanNote({most: 6, fewest: 6}, '', t), '');
});

test('a horizon past the plan names the periods without a plan', () => {
    assert.equal(forecastPlanNote({most: 6, fewest: 6}, 7, t),
        'The file plans the drivers for 6 periods. For period 7 events and amounts are taken as 0, and levels such as a price keep their last value. You can change this in the Drivers tab after the run.');
    assert.match(forecastPlanNote({most: 6, fewest: 6}, '9', t), /For periods 7–9 events and amounts are taken as 0/);
    assert.match(forecastPlanNote({most: 6, fewest: 6}, 7, tFor('vi')), /cho 6 kỳ\. Với kỳ 7,/);
    assert.match(forecastPlanNote({most: 6, fewest: 6}, 8, tFor('de')), /Für die Perioden 7–8 gelten Ereignisse und Beträge als 0/);
});

test('items with shorter plans and files without a plan get their own note', () => {
    assert.match(forecastPlanNote({most: 6, fewest: 3}, 5, t), /^Some items plan only 3 periods\./);
    assert.match(forecastPlanNote({most: 6, fewest: 3}, 7, t), /For period 7/);
    assert.match(forecastPlanNote({most: 0, fewest: 0}, 6, t), /^The file has no plan for the drivers\./);
});

test('the Drivers tab marks the periods after the plan of a planned driver', () => {
    const drivers = {columns: [
        {name: 'Promotion', planned: true, future_planned: [true, true, false]},
        {name: 'Price', planned: true, future_planned: [true, true, false]},
        {name: 'Weather', planned: false, future_planned: [false, false, false]},
    ]};
    assert.deepEqual([...driverPlanGaps(drivers, 3)], [2]);
    // A driver without any plan does not mark every period, and an older result without the field marks none.
    assert.deepEqual([...driverPlanGaps({columns: [drivers.columns[2]]}, 3)], []);
    assert.deepEqual([...driverPlanGaps({columns: [{name: 'Promotion', planned: true}]}, 3)], []);
});

test('the page shows the note under the horizon and passes the plan counts on confirm', () => {
    assert.ok(source.includes("forecastPlanNote(confirmedInputSource?.analysis?.plannedPeriods, forecastSteps, t)"));
    assert.ok(source.includes('plannedPeriods:reviewCurrent && review?.drivers && source.drivers?.columns?.length ? {most:review.drivers.planned_periods,fewest:review.drivers.planned_periods_fewest ?? review.drivers.planned_periods} : null'));
    assert.ok(source.includes("{gaps.has(index) && <span className=\"fc-driver-noplan\">{t('drivers.no_plan')}</span>}"));
    for (const key of ['plan_file_part', 'no_plan', 'no_plan_note', 'plan_gap', 'plan_gap_period', 'plan_gap_periods', 'plan_gap_some', 'plan_gap_none'])
        assert.equal([...source.matchAll(new RegExp(`\\n +${key}: "`, 'g'))].length, 3, key);
});
