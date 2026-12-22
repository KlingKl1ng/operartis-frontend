// The board: tomorrow's plan. A button breaks something (red), then the planner plans again and marks what changed (gold).
import { byId, closest } from '../site/dom';
import { language, onLanguage } from '../site/language';
import { BEN, DAY_ENDS, LATE_STOPS, SERVICE, URGENT, VAN_2, clock, planDay, type Change, type Changes, type DayPlan, type Job } from './planner';
import { homeText } from './text';

/** The hours shown, from the left edge to the right edge. */
const FROM = 6;
const UNTIL = 22.6;
const HOURS = [8, 10, 12, 14, 16, 18];
const HEAD_HEIGHT = 36;
const ROW_HEIGHT = 38;
/** How long the broken plan stays before it is planned again. */
const PAUSE = 1500;

/** Two headings between the ten lines. Work that has no van or theatre yet waits on its heading. */
type Row = number | 'movement' | 'schedules';
const ROWS: Row[] = ['movement', 0, 1, 2, 'schedules', 3, 4, 5, 6, 7, 8, 9];
interface Shown extends Omit<Job, 'row'> { row: Row }
type Mark = '' | 'bad' | 'new';

const across = (hour: number) => ((hour - FROM) / (UNTIL - FROM)) * 100;
const topOf = (row: Row) => HEAD_HEIGHT + ROWS.indexOf(row) * ROW_HEIGHT + 5.5;
const STYLE: Record<Job['kind'], string> = { load: 'soft', stop: 'num', operation: '', shift: 'shift' };

const text = () => homeText[language()].board;
function nameOf(job: Pick<Job, 'id' | 'kind' | 'label'>) {
  const words = text();
  if (job.kind === 'load') return words.load;
  if (job.kind === 'stop') return job.label;
  if (job.kind === 'shift') return { early: words.earlyShift, late: words.lateShift, day: words.dayShift }[job.id] ?? '';
  return job.id === URGENT.id ? words.urgentCase : `${words.operation} ${job.label}`;
}
function hintOf(job: Shown) {
  const words = text();
  // Patients are told a day and a theatre here, not a time.
  if (job.kind === 'operation') return job.start >= DAY_ENDS ? `${nameOf(job)}, ${words.nextDay}` : nameOf(job);
  return `${job.kind === 'stop' ? `${words.stop} ` : ''}${nameOf(job)}, ${clock(job.start)} ${words.to} ${clock(job.start + job.hours)}`;
}

/** What stops working at the press of a button, before anything is planned again. */
function breakPlan(change: Change, jobs: Job[]): { jobs: Shown[]; broken: (job: Shown) => boolean } {
  switch (change) {
    case 'van': return { jobs, broken: (job) => job.row === VAN_2 };
    case 'ill': return { jobs, broken: (job) => job.kind === 'shift' && job.row === BEN };
    case 'urgent': return {
      jobs: [...jobs, { id: URGENT.id, row: 'schedules', start: 8, hours: URGENT.hours, kind: 'operation', label: '' }],
      broken: (job) => job.id === URGENT.id,
    };
    case 'more': return {
      jobs: [...jobs, ...LATE_STOPS.map((stop, index): Shown => ({ id: stop.id, row: 'movement', start: 8 + index * 0.7, hours: SERVICE, kind: 'stop', label: String(stop.number) }))],
      broken: (job) => job.row === 'movement',
    };
  }
}

/** @param calm no movement: the new plan appears at once */
export function startBoard(calm: boolean) {
  const buttons = byId('keys');
  const names = byId('names');
  const lanes = byId('lanes');
  const message = byId('msg');

  names.innerHTML = `<li style="height:${HEAD_HEIGHT}px"></li>${ROWS.map((row) => `<li class="${typeof row === 'string' ? 'g' : ''}" data-row="${row}" style="height:${ROW_HEIGHT}px"></li>`).join('')}`;
  lanes.innerHTML = [
    `<div class="next" style="left:${across(DAY_ENDS)}%"></div>`,
    ...HOURS.map((hour) => `<div class="tick" style="left:${across(hour)}%"></div>`),
    `<div class="hrs" style="height:${HEAD_HEIGHT}px">`,
    ...HOURS.map((hour) => `<span style="left:${across(hour)}%">${hour}:00</span>`),
    `<span id="nextday" style="left:${(across(DAY_ENDS) + 100) / 2}%"></span></div>`,
    ...ROWS.map(() => `<div class="lane" style="height:${ROW_HEIGHT}px"></div>`),
  ].join('');
  const rowName = (row: Row) => names.querySelector<HTMLElement>(`[data-row="${row}"]`)!;

  const usual = new Map(planDay({}).jobs.map((job) => [job.id, job]));
  const differs = (job: Job) => {
    const before = usual.get(job.id);
    return !before || before.row !== job.row || Math.abs(before.start - job.start) > 0.02;
  };

  let changes: Changes = {};
  let plan: DayPlan = planDay(changes);
  let latest: Change | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const blocks = new Map<string, HTMLElement>();

  const place = (jobs: Shown[], mark: (job: Shown) => Mark) => {
    for (const job of jobs) {
      const left = `${across(job.start)}%`;
      const top = `${topOf(job.row)}px`;
      let block = blocks.get(job.id);
      if (!block) {
        block = document.createElement('div');
        blocks.set(job.id, block);
        lanes.append(block);
      }
      block.className = `job ${STYLE[job.kind]} ${mark(job)}`;
      block.textContent = nameOf(job);
      block.title = hintOf(job);
      block.style.left = left;
      block.style.top = top;
      block.style.width = `calc(${(job.hours / (UNTIL - FROM)) * 100}% - 3px)`;
    }
    const wanted = new Set(jobs.map((job) => job.id));
    for (const [id, block] of blocks) {
      if (wanted.has(id)) continue;
      block.remove();
      blocks.delete(id);
    }
  };
  const say = (mark: Mark, [news, details]: [string, string]) => { message.innerHTML = `<i class="${mark}"></i><b>${news}</b> ${details}`; };
  const showChanges = () => {
    rowName(VAN_2).classList.toggle('out', Boolean(changes.van));
    rowName(BEN).classList.toggle('out', Boolean(changes.ill));
    buttons.querySelectorAll('button').forEach((button) => {
      const key = button.dataset.k as Change | 'reset';
      button.disabled = key === 'reset' ? !Object.keys(changes).length : Boolean(changes[key]);
    });
  };

  const showPlan = () => {
    const words = text();
    plan = planDay(changes);
    place(plan.jobs, (job) => (differs(job as Job) ? 'new' : ''));
    const back = clock(plan.back);
    if (!latest) return say('', words.ready(plan.stops, back));
    const details = {
      van: () => words.solved.van(plan.stops, back),
      more: () => words.solved.more(plan.stops, back),
      ill: () => words.solved.ill(),
      urgent: () => words.solved.urgent(plan.urgentTheatre! + 1, plan.moved && `${words.operation} ${plan.moved.letter}`),
    }[latest]();
    say('new', [words.again, details]);
  };

  buttons.addEventListener('click', (event) => {
    const key = closest(event, 'button')?.dataset.k as Change | 'reset' | undefined;
    if (!key) return;
    clearTimeout(timer);
    if (key === 'reset') {
      changes = {};
      latest = undefined;
      showChanges();
      showPlan();
      return;
    }
    changes[key] = true;
    latest = key;
    showChanges();
    const { jobs, broken } = breakPlan(key, plan.jobs);
    const stopsOfVan2 = plan.jobs.filter((job) => job.row === VAN_2 && job.kind === 'stop').length;
    say('bad', text().broken[key](stopsOfVan2));
    place(jobs, (job) => (broken(job) ? 'bad' : blocks.get(job.id)?.classList.contains('new') ? 'new' : ''));
    if (calm) showPlan(); else timer = setTimeout(showPlan, PAUSE);
  });

  onLanguage(() => {
    clearTimeout(timer); // a plan still on its way is shown at once, in the new language
    ROWS.forEach((row, index) => { rowName(row).textContent = text().rows[index]; });
    byId('nextday').textContent = text().nextDay;
    showChanges();
    showPlan();
  });
}
