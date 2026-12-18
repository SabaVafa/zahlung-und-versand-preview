# Zahlung und Versand – page prototype

The redesigned „Zahlung und Versand“ page for edelstahl-tuerklingel.de: shipping costs, delivery times, delivery countries and payment methods, on one page for all countries. It is a static HTML prototype built from the Metzler Design System (UI Kit v2.96).

Preview: https://sabavafa.github.io/zahlung-und-versand-preview/

## Run it locally

No build step and no dependencies, only Node.js 18 or newer:

```bash
node tools/serve.mjs . 4317
```

Then open http://127.0.0.1:4317/.

## What is in the folder

| Path | What it is |
| --- | --- |
| `index.html` | The whole page: markup, page CSS (the `<style>` in the head) and page script (the last `<script>`) |
| `assets/flags/` | Country flags, flag-icons 7.2.3 (MIT, see `LICENSE-flag-icons.txt`) |
| `metzler/project/claude-code/` | Kit runtime from the design system: `metzler-tokens.css`, `bundle.css`, `bundle.js` and the three flag images in the price table (DE, AT, EU) |
| `tools/build-europe-map.mjs` | Generates the delivery map and the country list in `index.html` |
| `tools/country-list.mjs` | Markup of the country list (used by the generator) |
| `tools/serve.mjs` | Local static server |
| `.nojekyll` | Needed for the GitHub Pages preview |
| `.claude/launch.json` | Preview setting for Claude Code, not needed for the shop |

## Moving it into the shop

- **Header and footer:** in the prototype, `bundle.js` renders the live shop header and footer into `<div data-metzler-header>` and `<div data-metzler-footer>`. In the shop, keep the shop's own header and footer and don't bring `bundle.js` along.
- **Styles:** the page uses kit classes (`.container`, `.section`, `.breadcrumb-bar`, `.card`, `.seg-tabs`, `.btn`, `.alert` …) from `bundle.css` and the kit tokens (`var(--…)`) from `metzler-tokens.css`. Check which of them the shop theme already has; the rest has to come along. The new page CSS is the `zv-…` and `fza-…` classes in `index.html`.
- **Container queries:** the layout follows the width of `<main>` (`main { container: zv / inline-size; }`), not the window, so it also holds with very large text. If the shop wraps the content differently, put the container on the page's own wrapper. This needs Chrome/Edge 105+, Safari 16+ or Firefox 110+. View Transitions are optional; without them the payment groups switch at once.
- **Deep links:** `#lieferbedingungen` and `#zahlungsdetails` open those fold-outs (for links from the checkout or the AGB).

## Content in two places

- **Prices and delivery times** are written in `index.html` (price table, Sperrgut, Lieferbedingungen) and in `DELIVERY` in `tools/build-europe-map.mjs`, which feeds the map tooltips and the country list. Change both, then regenerate the map.
- **Payment methods per country:** each payment plate's `data-only` attribute lists the countries that offer it. The country picker is in the page script under „Payment methods by country“. Availability was read from the live checkout on 17 Dec 2026.

## Regenerating the map

The map (inline SVG) and the Lieferländer list are generated between `<!-- europe-map:start -->` / `<!-- europe-map:end -->` and `<!-- country-list:start -->` / `<!-- country-list:end -->`. Don't edit them by hand.

1. Download `countries-50m.json` from world-atlas 2.0.2 (Natural Earth, public domain): https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json
2. Run the generator:

```bash
node tools/build-europe-map.mjs countries-50m.json index.html
```

## Content rules

- 27 delivery countries: Deutschland, Österreich and 25 other EU countries. Großbritannien and the Schweiz are not delivery countries.
- Carriers: DHL and Hasenauer & Koch only.
- One page for all countries, with no country switch for the content. Only the payment methods follow the country picked.
- All prices include German VAT („inkl. gesetzlicher MwSt.“).
- The delivery times still need the shop team's confirmation.

## Tested

- Chromium (Chrome, Edge) from 260 to 2560 px wide, phones in landscape, browser zoom and large text (24 and 32 px). No horizontal scroll and no console errors.
- Built to WCAG 2.2 AA. The tabs, country field, map and FAQ were checked with the keyboard and in the browser's accessibility tree.
- Not tested yet: Safari, Firefox, real devices and real screen readers.
