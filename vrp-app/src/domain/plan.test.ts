import { describe, expect, test } from 'vitest';
import { scenario, solution } from '../testing/example';
import { SERIES } from '../../../app-shared/look/series';
import { routeColor } from './colors';
import { issuesOf } from './issues';
import { buildPlan, customerState, daySpan, depotWork, searchPlan } from './plan';
import type { ScenarioCheck } from './types';

const plan = buildPlan(scenario, solution);

describe('the plan', () => {
  test('numbers the stops of a vehicle through all its trips', () => {
    expect(plan.routes).toHaveLength(1);
    expect(plan.routes[0].trips.flatMap((trip) => trip.stops.map((stop) => [stop.customerId, stop.number]))).toEqual([['C-001', 1], ['C-002', 2]]);
    expect(plan.placed.get('C-002')).toMatchObject({ route: { id: 'R-01', plate: 'B-OP 1' }, trip: { number: 2 }, stop: { number: 2 } });
  });
  test('counts the cost of a route as the server does for all of them', () => {
    const [route] = plan.routes;
    // 50 for the van, 50 km at 0.50, 3 h 15 min at 20.
    expect(route.cost).toBeCloseTo(50 + 25 + 65);
    expect(route.cost).toBeCloseTo(solution.summary.total_cost);
    expect(route).toMatchObject({ distance: 50000, start: 26100, end: 37800, use: 0.25, stops: 2 });
  });
  test('joins the trips of a vehicle to one line, straight where the roads are missing', () => {
    expect(plan.routes[0].line).toEqual([[13.38, 52.6], [13.41, 52.52], [13.38, 52.6], [13.35, 52.55], [13.38, 52.6]]);
  });
  test('knows where every customer ended up', () => {
    expect(scenario.customers.map((customer) => customerState(scenario, plan, customer.id))).toEqual(['planned', 'planned', 'unserved', 'excluded']);
    expect(customerState(scenario, buildPlan(scenario, null), 'C-001')).toBe('pending');
  });
  test('sums up the depots, also one without work', () => {
    expect(depotWork(scenario, plan)).toEqual([{ id: 'NORTH', name: 'North depot', stops: 2, vehicles: 1, trips: 2 }, { id: 'SOUTH', name: 'South depot', stops: 0, vehicles: 0, trips: 0 }]);
  });
  test('shows whole hours of the day', () => { expect(daySpan(plan)).toEqual({ start: 7 * 3600, end: 11 * 3600 }); });
  test('finds routes by plate and by customer, and customers on no route', () => {
    expect(searchPlan(scenario, plan, 'b-op').routes).toHaveLength(1);
    expect([...searchPlan(scenario, plan, 'corner').routes[0].stops]).toEqual(['C-002']);
    expect(searchPlan(scenario, plan, 'café')).toEqual({ routes: [], others: ['C-003'] });
    expect(searchPlan(scenario, plan, 'nowhere')).toEqual({ routes: [], others: [] });
  });
});

describe('the colours of the routes', () => {
  test('stay with the route, and begin again only after all have been used', () => {
    expect(routeColor(0, false)).not.toBe(routeColor(0, true));
    const count = SERIES.light.length;
    expect(SERIES.dark).toHaveLength(count);
    expect(new Set(SERIES.light.map((_, index) => routeColor(index, false))).size).toBe(count);
    expect(routeColor(count, false)).toBe(routeColor(0, false));
  });
});

describe('what the checks found', () => {
  const check = (patch: Partial<ScenarioCheck>): ScenarioCheck => ({ valid: true, schema_version: '1.0', normalized_scenario: scenario, errors: [], warnings: [], counts: {}, ...patch });
  test('leads to the row it is about', () => {
    const [issue] = issuesOf(check({ valid: false, errors: [{ severity: 'error', code: 'x', message: 'Customer C-001 is wrong.', entity_type: 'customer', entity_id: 'C-001' }] }), null);
    expect(issue).toMatchObject({ tone: 'error', kind: 'customers', entity: 'C-001' });
  });
  test('the roads being checked later is only a remark', () => {
    const warnings = [{ severity: 'warning' as const, code: 'matrix_check_deferred', message: 'Road reachability …' }];
    expect(issuesOf(check({ warnings }), null).map((issue) => issue.tone)).toEqual(['note']);
  });
  test('a plan that failed its check says so', () => {
    const failed = { ...solution, verification: { passed: false, errors: [{ message: 'Trip T1 exceeds vehicle capacity.' }], warnings: [] } };
    expect(issuesOf(check({}), failed).some((issue) => issue.tone === 'error')).toBe(true);
  });
});
