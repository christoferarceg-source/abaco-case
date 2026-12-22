'use strict';

const day = 86_400_000;
const repaymentNotice = "Si tu cliente se atrasa más de 30 días, tu empresa debe cubrir el saldo pendiente. Ábaco te confirma cuánto debes pagar y qué cargos aplican.";

function calculate(value, term, lateDays) {
  const advance = value * 0.85;
  const interest = advance * 0.025 * term / 30;
  const commission = value * 0.01;
  const daily = advance * 0.001;
  const penalty = daily * lateDays;
  const total = interest + commission + penalty;
  return {
    advance, interest, commission, daily, penalty, total,
    remainder: value * 0.15 - total,
    recourse: lateDays > 30,
  };
}


function parseAmount(input) {
  const value = input.trim();
  if (/^\d+$/.test(value)) return Number(value);
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(value)) {
    return Number(value.replaceAll('.', '').replace(',', '.'));
  }
  if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(value)) {
    return Number(value.replaceAll(',', ''));
  }
  return /^\d+[.,]\d{1,2}$/.test(value) ? Number(value.replace(',', '.')) : NaN;
}

if (typeof module === 'object') module.exports = { calculate, parseAmount };

if (typeof document !== 'undefined' && document.getElementById('amount')) {
  const field = id => document.getElementById(id);
  field('quote-repayment').querySelector('span').textContent = repaymentNotice;
  const modes = [...document.querySelectorAll('[name=journey]')];
  const chips = [...document.querySelectorAll('[data-delay]')];
  const decimal = new Intl.NumberFormat('es-CO', {maximumFractionDigits: 2, useGrouping: 'always'});
  const currency = new Intl.NumberFormat('es-CO', {minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always'});
  const money = value => 'US$\u00a0' + currency.format(value);
  const dates = new Intl.DateTimeFormat('es-CO', {dateStyle: 'medium', timeZone: 'UTC'});
  const iso = date => new Date(date).toISOString().slice(0, 10);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const funded = () => modes[1].checked;
  const approval = () => funded() ? field('approval').valueAsNumber : today;

  function setTerm(term) {
    const start = approval();
    field('due').value = Number.isFinite(start) ? iso(start + term * day) : '';
  }

  function fitHero() {
    const hero = field('advance');
    hero.style.fontSize = '';
    const available = hero.clientWidth;
    if (available && hero.scrollWidth > available) {
      const size = parseFloat(getComputedStyle(hero).fontSize);
      hero.style.fontSize = Math.floor(size * available / hero.scrollWidth) + 'px';
    }
  }

  function render() {
    const existing = funded();
    const amount = parseAmount(field('amount').value);
    const validAmount = Number.isFinite(amount) && amount > 0;
    const start = approval();
    const due = field('due').valueAsNumber;
    const term = (due - start) / day;
    const late = field('late').valueAsNumber;
    const payment = new Date(due + late * day);
    const validTerm = term >= 30 && term <= 120;
    const validLate = Number.isSafeInteger(late) && late >= 0 && late <= 30 && payment.getUTCFullYear() <= 9999;
    if (validTerm) field('term').value = term;
    field('term').style.setProperty('--term-progress', (Number(field('term').value) - 30) / 90 * 100 + '%');
    field('term-label').textContent = validTerm ? term + ' días' : '';
    field('term').disabled = !Number.isFinite(start);
    field('expected').min = validTerm ? field('due').value : '';
    field('expected').max = validTerm ? iso(due + 30 * day) : '';
    field('expected').value = validTerm && validLate ? iso(payment.getTime()) : '';
    field('funded').hidden = !existing;
    field('request').hidden = existing;
    field('request-note').hidden = true;
    field('preview').hidden = true;
    field('pdf-status').textContent = '';

    const amountHelp = field('amount-help');
    amountHelp.textContent = validAmount ? 'Ingresa el valor total en USD.' : 'Ingresa un valor válido mayor que cero.';
    amountHelp.classList.toggle('field-error', !validAmount);
    field('amount').setAttribute('aria-invalid', String(!validAmount));
    let error = '';
    if (!Number.isFinite(start) || start > today) error = 'Ingresa una fecha de aprobación válida.';
    else if (!validTerm) error = 'El vencimiento debe estar entre 30 y 120 días después de la aprobación.';
    else if (!validLate) error = 'Ingresa de 0 a 30 días de atraso, o elige una fecha de pago dentro de ese plazo.';
    field('error').textContent = error;
    const valid = validAmount && !error;
    const quote = valid ? calculate(amount, term, late) : null;
    const pending = valid && (quote.recourse || quote.remainder <= 0);
    const empty = 'US$\u00a0–';
    const pendingText = 'Por confirmar';
    for (const id of ['advance', 'interest', 'commission', 'penalty', 'total', 'remainder']) {
      const withheld = (pending && ['total', 'remainder'].includes(id)) || (quote?.recourse && id === 'penalty');
      field(id).textContent = valid ? (withheld ? pendingText : money(quote[id])) : empty;
    }
    field('advance-label').textContent = existing ? 'Anticipo según los datos de la operación' : 'Anticipo si se aprueba hoy';
    for (const [id, date] of [['start-date', start], ['deadline', due], ['payment', payment]]) {
      field(id).textContent = valid ? dates.format(date) : '—';
    }
    const notice = field('notice');
    notice.textContent = !valid ? 'Completa los datos para simular la operación.'
      : quote.recourse ? 'Debes cubrir el saldo pendiente. Ábaco debe confirmar el monto de liquidación.'
      : pending ? 'Ábaco debe confirmar el saldo y el remanente.'
      : late === 30 ? 'Atención: llegaste a 30 días de atraso. El cargo estimado es de ' + money(quote.penalty) + '. Si tu cliente se atrasa un día más, tu empresa debe cubrir el saldo pendiente. Ábaco te confirma cuánto debes pagar y qué cargos aplican.'
      : late ? late + ' días de atraso: ' + money(quote.penalty) + ' más'
      : 'Cada día de atraso cuesta ' + money(quote.daily);
    notice.classList.toggle('late', valid && late > 0);
    notice.classList.toggle('late-limit-warning', valid && late === 30);
    field('quote-repayment').hidden = !valid || late === 30;
    field('remainder-note').hidden = !valid || pending;
    if (valid && !pending) {
      field('remainder-note').textContent = 'Ábaco reserva el 15 % de tu factura (' + money(amount * 0.15) +
        '). Cuando tu cliente paga, Ábaco descuenta ' + money(quote.total) +
        ' de costos y te entrega ' + money(quote.remainder) + '.';
    }
    field('preview-button').disabled = !valid;
    field('request').disabled = !valid;
    field('rail').hidden = !valid;
    field('rail-key').hidden = !valid;
    const paymentKey = field('rail-payment-key');
    paymentKey.className = late > 0 ? 'key-cost' : 'key-remainder';
    paymentKey.textContent = late > 0 ? 'Pago simulado con atraso' : 'Pago simulado a tiempo';
    field('rail').style.setProperty('--due', valid ? 100 * term / (term + late) + '%' : '100%');
    field('rail').classList.toggle('late', valid && late > 0);

    const bar = field('invoice-bar');
    bar.dataset.state = !valid ? 'invalid' : pending ? 'open' : 'split';
    field('invoice-key').hidden = !valid;
    const costKey = field('invoice-cost-key');
    costKey.className = pending ? 'key-pending' : 'key-cost';
    costKey.textContent = pending ? 'Liquidación por confirmar' : 'Costo total';
    field('invoice-remainder-key').hidden = pending;
    const shares = !valid ? [1, 0, 0] : pending ? [.85, .15, 0] : [.85, quote.total / amount, quote.remainder / amount];
    [...bar.children].forEach((segment, index) => {
      segment.style.flex = String(shares[index]);
      segment.hidden = !shares[index];
    });
    bar.style.gap = valid ? '4px' : '0';
    bar.setAttribute('aria-label', valid ? 'Anticipo: ' + money(quote.advance) + '. Costo: ' + field('total').textContent + '. Recibes cuando tu cliente paga: ' + field('remainder').textContent : 'Distribución sin calcular');
    chips.forEach(chip => chip.setAttribute('aria-pressed', String(Number(chip.dataset.delay) === late)));

    const summary = valid ? [
      'Ábaco · Estimación de factoraje en USD',
      'Valor de la factura: ' + money(amount),
      'Anticipo: ' + money(quote.advance),
      'Aprobación: ' + dates.format(start),
      'Vencimiento contractual: ' + dates.format(due),
      'Escenario: ' + late + ' días de atraso',
      'Interés: ' + field('interest').textContent,
      'Comisión: ' + field('commission').textContent,
      'Cargo por atraso: ' + field('penalty').textContent,
      'Costo total: ' + field('total').textContent,
      'Recibes cuando tu cliente paga: ' + field('remainder').textContent,
      pending ? notice.textContent : '',
      '\n' + repaymentNotice,
    ].filter(Boolean).join('\n') : '';
    field('message').textContent = summary;
    if (valid) field('share').href = 'https://wa.me/?text=' + encodeURIComponent(summary);
    else field('share').removeAttribute('href');
    fitHero();
  }

  function loadSample() {
    modes[1].checked = true;
    field('amount').value = '10.000';
    field('approval').value = '2026-11-22';
    field('late').value = '0';
    field('sample-note').hidden = false;
    setTerm(60);
    render();
  }

  modes.forEach(mode => mode.addEventListener('change', () => {
    field('sample-note').hidden = true;
    if (funded()) field('due').value = '';
    else setTerm(Number(field('term').value));
    render();
  }));
  for (const id of ['amount', 'approval', 'due', 'late']) {
    field(id).addEventListener('input', () => {
      if (id !== 'late') field('sample-note').hidden = true;
      render();
    });
  }
  field('amount').addEventListener('blur', () => {
    const amount = parseAmount(field('amount').value);
    if (Number.isFinite(amount) && amount > 0) field('amount').value = decimal.format(amount);
  });
  field('term').addEventListener('input', () => {
    field('sample-note').hidden = true;
    setTerm(Number(field('term').value));
    render();
  });
  field('expected').addEventListener('change', () => {
    field('late').value = (field('expected').valueAsNumber - field('due').valueAsNumber) / day;
    render();
  });
  chips.forEach(chip => chip.addEventListener('click', () => {
    field('late').value = chip.dataset.delay;
    render();
  }));
  field('preview-button').addEventListener('click', () => {
    field('preview').hidden = !field('preview').hidden;
  });
  function makePdf() {
    return new File([buildSummaryPdf(field('message').textContent)], 'resumen-factoraje-abaco.pdf', {
      type: 'application/pdf',
    });
  }

  function downloadPdf(file) {
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    field('pdf-status').textContent = 'Adjunta el PDF descargado a tu conversación en WhatsApp.';
  }

  field('download-pdf').addEventListener('click', () => downloadPdf(makePdf()));
  field('share-pdf').addEventListener('click', async () => {
    const file = makePdf();
    const shareData = {files: [file]};
    if (navigator.share && navigator.canShare?.(shareData)) {
      try {
        await navigator.share(shareData);
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    downloadPdf(file);
  });
  field('request').addEventListener('click', () => {
    field('request-note').hidden = !field('request-note').hidden;
  });
  field('sample').addEventListener('click', loadSample);
  window.addEventListener('resize', fitHero);
  document.fonts?.ready.then(fitHero);
  if (new URLSearchParams(location.search).get('demo') === 'funded') loadSample();
  else {
    setTerm(60);
    render();
  }
}
