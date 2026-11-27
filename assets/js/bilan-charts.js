// Graphiques SVG autonomes : disponibles hors ligne, sans bibliothèque distante.
var BilanCharts = (function () {
  const colors = ['#d76dcc', '#6c5ce7', '#e84393', '#9254b3'];
  const ns = 'http://www.w3.org/2000/svg';
  const euro = cents => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(cents / 100);
  function svg(parent, label, height = 270) {
    const el = document.createElementNS(ns, 'svg'); el.setAttribute('viewBox', '0 0 600 ' + height); el.setAttribute('role', 'img'); el.setAttribute('aria-label', label); parent.replaceChildren(el); return el;
  }
  function shape(root, tag, attrs, text) {
    const el = document.createElementNS(ns, tag); for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    if (text !== undefined) el.textContent = text; root.appendChild(el); return el;
  }
  function title(el, text) { shape(el, 'title', {}, text); }
  function bars(parent, rows, average) {
    const root = svg(parent, 'Coût des créations en euros. Détails dans le tableau.', Math.max(130, rows.length * 38 + 35));
    const max = Math.max(1, ...rows.map(r => r.cents || 0), average || 0);
    rows.forEach((row, i) => {
      const y = i * 38 + 15;
      shape(root, 'text', { x: 0, y: y + 15, 'font-size': 13 }, row.name.length > 26 ? row.name.slice(0, 25) + '…' : row.name);
      const rect = shape(root, 'rect', { x: 205, y, width: Math.max(1, Math.max(0, row.cents || 0) / max * 285), height: 25, rx: 8, fill: colors[i % 4] }); title(rect, row.name + ' : ' + euro(row.cents || 0));
      shape(root, 'text', { x: 500, y: y + 17, 'font-size': 13 }, row.cents === null ? 'À vérifier' : euro(row.cents));
    });
    if (average !== null && average !== undefined && rows.length) {
      const x = 205 + average / max * 285;
      shape(root, 'line', { x1: x, x2: x, y1: 5, y2: rows.length * 38, stroke: '#34244a', 'stroke-dasharray': '5 4', 'stroke-width': 2 });
      shape(root, 'text', { x: 205, y: rows.length * 38 + 22, 'font-size': 13 }, 'Moyenne affichée : ' + euro(average));
    }
    if (!rows.length) shape(root, 'text', { x: 20, y: 60 }, 'Aucune création à afficher');
  }
  function donut(parent, totals) {
    const root = svg(parent, 'Répartition des dépenses par catégorie'), total = Object.values(totals).reduce((a, b) => a + b, 0); let offset = 0;
    Object.entries(totals).forEach(([name, amount], i) => {
      const fraction = total > 0 ? Math.max(0, amount) / total : 0;
      const arc = shape(root, 'circle', { cx: 135, cy: 130, r: 83, fill: 'none', stroke: colors[i], 'stroke-width': 30, pathLength: 100, 'stroke-dasharray': `${fraction * 100} ${100 - fraction * 100}`, 'stroke-dashoffset': -offset, transform: 'rotate(-90 135 130)' });
      title(arc, name + ' : ' + euro(amount)); offset += fraction * 100;
      shape(root, 'circle', { cx: 275, cy: 55 + i * 49, r: 6, fill: colors[i] });
      shape(root, 'text', { x: 290, y: 59 + i * 49, 'font-size': 14 }, name);
      shape(root, 'text', { x: 290, y: 78 + i * 49, 'font-size': 13 }, euro(amount) + ' · ' + (fraction * 100).toFixed(1) + ' %');
    });
    shape(root, 'text', { x: 135, y: 136, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700 }, euro(total));
  }
  function cumulative(parent, rows) {
    const root = svg(parent, 'Dépenses cumulées dans l’ordre du bilan, sans date inventée'); let sum = 0;
    const points = rows.filter(r => r.cents !== null).map(r => ({ ...r, sum: sum += r.cents }));
    const max = Math.max(1, ...points.map(r => r.sum));
    const xy = points.map((r, i) => [45 + i / Math.max(1, points.length - 1) * 510, 220 - r.sum / max * 190]);
    shape(root, 'polyline', { points: xy.map(p => p.join(',')).join(' '), fill: 'none', stroke: '#6c5ce7', 'stroke-width': 3 });
    xy.forEach(([cx, cy], i) => { const circle = shape(root, 'circle', { cx, cy, r: 5, fill: '#e84393' }); title(circle, (i + 1) + '. ' + points[i].name + ' : ' + euro(points[i].sum)); });
    shape(root, 'text', { x: 20, y: 20, 'font-size': 14 }, euro(sum));
    shape(root, 'text', { x: 45, y: 255, 'font-size': 14 }, 'Ordre d’enregistrement · ' + points.length + ' entrées');
  }
  return { bars, donut, cumulative, euro };
})();
