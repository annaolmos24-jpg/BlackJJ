// Lab screen entry (lab.html). Owner: Juno.
// Talks only to startSimulation() from src/sim/client.ts and the strategy
// registry from src/strategy/index.ts (see src/sim/types.ts).

import './styles.css';
import type { SimConfig, SimProgress, SimResult, SimRun, StrategyStats } from '../sim/types';
import type { Strategy } from '../strategy/types';
import { startSimulation } from '../sim/client';
import { STRATEGIES } from '../strategy/index';
import { DEFAULT_RULES, describeRules } from './rules';
import { type BankrollSeries, bankrollChart, edgeChart } from './chart';
import { fmtInt, fmtPct, fmtUnits, h, isRecord, loadJson, mountShell, saveJson } from './shared';

// ---------------------------------------------------------------- config + persistence

const CONFIG_KEY = 'bjlab:v1:lab';
const RESULT_KEY = 'bjlab:v1:lab-result';
const ROUND_OPTIONS = [10_000, 100_000, 1_000_000] as const;
const UINT32_MAX = 0xffff_ffff;

interface LabConfig {
  strategyIds: string[];
  rounds: number;
  /** As typed. Blank = pick a random seed per run. */
  seed: string;
}

const strategies: readonly Strategy[] = STRATEGIES;
const allIds = strategies.map((s) => s.id);

function validateConfig(raw: unknown): LabConfig | null {
  if (!isRecord(raw)) return null;
  const { strategyIds, rounds, seed } = raw;
  if (!Array.isArray(strategyIds) || !strategyIds.every((id) => typeof id === 'string')) return null;
  if (typeof rounds !== 'number' || !(ROUND_OPTIONS as readonly number[]).includes(rounds)) return null;
  if (typeof seed !== 'string') return null;
  // Drop ids that no longer exist in the registry.
  return { strategyIds: (strategyIds as string[]).filter((id) => allIds.includes(id)), rounds, seed };
}

function validateResult(raw: unknown): SimResult | null {
  if (!isRecord(raw) || !isRecord(raw.config) || !Array.isArray(raw.strategies)) return null;
  if (raw.status !== 'complete' && raw.status !== 'cancelled') return null;
  const ok = raw.strategies.every((s) => isRecord(s) && typeof s.strategyId === 'string' && typeof s.edgePerInitial === 'number');
  return ok ? (raw as unknown as SimResult) : null;
}

const config: LabConfig = loadJson(CONFIG_KEY, { strategyIds: [...allIds], rounds: 100_000, seed: '' }, validateConfig);
const saveConfig = () => saveJson(CONFIG_KEY, config);

function parseSeed(text: string): number | null | 'invalid' {
  const t = text.trim();
  if (t === '') return null;
  if (!/^\d+$/.test(t)) return 'invalid';
  const n = Number(t);
  return n <= UINT32_MAX ? n : 'invalid';
}

function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]!;
}

function strategyName(id: string): string {
  return strategies.find((s) => s.id === id)?.name ?? id;
}

// ---------------------------------------------------------------- DOM

const { main, live } = mountShell('lab', 'Strategy lab');
main.classList.add('page-lab');

main.append(h('p', { class: 'lede' },
  'Simulate many rounds of each strategy on the same shuffled shoes and compare how they do. ',
  'Runs happen in the background; the page stays usable.'));

// Strategies
const strategyBoxes = new Map<string, HTMLInputElement>();
const strategyFieldset = h('fieldset', {}, h('legend', {}, 'Strategies to compare'));
for (const s of strategies) {
  const id = `strat-${s.id}`;
  const box = h('input', { type: 'checkbox', id, name: 'strategy', value: s.id, checked: config.strategyIds.includes(s.id), 'aria-describedby': `${id}-desc` });
  strategyBoxes.set(s.id, box);
  strategyFieldset.append(h('div', { class: 'check' }, box,
    h('label', { for: id }, s.name),
    h('span', { id: `${id}-desc`, class: 'help' }, s.description)));
}

// Rounds
const roundRadios: HTMLInputElement[] = [];
const roundsFieldset = h('fieldset', { class: 'inline' }, h('legend', {}, 'Rounds per strategy'));
for (const n of ROUND_OPTIONS) {
  const id = `rounds-${n}`;
  const radio = h('input', { type: 'radio', id, name: 'rounds', value: n, checked: config.rounds === n });
  roundRadios.push(radio);
  roundsFieldset.append(h('span', { class: 'check' }, radio, h('label', { for: id }, n >= 1e6 ? `${n / 1e6}M` : `${n / 1e3}k`)));
}

// Seed
const seedInput = h('input', { type: 'text', id: 'seed', inputmode: 'numeric', autocomplete: 'off', placeholder: 'random', value: config.seed, 'aria-describedby': 'seed-help' });
const seedRandomBtn = h('button', { type: 'button', class: 'btn btn--ghost btn--small' }, 'Pick a seed');
const seedClearBtn = h('button', { type: 'button', class: 'btn btn--ghost btn--small' }, 'Use random');
const seedRow = h('div', { class: 'field' },
  h('label', { for: 'seed' }, 'Seed'),
  h('div', { class: 'field__row' }, seedInput, seedRandomBtn, seedClearBtn),
  h('span', { id: 'seed-help', class: 'help' }, 'Whole number 0–4294967295. Leave blank for a random seed; the seed used is shown with the results. Same seed + same settings = same results.'));

const rulesRow = h('div', { class: 'field' },
  h('span', { class: 'field__label' }, 'Penetration'),
  h('span', {}, `${Math.round(DEFAULT_RULES.penetration * 100)}% (fixed for this draft)`),
  h('span', { class: 'help' }, `House rules: ${describeRules(DEFAULT_RULES)}.`));

const formError = h('p', { class: 'form-error', role: 'alert', hidden: true });
const runBtn = h('button', { type: 'submit', class: 'btn btn--primary' }, 'Run simulation');
const cancelBtn = h('button', { type: 'button', class: 'btn', hidden: true }, 'Cancel');
const form = h('form', { class: 'lab-form', novalidate: true },
  strategyFieldset, roundsFieldset, seedRow, rulesRow, formError, h('div', { class: 'actions' }, runBtn, cancelBtn));

// Progress
const progressList = h('ul', { class: 'progress-list' });
const progressSummary = h('p', { class: 'help' });
const progressSection = h('section', { class: 'panel', 'aria-labelledby': 'progress-h', hidden: true },
  h('h2', { id: 'progress-h' }, 'Progress'), progressList, progressSummary);

// Results
const resultsSection = h('section', { class: 'panel', 'aria-labelledby': 'results-h', hidden: true });

main.append(form, progressSection, resultsSection);

// ---------------------------------------------------------------- form events

function readForm(): void {
  config.strategyIds = allIds.filter((id) => strategyBoxes.get(id)?.checked);
  const checkedRadio = roundRadios.find((r) => r.checked);
  config.rounds = checkedRadio ? Number(checkedRadio.value) : 100_000;
  config.seed = seedInput.value.trim();
  saveConfig();
}

form.addEventListener('change', readForm);
seedInput.addEventListener('input', () => { seedInput.removeAttribute('aria-invalid'); readForm(); });
seedRandomBtn.addEventListener('click', () => { seedInput.value = String(randomSeed()); readForm(); seedInput.focus(); });
seedClearBtn.addEventListener('click', () => { seedInput.value = ''; readForm(); seedInput.focus(); });
form.addEventListener('submit', (e) => { e.preventDefault(); startRun(); });
cancelBtn.addEventListener('click', () => {
  if (!current) return;
  current.cancel();
  cancelBtn.disabled = true;
  cancelBtn.textContent = 'Cancelling…';
  live.say('Cancelling');
});

// ---------------------------------------------------------------- running

let current: SimRun | null = null;
const bars = new Map<string, { bar: HTMLProgressElement; text: HTMLElement }>();

function showFormError(text: string, focus: HTMLElement): void {
  formError.textContent = text;
  formError.hidden = false;
  focus.focus();
}

function startRun(): void {
  if (current) return;
  readForm();
  formError.hidden = true;
  if (config.strategyIds.length === 0) {
    showFormError('Choose at least one strategy.', strategyBoxes.values().next().value ?? runBtn);
    return;
  }
  const parsed = parseSeed(config.seed);
  if (parsed === 'invalid') {
    seedInput.setAttribute('aria-invalid', 'true');
    showFormError('Seed must be a whole number from 0 to 4294967295, or blank for random.', seedInput);
    return;
  }
  const simConfig: SimConfig = {
    strategyIds: [...config.strategyIds],
    rounds: config.rounds,
    seed: parsed ?? randomSeed(),
    rules: DEFAULT_RULES,
  };
  const seedWasRandom = parsed === null;

  // Progress UI
  bars.clear();
  progressList.replaceChildren();
  for (const id of simConfig.strategyIds) {
    const labelId = `prog-${id}`;
    const bar = h('progress', { max: simConfig.rounds, value: 0, 'aria-labelledby': labelId });
    const text = h('span', { class: 'help' }, 'Waiting');
    progressList.append(h('li', {}, h('span', { id: labelId, class: 'progress__label' }, strategyName(id)), bar, text));
    bars.set(id, { bar, text });
  }
  progressSummary.textContent = `Seed ${simConfig.seed}${seedWasRandom ? ' (random)' : ''}. Starting…`;
  progressSection.hidden = false;
  setRunning(true);
  live.say(`Simulation started: ${simConfig.strategyIds.length} strategies, ${fmtInt(simConfig.rounds)} rounds each`);

  let lastAnnounce = 0;
  const onProgress = (p: SimProgress) => {
    simConfig.strategyIds.forEach((id, i) => {
      const b = bars.get(id);
      if (!b) return;
      const done = i < p.strategyIndex ? p.roundsTotal : i === p.strategyIndex ? p.roundsDone : 0;
      b.bar.value = done;
      b.text.textContent = i < p.strategyIndex ? 'Done' : i === p.strategyIndex ? `${fmtInt(done)} / ${fmtInt(p.roundsTotal)}` : 'Waiting';
    });
    progressSummary.textContent = `Seed ${simConfig.seed}${seedWasRandom ? ' (random)' : ''}. ${Math.round(p.overall * 100)}% overall, ${(p.elapsedMs / 1000).toFixed(1)} s elapsed.`;
    // Screen readers: at most one progress announcement every 10 s.
    if (p.elapsedMs - lastAnnounce >= 10_000) {
      lastAnnounce = p.elapsedMs;
      live.say(`${Math.round(p.overall * 100)} percent done`);
    }
  };

  let run: SimRun;
  try {
    run = startSimulation(simConfig, onProgress);
  } catch (err) {
    setRunning(false);
    showFormError(`Could not start the simulation: ${err instanceof Error ? err.message : String(err)}`, runBtn);
    return;
  }
  current = run;
  run.result.then(
    (result) => {
      for (const [id, b] of bars) {
        const done = result.strategies.find((s) => s.strategyId === id);
        if (done) b.bar.value = done.rounds;
        b.text.textContent = done ? (done.rounds >= simConfig.rounds ? 'Done' : `Stopped at ${fmtInt(done.rounds)}`) : 'Not run';
      }
      progressSummary.textContent = `Seed ${result.config.seed}${seedWasRandom ? ' (random)' : ''}. ${result.status === 'cancelled' ? 'Cancelled' : 'Finished'} in ${(result.elapsedMs / 1000).toFixed(1)} s.`;
      saveJson(RESULT_KEY, { result, seedWasRandom });
      renderResults(result, seedWasRandom);
      live.say(result.status === 'cancelled' ? 'Simulation cancelled. Partial results shown.' : 'Simulation finished. Results below.');
    },
    (err: unknown) => {
      progressSummary.textContent = 'The simulation failed.';
      showFormError(`Simulation error: ${err instanceof Error ? err.message : String(err)}`, runBtn);
    },
  ).finally(() => {
    current = null;
    setRunning(false);
  });
}

function setRunning(running: boolean): void {
  runBtn.disabled = running;
  runBtn.textContent = running ? 'Running…' : 'Run simulation';
  cancelBtn.hidden = !running;
  cancelBtn.disabled = false;
  cancelBtn.textContent = 'Cancel';
  for (const el of form.querySelectorAll<HTMLInputElement | HTMLButtonElement>('input, .field__row button')) el.disabled = running;
  if (running) cancelBtn.focus();
  else if (document.activeElement === cancelBtn || document.activeElement === document.body) runBtn.focus();
}

// ---------------------------------------------------------------- results

interface Row {
  name: string;
  rounds: number;
  edge: number;
  ci: number;
  edgeWagered: number;
  win: number;
  push: number;
  loss: number;
  avgBet: number;
  illegal: number;
}

function toRow(s: StrategyStats): Row {
  return {
    name: s.name || strategyName(s.strategyId),
    rounds: s.rounds,
    edge: s.edgePerInitial,
    // Rory's ci95Low/High = edge -/+ 1.96 * stdError; symmetric, so show as ± half-width.
    ci: (s.ci95High - s.ci95Low) / 2,
    edgeWagered: s.edgePerWagered,
    win: s.winRate,
    push: s.pushRate,
    loss: s.lossRate,
    avgBet: s.avgBet,
    illegal: s.illegalActions,
  };
}

const COLUMNS = [
  'Strategy', 'Rounds', 'Edge per initial bet (± 95% CI)', 'Edge per unit wagered', 'Win / push / loss', 'Avg bet (units)', 'Illegal actions',
] as const;

function rowCells(r: Row): string[] {
  return [
    r.name,
    fmtInt(r.rounds),
    `${fmtPct(r.edge)} ± ${fmtPct(r.ci).replace(/^[+−]/, '')}`,
    fmtPct(r.edgeWagered),
    `${(r.win * 100).toFixed(1)}% / ${(r.push * 100).toFixed(1)}% / ${(r.loss * 100).toFixed(1)}%`,
    fmtUnits(r.avgBet),
    String(r.illegal),
  ];
}

function toMarkdown(result: SimResult, seedWasRandom: boolean, rows: readonly Row[]): string {
  const esc = (s: string) => s.replace(/\|/g, '\\|');
  const lines = [
    `### BlackJJ lab results${result.status === 'cancelled' ? ' (cancelled, partial)' : ''}`,
    '',
    `Seed ${result.config.seed}${seedWasRandom ? ' (random)' : ''}; ${fmtInt(result.config.rounds)} rounds per strategy; ${describeRules(result.config.rules)}.`,
    '',
    `| ${COLUMNS.join(' | ')} |`,
    `|${COLUMNS.map((_, i) => (i === 0 ? '---' : '---:')).join('|')}|`,
    ...rows.map((r) => `| ${rowCells(r).map(esc).join(' | ')} |`),
    '',
    'Edge = net units won or lost / total initial bets (negative = house advantage). ± is a 95% confidence interval.',
  ];
  return lines.join('\n');
}

function renderResults(result: SimResult, seedWasRandom: boolean): void {
  const rows = result.strategies.map(toRow);
  const cancelled = result.status === 'cancelled';
  const tableId = 'results-table';

  const thead = h('thead', {}, h('tr', {}, ...COLUMNS.map((c) => h('th', { scope: 'col' }, c))));
  const tbody = h('tbody', {}, ...rows.map((r) => {
    const cells = rowCells(r);
    return h('tr', {},
      h('th', { scope: 'row' }, cells[0]!),
      ...cells.slice(1).map((c, i) => h('td', { class: i === 5 && r.illegal > 0 ? 'num warn' : 'num' }, c)));
  }));
  const table = h('table', { id: tableId, class: 'results' },
    h('caption', {}, `${cancelled ? 'Cancelled — partial results. ' : ''}Seed ${result.config.seed}${seedWasRandom ? ' (random)' : ''}, ${fmtInt(result.config.rounds)} rounds per strategy.`),
    thead, tbody);

  const copyBtn = h('button', { type: 'button', class: 'btn' }, 'Copy results as markdown');
  const reuseBtn = h('button', { type: 'button', class: 'btn btn--ghost' }, 'Reuse this seed');
  const copyStatus = h('span', { class: 'help', role: 'status' });
  const fallback = h('textarea', { class: 'md-fallback', rows: 8, readonly: true, 'aria-label': 'Results as markdown', hidden: true });
  const markdown = toMarkdown(result, seedWasRandom, rows);
  copyBtn.addEventListener('click', () => {
    navigator.clipboard?.writeText(markdown).then(
      () => { copyStatus.textContent = 'Copied.'; },
      () => showFallback(),
    ) ?? showFallback();
  });
  function showFallback(): void {
    fallback.value = markdown;
    fallback.hidden = false;
    fallback.focus();
    fallback.select();
    copyStatus.textContent = 'Clipboard unavailable: the markdown is selected below, press Ctrl+C or Cmd+C.';
  }
  reuseBtn.addEventListener('click', () => {
    seedInput.value = String(result.config.seed);
    readForm();
    seedInput.focus();
  });

  const charts: HTMLElement[] = [];
  if (rows.length > 0) {
    charts.push(edgeChart(rows.map((r) => ({ label: r.name, edge: r.edge, ci: r.ci })), tableId));
    const series: BankrollSeries[] = [];
    for (const s of result.strategies) {
      if (s.bankrollCurve?.length) series.push({ label: s.name || strategyName(s.strategyId), points: s.bankrollCurve, step: s.bankrollCurveStep });
    }
    if (series.length > 0) charts.push(bankrollChart(series, tableId));
  }

  resultsSection.replaceChildren(
    h('h2', { id: 'results-h' }, cancelled ? 'Results (cancelled)' : 'Results'),
    ...(cancelled ? [h('p', { class: 'badge badge--warn' }, 'Cancelled: partial results')] : []),
    h('div', { class: 'table-scroll', tabindex: 0, role: 'region', 'aria-label': 'Results table' }, table),
    h('p', { class: 'help' },
      h('strong', {}, 'Edge'), ' is net units won or lost divided by total initial bets, from the player\'s side (−0.40% means you lose 0.4 units per 100 units bet). ',
      h('strong', {}, '± 95% CI'), ' is the range the true edge very likely falls in; it narrows as rounds go up. ',
      '"Edge per unit wagered" also counts doubles, splits and insurance in the denominator.'),
    h('div', { class: 'actions' }, copyBtn, reuseBtn, copyStatus),
    fallback,
    ...charts,
  );
  resultsSection.hidden = false;
}

// Restore the last results so a reload doesn't lose them.
const saved = loadJson<{ result: SimResult; seedWasRandom: boolean } | null>(RESULT_KEY, null, (raw) => {
  if (!isRecord(raw)) return null;
  const result = validateResult(raw.result);
  return result ? { result, seedWasRandom: raw.seedWasRandom === true } : null;
});
if (saved) renderResults(saved.result, saved.seedWasRandom);
