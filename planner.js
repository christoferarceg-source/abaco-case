'use strict';

const invoices = [
  {name: 'Factura A · Comprador Norte', value: 6000, term: 30},
  {name: 'Factura B · Comprador Centro', value: 4500, term: 30},
  {name: 'Factura C · Comprador Sur', value: 3500, term: 30},
];

function compareScenarios(gap, portfolio) {
  const combinations = portfolio.reduce((sets, invoice) => [
    ...sets, ...sets.map(set => [...set, invoice]),
  ], [[]]).map(selected => {
    const totals = selected.reduce((sum, invoice) => {
      const quote = calculate(invoice.value, invoice.term, 0);
      return {advance: sum.advance + quote.advance, cost: sum.cost + quote.total};
    }, {advance: 0, cost: 0});
    return {...totals, selected};
  });
  const rankFor = target => (a, b) =>
    Math.max(0, target - a.advance) - Math.max(0, target - b.advance) || a.cost - b.cost;
  const cheapest = [...combinations].sort(rankFor(gap))[0];
  const maximum = [...combinations].sort((a, b) => b.advance - a.advance)[0];
  const balanced = [...combinations].sort(rankFor(gap > 0 ? gap * 1.1 : 0))[0];
  return [
    ['Menor costo', cheapest],
    ['Con margen adicional', balanced],
    ['Máxima liquidez', maximum],
  ];
}

function forecastBalances(cash, expenses, portfolio, scenario) {
  const atDay30 = cash - expenses * .35;
  const atDay60 = cash - expenses;
  const receipts = portfolio.reduce((sum, invoice) => sum + invoice.value, 0);
  const atDay90 = atDay60 + receipts - 3000;
  return {
    baseline: [cash, atDay30, atDay60, atDay90],
    financed: [cash, atDay30, atDay60 + scenario.advance, atDay90 - scenario.cost],
  };
}

const get = id => document.getElementById(id);
const format = new Intl.NumberFormat('es-CO', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const usd = value => 'US$\u00a0' + format.format(value);
const inputs = ['cash','expenses','buffer'];
let loaded = false;
let selectedIndex = 0;
let frame;
let drawnLine;

function drawForecast(series, bounds) {
  const canvas = get('forecast-chart');
  const ctx = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;
  const [min, max] = bounds;
  const x = index => 70 + index * (width - 100) / 3;
  const y = value => 18 + (max - value) * (height - 62) / (max - min || 1);
  ctx.clearRect(0, 0, width, height);
  const baseline = series.baseline;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x(0), y(0), x(3) - x(0), height - y(0));
  ctx.clip();
  ctx.fillStyle = '#ffede2';
  ctx.beginPath();
  ctx.moveTo(x(0), y(0));
  baseline.forEach((value, index) => ctx.lineTo(x(index), y(value)));
  ctx.lineTo(x(3), y(0));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#435970';
  ctx.lineWidth = 1;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(x(0), y(0));
  ctx.lineTo(x(3), y(0));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = '#435970';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  [max, 0, min].filter((value, index, list) => list.indexOf(value) === index)
    .forEach(value => ctx.fillText(value === 0 ? '0' : new Intl.NumberFormat('es-CO', {
      notation: 'compact', maximumFractionDigits: 1,
    }).format(value), x(0) - 12, y(value)));
  ctx.textBaseline = 'alphabetic';
  ctx.font = '17px sans-serif';
  ctx.fillStyle = '#435970';
  ctx.textAlign = 'center';
  ['Hoy', '30 días', '60 días', '90 días'].forEach((label, index) => ctx.fillText(label, x(index), height - 10));
  for (const [line, color] of [[series.baseline, '#a33505'], [series.financed, '#1b4166']]) {
    const baselineLine = line === series.baseline;
    ctx.strokeStyle = baselineLine ? '#7088a2' : color;
    ctx.fillStyle = color;
    ctx.lineWidth = baselineLine ? 2 : 4;
    ctx.setLineDash(baselineLine ? [6, 5] : []);
    ctx.beginPath();
    line.forEach((value, index) => index ? ctx.lineTo(x(index), y(value)) : ctx.moveTo(x(index), y(value)));
    ctx.stroke();
    line.forEach((value, index) => {
      ctx.beginPath();
      ctx.arc(x(index), y(value), 5, 0, 2 * Math.PI);
      ctx.fill();
    });
  }
  ctx.setLineDash([]);
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  if (baseline[2] < 0) {
    ctx.fillStyle = '#a33505';
    ctx.fillText('Faltan ' + usd(-baseline[2]), x(2) + 12, y(baseline[2]) + 4);
  }
}

function updateChart(series, bounds, animate) {
  cancelAnimationFrame(frame);
  const target = series.financed;
  const previous = drawnLine ?? series.baseline;
  if (!animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    drawnLine = target;
    drawForecast(series, bounds);
    return;
  }
  const start = performance.now();
  function tick(now) {
    const progress = Math.min(1, (now - start) / 420);
    const eased = 1 - (1 - progress) ** 3;
    drawnLine = target.map((value, index) => previous[index] + (value - previous[index]) * eased);
    drawForecast({...series, financed: drawnLine}, bounds);
    if (progress < 1) frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
}

function renderPlanner(animate = false) {
  const [cash, expenses, buffer] = inputs.map(id => parseAmount(get(id).value));
  const valid = [cash, expenses, buffer].every(value => Number.isFinite(value) && value >= 0);
  get('planner-error').textContent = valid ? '' : 'Ingresa un monto válido de cero o más en cada campo.';
  get('comparison').hidden = !valid || !loaded;
  get('gap').textContent = valid ? usd(Math.max(0, expenses + buffer - cash)) : '—';
  if (!valid || !loaded) return;

  const gap = Math.max(0, expenses + buffer - cash);
  const cashAfterExpenses = cash - expenses;
  const scenarios = compareScenarios(gap, invoices);
  const [scenarioName, scenario] = scenarios[selectedIndex];
  const projections = scenarios.map(([, option]) => forecastBalances(cash, expenses, invoices, option));
  const series = projections[selectedIndex];
  const values = [0, ...series.baseline, ...projections.flatMap(projection => projection.financed)];
  get('selected-legend').textContent = 'Con factoraje · ' + scenarioName;
  const deficit = Math.max(0, -series.baseline[2]);
  get('projection-title').textContent = deficit
    ? 'Te faltarán ' + usd(deficit) + ' en 60 días'
    : 'Tu saldo cubre los gastos previstos a 60 días';
  get('position').textContent = 'Hoy tienes ' + usd(cash) + '. Compara tres formas de anticipar tus facturas.';
  updateChart(series, [Math.min(...values), Math.max(...values)], animate);
  get('forecast-values').replaceChildren(...[
    ['Sin factoraje', series.baseline], ['Con factoraje · ' + scenarioName, series.financed],
  ].map(([label, values]) => {
    const row = document.createElement('tr');
    const name = document.createElement('th');
    name.scope = 'row';
    name.textContent = label;
    row.append(name);
    values.forEach(value => {
      const cell = document.createElement('td');
      cell.textContent = usd(value);
      row.append(cell);
    });
    return row;
  }));
  const remaining = Math.max(0, gap - scenario.advance);
  const explanation = gap === 0 ? 'El saldo proyectado cubre los gastos y el colchón a 60 días.' +
    (scenario.advance ? ' Este escenario aportaría ' + usd(scenario.advance) + ' por un costo de ' + usd(scenario.cost) + '.' : '')
    : 'A 60 días, la brecha con el colchón sería de ' + usd(gap) + '. Anticipar ' +
      scenario.selected.map(invoice => invoice.name).join(' y ') + ' aportaría ' + usd(scenario.advance) +
      ' por un costo estimado de ' + usd(scenario.cost) +
      (remaining ? '. Quedaría una brecha de ' + usd(remaining) + '.' : ' y cubriría la brecha.');
  const day60 = series.financed[2];
  const verdict = get('forecast-verdict');
  verdict.textContent = day60 < 0 ? 'Todavía faltan ' + usd(-day60) + ' a 60 días'
    : remaining ? 'Quedan ' + usd(day60) + ', por debajo del colchón deseado'
    : 'Te quedan ' + usd(day60) + ' a 60 días';
  verdict.parentElement.classList.toggle('forecast-warning', day60 < 0 || remaining > 0 || (gap > 0 && day60 <= scenario.advance * .02));
  get('forecast-explanation').textContent = explanation;
  const selectors = get('scenarios');
  if (!selectors.children.length) {
    selectors.replaceChildren(...scenarios.map(([name], index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'scenario-choice';
      const title = document.createElement('strong');
      title.textContent = name;
      const balance = document.createElement('span');
      balance.className = 'scenario-balance';
      const label = document.createElement('small');
      const amount = document.createElement('small');
      const cost = document.createElement('small');
      button.append(title, balance, label, amount, cost);
      button.addEventListener('click', () => {
        selectedIndex = index;
        renderPlanner(true);
      });
      return button;
    }));
  }
  [...selectors.children].forEach((button, index) => {
    const [, option] = scenarios[index];
    button.setAttribute('aria-pressed', String(index === selectedIndex));
    const balance = projections[index].financed[2];
    button.children[1].textContent = usd(Math.abs(balance));
    button.children[2].textContent = balance < 0 ? 'te faltan al día 60' : 'te quedan al día 60';
    button.children[3].textContent = 'Anticipo · ' + usd(option.advance);
    button.children[4].textContent = 'Costo estimado · ' + usd(option.cost);
  });
}

get('load-portfolio').addEventListener('click', () => {
  loaded = true;
  const list = get('invoice-list');
  for (const invoice of invoices) {
    const row = document.createElement('div');
    const name = document.createElement('dt');
    const details = document.createElement('dd');
    name.textContent = invoice.name;
    details.textContent = usd(invoice.value) + ' · Vence en 90 días';
    row.append(name, details);
    list.append(row);
  }
  get('portfolio').hidden = false;
  get('load-portfolio').hidden = true;
  renderPlanner(true);
});
inputs.forEach(id => get(id).addEventListener('input', () => renderPlanner()));
renderPlanner();
