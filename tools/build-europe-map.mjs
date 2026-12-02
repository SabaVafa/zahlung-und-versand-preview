// Builds the static delivery map (inline SVG) for index.html from Natural Earth 1:50m country shapes.
// Data: world-atlas@2.0.2 countries-50m.json (TopoJSON, public domain Natural Earth).
// Usage: node tools/build-europe-map.mjs <countries-50m.json> <index.html>
// Writes the SVG between <!-- europe-map:start --> and <!-- europe-map:end --> in the page.
import { readFileSync, writeFileSync } from 'node:fs';

const [dataPath, htmlPath] = process.argv.slice(2);
if (!dataPath || !htmlPath) { console.error('Usage: node build-europe-map.mjs <countries-50m.json> <index.html>'); process.exit(1); }

// ── Delivery zones (live page /zahlung-und-versand, 02.12.2026) ──
const DELIVERY = {
  // ISO 3166-1 numeric → [code, German name, zone, delivery time, cost, note]
  276: ['DE', 'Deutschland', 'a', '1–3 Werktage', '4,95 €', 'gratis ab 99,00 €'],
  40:  ['AT', 'Österreich', 'a', '2–4 Werktage', '4,95 €', 'gratis ab 99,00 €'],
  826: ['GB', 'Großbritannien', 'c', '3–5 Werktage', '19,90 €'],
  56: ['BE', 'Belgien'], 100: ['BG', 'Bulgarien'], 208: ['DK', 'Dänemark'], 233: ['EE', 'Estland'], 246: ['FI', 'Finnland'],
  250: ['FR', 'Frankreich'], 300: ['GR', 'Griechenland'], 372: ['IE', 'Irland'], 380: ['IT', 'Italien'], 191: ['HR', 'Kroatien'],
  428: ['LV', 'Lettland'], 440: ['LT', 'Litauen'], 442: ['LU', 'Luxemburg'], 470: ['MT', 'Malta'], 528: ['NL', 'Niederlande'],
  616: ['PL', 'Polen'], 620: ['PT', 'Portugal'], 642: ['RO', 'Rumänien'], 752: ['SE', 'Schweden'], 703: ['SK', 'Slowakei'],
  705: ['SI', 'Slowenien'], 724: ['ES', 'Spanien'], 203: ['CZ', 'Tschechien'], 348: ['HU', 'Ungarn'], 196: ['CY', 'Zypern'],
};
for (const v of Object.values(DELIVERY)) if (v.length === 2) v.push('b', '3–5 Werktage', '9,90 €');

// European neighbours outside the delivery area: hover says „Keine Lieferung“ (the live list is exhaustive)
const NEIGHBOURS = {
  756: 'Schweiz', 578: 'Norwegen', 352: 'Island', 438: 'Liechtenstein', 20: 'Andorra', 492: 'Monaco', 674: 'San Marino',
  688: 'Serbien', 70: 'Bosnien und Herzegowina', 499: 'Montenegro', 807: 'Nordmazedonien', 8: 'Albanien', 498: 'Moldau',
  804: 'Ukraine', 112: 'Belarus', 643: 'Russland', 792: 'Türkei',
};
const NEIGHBOUR_NAMES = { Kosovo: 'Kosovo' };

// ── TopoJSON decode ──
const topo = JSON.parse(readFileSync(dataPath, 'utf8'));
const [sx, sy] = topo.transform.scale, [tx, ty] = topo.transform.translate;
const arcsLL = topo.arcs.map((arc) => { let x = 0, y = 0; return arc.map(([dx, dy]) => { x += dx; y += dy; return [x * sx + tx, y * sy + ty]; }); });

// ── Projection: Lambert azimuthal equal-area, centre 10° E / 52° N (= ETRS89-LAEA, EPSG:3035) ──
const R = 6371, D = Math.PI / 180, lon0 = 10 * D, lat0 = 52 * D;
const project = ([lon, lat]) => {
  const l = lon * D, p = lat * D, cosc = Math.sin(lat0) * Math.sin(p) + Math.cos(lat0) * Math.cos(p) * Math.cos(l - lon0);
  const k = Math.sqrt(2 / (1 + Math.max(cosc, -0.999)));
  return [R * k * Math.cos(p) * Math.sin(l - lon0), -R * k * (Math.cos(lat0) * Math.sin(p) - Math.sin(lat0) * Math.cos(p) * Math.cos(l - lon0))];
};
const inEurope = ([lon, lat]) => lon > -40 && lon < 70 && lat > 20 && lat < 78;

// ── Geometry helpers ──
const ringsOf = (g) => (g.type === 'Polygon' ? g.arcs : g.type === 'MultiPolygon' ? g.arcs.flat() : []);
const ringLL = (idxs) => { const pts = []; idxs.forEach((i) => { const a = i < 0 ? arcsLL[~i].slice().reverse() : arcsLL[i]; a.forEach((p, j) => { if (j || !pts.length) pts.push(p); }); }); return pts; };
const area = (r) => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); return Math.abs(s / 2); };
const bboxOf = (pts) => pts.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [Infinity, Infinity, -Infinity, -Infinity]);

// Douglas–Peucker on a projected arc, per arc so shared borders stay identical between neighbours
const simplify = (pts, eps) => {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); let max = 0, idx = -1;
    const [x1, y1] = pts[a], [x2, y2] = pts[b], dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1e-9;
    const closed = Math.hypot(dx, dy) < 1e-9;   // closed arc (an island): measure from the start point
    for (let i = a + 1; i < b; i++) { const d = closed ? Math.hypot(pts[i][0] - x1, pts[i][1] - y1) : Math.abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / len; if (d > max) { max = d; idx = i; } }
    if (max > eps) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return pts.filter((_, i) => keep[i]);
};

// Sutherland–Hodgman clip of a ring against a rectangle
const clip = (ring, [x0, y0, x1, y1]) => {
  const edges = [[(p) => p[0] >= x0, (a, b) => [x0, a[1] + (b[1] - a[1]) * (x0 - a[0]) / (b[0] - a[0])]],
    [(p) => p[0] <= x1, (a, b) => [x1, a[1] + (b[1] - a[1]) * (x1 - a[0]) / (b[0] - a[0])]],
    [(p) => p[1] >= y0, (a, b) => [a[0] + (b[0] - a[0]) * (y0 - a[1]) / (b[1] - a[1]), y0]],
    [(p) => p[1] <= y1, (a, b) => [a[0] + (b[0] - a[0]) * (y1 - a[1]) / (b[1] - a[1]), y1]]];
  let out = ring;
  for (const [inside, cut] of edges) {
    const inp = out; out = [];
    for (let i = 0; i < inp.length; i++) {
      const cur = inp[i], prev = inp[(i + inp.length - 1) % inp.length];
      if (inside(cur)) { if (!inside(prev)) out.push(cut(prev, cur)); out.push(cur); } else if (inside(prev)) out.push(cut(prev, cur));
    }
    if (!out.length) break;
  }
  return out;
};

// ── 1 · Frame: bounds of the delivery countries (mainland Europe + islands, no overseas territories) ──
const geoms = topo.objects.countries.geometries;
const delivered = geoms.filter((g) => DELIVERY[+g.id]);
let frame = [Infinity, Infinity, -Infinity, -Infinity];
for (const g of delivered) for (const r of ringsOf(g)) {
  const ll = ringLL(r); if (!ll.every(([lon, lat]) => lon > -12 && lon < 36 && lat > 33 && lat < 72)) continue;
  const b = bboxOf(ll.map(project)); frame = [Math.min(frame[0], b[0]), Math.min(frame[1], b[1]), Math.max(frame[2], b[2]), Math.max(frame[3], b[3])];
}
const padX = (frame[2] - frame[0]) * 0.035, padY = (frame[3] - frame[1]) * 0.03;
frame = [frame[0] - padX, frame[1] - padY, frame[2] + padX, frame[3] + padY];
const W = 1000, scale = W / (frame[2] - frame[0]), H = Math.round((frame[3] - frame[1]) * scale);
const toView = ([x, y]) => [(x - frame[0]) * scale, (y - frame[1]) * scale];
// land is drawn far past the frame on every side, so the pale neighbours always run to the panel edges, never a cut
const view = [-W * 0.7, -H * 0.45, W * 1.7, H * 1.5];

// ── 2 · Project + simplify every arc once ──
// full detail for borders of delivery countries, coarser lines for the surrounding land
const fine = new Set(delivered.flatMap((g) => ringsOf(g).flat().map((i) => (i < 0 ? ~i : i))));
const arcCache = new Map();
const arcView = (i) => { if (!arcCache.has(i)) arcCache.set(i, simplify(arcsLL[i].map((p) => toView(project(p))), fine.has(i) ? 0.45 : 1.6)); return arcCache.get(i); };
const ringView = (idxs) => { const pts = []; idxs.forEach((i) => { const a = i < 0 ? arcView(~i).slice().reverse() : arcView(i); a.forEach((p, j) => { if (j || !pts.length) pts.push(p); }); }); return pts; };
const f = (n) => (Math.round(n * 10) / 10).toString();
const pathOf = (rings) => rings.map((r) => 'M' + r.map(([x, y]) => f(x) + ' ' + f(y)).join('L') + 'Z').join('');

// ── 3 · Countries in the frame ──
const out = { zones: [], land: [], marks: [] };
const areas = [];   // every country's rings, for the dot raster (delivery countries first)
for (const g of geoms) {
  const id = +g.id, del = DELIVERY[id], name = del?.[1] || NEIGHBOURS[id] || NEIGHBOUR_NAMES[g.properties?.name];
  let rings = [];
  for (const r of ringsOf(g)) {
    if (!ringLL(r).some(inEurope)) continue;
    // delivery colours only where delivery is stated: no Canaries, Madeira, Azores or overseas territories
    if (del && !ringLL(r).every(([lon, lat]) => lon > -12 && lon < 36 && lat > 33 && lat < 72)) continue;
    const c = clip(ringView(r), view);
    if (c.length >= 3) rings.push(c);
  }
  // drop specks (tiny islands); a tiny delivery country keeps its main islands (Malta + Gozo)
  const maxA = Math.max(0, ...rings.map(area));
  rings = rings.filter((c) => area(c) >= 1.2 || (del && area(c) >= 0.3 * maxA));
  if (!rings.length) continue;
  const d = pathOf(rings);
  areas[del ? 'unshift' : 'push']({ code: del?.[0], zone: del?.[2], rings, bbox: bboxOf(rings.flat()) });
  if (del) {
    const [code, nm, zone, time, cost, note] = del;
    out.zones.push({ nm, code, zone, d, time, cost, note, bbox: bboxOf(rings.flat()) });
  } else {
    out.land.push(`<path class="zv-c"${name ? ` data-name="${name}"` : ''} d="${d}"/>`);
  }
}

const TINY = 22;   // viewBox units (~11 px on a desktop map): smaller countries get a larger invisible tap target
// The map shapes carry data only (mouse + touch); keyboard and screen readers use the country list below
out.zones.sort((x, y) => x.nm.localeCompare(y.nm, 'de'));
const zonePaths = out.zones.map((z) => {
  const [x0, y0, x1, y1] = z.bbox, tiny = Math.max(x1 - x0, y1 - y0) < TINY;
  const attrs = `data-code="${z.code}" data-zone="${z.zone}" data-name="${z.nm}" data-time="${z.time}" data-cost="${z.cost}"${z.note ? ` data-note="${z.note}"` : ''}`;
  if (!tiny) return `<path id="zv-c-${z.code}" class="zv-c zv-c--${z.zone} zv-c--on" ${attrs} d="${z.d}"/>`;
  const cx = f((x0 + x1) / 2), cy = f((y0 + y1) / 2);
  out.marks.push(`<g id="zv-c-${z.code}" class="zv-mark zv-c--${z.zone} zv-c--on" ${attrs}><circle class="zv-mark__hit" cx="${cx}" cy="${cy}" r="14"/></g>`);
  return `<path class="zv-c zv-c--${z.zone}" data-code="${z.code}" data-zone="${z.zone}" d="${z.d}"/>`;
});

// ── 4 · Dot raster (the Warum-Metzler map style): every grid cell whose centre lies in a country becomes one whole dot.
// Dots are horizontal runs drawn with a zero-length dash + round caps; one path per delivery country (its zone colour)
// and one path for all other land, pale and everywhere (as on the Warum-Metzler map). The country shapes stay as invisible
// hover / tap targets on top, so tooltips, the table, the legend and the country list keep working.
const S = 18;   // dot pitch in viewBox units (~5 px on a desktop map)
const contains = (rings, x, y) => { let c = false; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const cells = new Map();   // "i,j" → 'land' or a country code
const keyAt = (x, y) => {
  for (const ar of areas) {
    const [x0, y0, x1, y1] = ar.bbox;
    if (x >= x0 && x <= x1 && y >= y0 && y <= y1 && contains(ar.rings, x, y)) return ar.code || 'land';
  }
  return null;
};
const I0 = Math.floor(view[0] / S), I1 = Math.ceil(view[2] / S), J0 = Math.floor(view[1] / S), J1 = Math.ceil(view[3] / S);
for (let j = J0; j < J1; j++) for (let i = I0; i < I1; i++) { const k = keyAt((i + 0.5) * S, (j + 0.5) * S); if (k) cells.set(i + ',' + j, k); }

// Small delivery countries (Cyprus, Malta, Luxembourg …): one lone dot reads as a stray, so a country with fewer than
// MIN dots also takes the free cells it touches (5 × 5 samples per cell), then the free cells nearest its centre.
// Free = sea or land we do not deliver to; a neighbouring delivery country keeps its cells.
const MIN = 4;
const free = (k) => !cells.has(k) || cells.get(k) === 'land';
const countOf = (code) => { let n = 0; for (const v of cells.values()) if (v === code) n++; return n; };
for (const ar of areas.filter((x) => x.code)) {
  if (countOf(ar.code) >= MIN) continue;
  const [x0, y0, x1, y1] = ar.bbox;
  for (let j = Math.floor(y0 / S); j <= Math.floor(y1 / S); j++) for (let i = Math.floor(x0 / S); i <= Math.floor(x1 / S); i++) {
    const k = i + ',' + j;
    if (!free(k)) continue;
    let hit = false;
    for (let u = 0; u < 5 && !hit; u++) for (let v = 0; v < 5 && !hit; v++) hit = contains(ar.rings, (i + (u + 0.5) / 5) * S, (j + (v + 0.5) / 5) * S);
    if (hit) cells.set(k, ar.code);
  }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, ci = Math.floor(cx / S), cj = Math.floor(cy / S), near = [];
  for (let j = cj - 2; j <= cj + 2; j++) for (let i = ci - 2; i <= ci + 2; i++) if (free(i + ',' + j)) near.push([Math.hypot((i + 0.5) * S - cx, (j + 0.5) * S - cy), i + ',' + j]);
  near.sort((p, q) => p[0] - q[0]);
  for (let n = countOf(ar.code); n < MIN && near.length; n++) cells.set(near.shift()[1], ar.code);
}

const runs = new Map();   // key ('land' or a country code) → path data in grid units
const addRun = (key, i, j, n) => runs.set(key, (runs.get(key) || '') + `M${i} ${j}h${n}`);
for (let j = J0; j < J1; j++) {
  let cur = null, start = 0;
  for (let i = I0; i <= I1; i++) {
    const key = i < I1 ? cells.get(i + ',' + j) || null : null;
    if (key !== cur) { if (cur) addRun(cur, start, j, i - start); cur = key; start = i; }
  }
}
// grid groups: coordinates in grid units, one dot per unit
const grid = (body) => `<g transform="translate(0 ${S / 2}) scale(${S})" fill="none" stroke-dasharray="0 1" stroke-dashoffset=".5" stroke-linecap="round">${body}</g>`;
const landDots = `<g class="zv-dots zv-dots--land">${grid(`<path d="${runs.get('land') || ''}"/>`)}</g>`;
const zoneDots = grid(out.zones.filter((z) => runs.has(z.code)).map((z) => `<path class="zv-dots zv-dots--${z.zone}" data-for="${z.code}" data-zone="${z.zone}" d="${runs.get(z.code)}"/>`).join(''));

// Firmensitz (Reutlingen, 48.49° N / 9.20° E): white disc with a teal ring and core and a slow pulse, as on the Warum-Metzler map;
// its „Reutlingen“ label is HTML on top of the map (index.html), so the text stays 12 px at every map size
const [hqX, hqY] = toView(project([9.2044, 48.4914]));
const hq = `<g class="zv-hq" transform="translate(${f(hqX)} ${f(hqY)})"><circle class="zv-hq__ring" r="30"/><circle class="zv-hq__ring" r="30"/><circle class="zv-hq__pin" r="30"/><circle class="zv-hq__core" r="11"/></g>`;

const svg = `<svg class="zv-map__svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-labelledby="zv-map-title">
<title id="zv-map-title">Karte der Lieferländer: Deutschland und 27 weitere Länder Europas – alle Länder auch in der Liste „Lieferländer“</title>
<g class="zv-map__land">${out.land.join('')}</g>
<g class="zv-map__dots">${landDots}${zoneDots}</g>
<g class="zv-map__zones">${zonePaths.join('')}</g>
<g class="zv-map__marks">${out.marks.join('')}</g>
${hq}
</svg>`;

// soft hyphens for the longest names, so a narrow column breaks them cleanly (Chrome on Windows has no German hyphenation)
const SHY = { Großbritannien: 'Groß&shy;britannien', Griechenland: 'Griechen&shy;land', Niederlande: 'Nieder&shy;lande' };
// Country list from the same data: alphabetical, top → bottom per column; hover / focus shows the country on the map.
// Flags: flag-icons 7.2.3 (MIT, assets/flags/LICENSE-flag-icons.txt), one set for all 28 so they look identical
const list = out.zones.map((z) => `<li><button class="zv-country-btn" type="button" data-code="${z.code}"><img class="zv-list-flag" src="assets/flags/${z.code.toLowerCase()}.svg" width="24" height="18" alt=""><span>${SHY[z.nm] || z.nm}</span><span class="sr-only">: Lieferzeit ${z.time}, Versand ${z.cost}${z.note ? ', ' + z.note : ''}</span></button></li>`).join('\n');

let html = readFileSync(htmlPath, 'utf8');
const inject = (name, body) => {
  const start = `<!-- ${name}:start -->`, end = `<!-- ${name}:end -->`, i = html.indexOf(start), j = html.indexOf(end);
  if (i < 0 || j < 0) { console.error(`Markers ${name} not found in ${htmlPath}`); process.exit(1); }
  html = html.slice(0, i + start.length) + '\n' + body + '\n' + html.slice(j);
};
inject('europe-map', svg);
inject('country-list', list);
writeFileSync(htmlPath, html);
const dotCount = (key) => [...(runs.get(key) || '').matchAll(/h(\d+)/g)].reduce((n, m) => n + +m[1], 0);
console.log(`Map: ${W}×${H}, ${out.zones.length} delivery countries, ${out.land.length} neighbours, ${out.marks.length} markers, ${(svg.length / 1024).toFixed(0)} KB`);
console.log(`Dots (pitch ${S}): ${dotCount('land')} land, ` + out.zones.map((z) => `${z.code} ${dotCount(z.code)}`).join(', '));
