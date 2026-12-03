// Country list of the Lieferländer tab, grouped as the price table and the map legend: Deutschland, Österreich and
// Großbritannien (their own price rows) first, then the 25 „Übrige EU-Länder“ that the table's link counts.
// Alphabetical inside each group, top → bottom per column; hover / focus shows the country on the map.
// Flags: flag-icons 7.2.3 (MIT, assets/flags/LICENSE-flag-icons.txt), one set for all 28 so they look identical.
// Used by build-europe-map.mjs; zones = [{ code, nm, zone, time, cost, note }], sorted by name.

// soft hyphens for the longest names, so a narrow column breaks them cleanly (Chrome on Windows has no German hyphenation)
const SHY = { Großbritannien: 'Groß&shy;britannien', Griechenland: 'Griechen&shy;land', Niederlande: 'Nieder&shy;lande' };
const GROUPS = [
  { zone: 'a', title: 'Deutschland, Österreich' },
  { zone: 'c', title: 'Großbritannien' },
  { zone: 'b', title: 'Übrige EU-Länder', count: true },
];

const item = (z) => `<li><button class="zv-country-btn" type="button" data-code="${z.code}"><img class="zv-list-flag" src="assets/flags/${z.code.toLowerCase()}.svg" width="24" height="18" alt=""><span>${SHY[z.nm] || z.nm}</span><span class="sr-only">: Lieferzeit ${z.time}, Versand ${z.cost}${z.note ? ', ' + z.note : ''}</span></button></li>`;

export const countryList = (zones) => GROUPS.map(({ zone, title, count }) => {
  const list = zones.filter((z) => z.zone === zone);
  return `<div class="zv-cgroup zv-cgroup--${zone}">
<h3 class="zv-cgroup__title"><span class="zv-legend__sw zv-legend__sw--${zone}" aria-hidden="true"></span>${title}${count ? ` · ${list.length}` : ''}</h3>
<ul class="zv-countries">
${list.map(item).join('\n')}
</ul>
</div>`;
}).join('\n');
