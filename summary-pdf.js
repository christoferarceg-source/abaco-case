'use strict';

function buildSummaryPdf(summary) {
  function pdfText(text) {
    return [...text].map(character => {
      const code = character.codePointAt(0);
      if (code === 0x2013 || code === 0x2014) return '2d';
      return (code <= 255 ? code : 63).toString(16).padStart(2, '0');
    }).join('');
  }

  const lines = summary.split('\n');
  const title = lines.shift();
  const wrapped = lines.flatMap(line => line.match(/.{1,76}(?:\s|$)|.{1,76}/g) ?? []);
  const stream = [
    '0.07 0.16 0.26 rg',
    'BT /F2 22 Tf 48 733 Td <' + pdfText(title) + '> Tj ET',
    '0.82 0.87 0.93 RG 48 714 m 547 714 l S',
    'BT /F1 12 Tf 48 685 Td 22 TL',
    ...wrapped.map((line, index) => (index ? 'T* ' : '') + '<' + pdfText(line.trim()) + '> Tj'),
    'ET',
    'BT /F1 10 Tf 48 48 Td <' + pdfText('Simulación en USD. Días calendario y mes de 30 días.') + '> Tj ET',
  ].join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    '<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const offset = pdf.length;
    pdf += (index + 1) + ' 0 obj\n' + object + '\nendobj\n';
    return offset;
  });
  const table = pdf.length;
  pdf += 'xref\n0 7\n0000000000 65535 f \n';
  for (const offset of offsets) pdf += String(offset).padStart(10, '0') + ' 00000 n \n';
  return pdf + 'trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n' + table + '\n%%EOF\n';
}

if (typeof module === 'object') module.exports = {buildSummaryPdf};
