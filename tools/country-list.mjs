// Country list of the Lieferländer tab, grouped as the price table and the map legend: Deutschland, Österreich and
// Großbritannien (their own price rows) first, then the 25 „Übrige EU-Länder“ that the table's link counts.
// Alphabetical inside each group, top → bottom per column; hover / focus shows the country on the map.
// Each column is its own list: the white cards of the tab (Deutschland | Österreich | Großbritannien, then the EU
// countries in three cards), so the cards of both rows line up.
// Flags: flag-icons 7.2.3 (MIT, assets/flags/LICENSE-flag-icons.txt), one set for all 28 so they look identical.
// Used by build-europe-map.mjs; zones = [{ code, nm, zone, time, cost, note, shop }], sorted by name. The hidden text of
// each button repeats what the map tooltip says (time, cost, free-shipping note, own Metzler shop) for screen readers.

// soft hyphens for the longest names, so a narrow column breaks them cleanly (Chrome on Windows has no German hyphenation)
const SHY = { Großbritannien: 'Groß&shy;britannien', Griechenland: 'Griechen&shy;land', Niederlande: 'Nieder&shy;lande' };
const GROUPS = [
  { zone: 'a', title: 'Deutschland, Österreich', cols: 2 },
  { zone: 'c', title: 'Großbritannien', cols: 1 },
  { zone: 'b', title: 'Übrige EU-Länder', count: true, cols: 3 },
];

const item = (z) => `<li><button class="zv-country-btn" type="button" data-code="${z.code}"><img class="zv-list-flag" src="assets/flags/${z.code.toLowerCase()}.svg" width="24" height="18" alt=""><span>${SHY[z.nm] || z.nm}</span><span class="sr-only">: Lieferzeit ${z.time}, Versand ${z.cost}${z.note ? ', ' + z.note : ''}${z.shop ? ', ' + z.shop : ''}</span></button></li>`;
const columns = (list, n) => { const per = Math.ceil(list.length / n); return Array.from({ length: n }, (_, i) => list.slice(i * per, (i + 1) * per)); };

export const countryList = (zones) => GROUPS.map(({ zone, title, count, cols }) => {
  const list = zones.filter((z) => z.zone === zone);
  // --rows: the length of the longest column, so a shorter last column keeps its rows on the lines of the others
  return `<div class="zv-cgroup zv-cgroup--${zone}">
<h3 class="zv-cgroup__title"><span class="zv-legend__sw zv-legend__sw--${zone}" aria-hidden="true"></span>${title}${count ? ` · ${list.length}` : ''}</h3>
<div class="zv-ccols" style="--rows: ${Math.ceil(list.length / cols)}">
${columns(list, cols).map((col) => `<ul class="zv-countries">\n${col.map(item).join('\n')}\n</ul>`).join('\n')}
</div>
</div>`;
}).join('\n');
