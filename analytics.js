'use strict';

const channels = ['WhatsApp', 'Sitio web'];
const stages = ['Iniciadas', 'Completadas', 'Compartidas por WhatsApp', 'Interés en financiar'];
const topics = [
  ['Adelanto inmediato', 34], ['Costos de financiación', 22], ['Remanente', 18],
  ['Consecuencias del atraso', 15], ['Fecha de vencimiento', 11],
];

// Each row contains counts for the four stages, in display order.
const baseline = {
  existing: [[500,410,230,145], [100,78,25,32]],
  prospect: [[250,190,110,65], [250,172,55,63]],
};
// Example support contacts and active customers by period.
const support = {
  7: {contacts: 31, active: 310},
  30: {contacts: 210, active: 500},
  90: {contacts: 565, active: 940},
};

// Synthetic 30-day outcomes for each audience.
const outcomes = {
  existing: {visits: 1200, requests: 140, funded: 96},
  prospect: {visits: 1800, requests: 72, funded: 38},
};
const factors = {7: .24, 30: 1, 90: 2.8};

function metrics(period, cohort) {
  const included = cohort === 'all' ? Object.keys(baseline) : [cohort];
  const rows = channels.map((channel, i) => [
    channel,
    ...stages.map((_, j) => included.reduce((sum, key) => sum + Math.round(baseline[key][i][j] * factors[period]), 0)),
  ]);
  const counts = stages.map((_, i) => rows.reduce((sum, row) => sum + row[i + 1], 0));
  const sample = Object.fromEntries(Object.keys(outcomes.existing).map(key => [
    key, included.reduce((sum, group) => sum + Math.round(outcomes[group][key] * factors[period]), 0),
  ]));
  const {contacts, active} = support[period];
  const [started, completed, shared] = counts;
  return {
    rows, counts,
    startRate: started / sample.visits,
    shareRate: shared / completed,
    requestRate: sample.requests / completed,
    fundingRate: sample.funded / completed,
    supportRate: cohort === 'prospect' ? null : contacts / active,
  };
}

if (typeof module === 'object') module.exports = {metrics};

if (typeof document !== 'undefined') {
  const byId = id => document.getElementById(id);
  const periods = [...document.querySelectorAll('[data-period]')];
  const cohorts = [...document.querySelectorAll('[data-cohort]')];
  const number = new Intl.NumberFormat('es-CO', {useGrouping: 'always'});
  const rate = new Intl.NumberFormat('es-CO', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const percent = new Intl.NumberFormat('es-CO', {style:'percent'});
  let period = '30';
  let cohort = 'all';

  function bar(label, value, proportion) {
    const row = document.createElement('div');
    row.className = 'metric-bar';
    const title = document.createElement('span');
    title.textContent = label;
    const figure = document.createElement('strong');
    figure.textContent = value;
    const track = document.createElement('span');
    track.className = 'metric-track';
    track.setAttribute('aria-hidden', 'true');
    const fill = document.createElement('i');
    fill.style.width = proportion * 100 + '%';
    track.append(fill);
    row.append(title, figure, track);
    return row;
  }

  function render() {
    const dashboard = metrics(period, cohort);
    const {rows, counts, supportRate} = dashboard;
    const [started, completed, , intended] = counts;
    byId('started').textContent = number.format(started);
    byId('completion').textContent = percent.format(completed / started);
    byId('intent').textContent = percent.format(intended / started);
    byId('support-rate').textContent = supportRate === null ? 'No aplica' : rate.format(supportRate);
    for (const [id, key] of [
      ['start-rate', 'startRate'], ['share-rate', 'shareRate'],
      ['request-rate', 'requestRate'], ['funding-rate', 'fundingRate'],
    ]) byId(id).textContent = percent.format(dashboard[key]);
    byId('funnel').replaceChildren(...stages.map((stage, i) => bar(stage, number.format(counts[i]), counts[i] / started)));
    byId('channel-rows').replaceChildren(...rows.map(([channel, ...values]) => {
      const row = document.createElement('tr');
      const name = document.createElement('th');
      name.scope = 'row';
      name.textContent = channel;
      row.append(name);
      for (const value of values) {
        const cell = document.createElement('td');
        cell.textContent = number.format(value);
        row.append(cell);
      }
      return row;
    }));
    periods.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.period === period)));
    cohorts.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.cohort === cohort)));
    byId('metric-status').textContent = 'Métricas actualizadas para ' + period + ' días. Simulaciones iniciadas: ' + number.format(started) + '.';
  }

  byId('topics').replaceChildren(...topics.map(([topic, share]) => bar(topic, percent.format(share / 100), share / 100)));
  periods.forEach(button => button.addEventListener('click', () => { period = button.dataset.period; render(); }));
  cohorts.forEach(button => button.addEventListener('click', () => { cohort = button.dataset.cohort; render(); }));
  render();
}
