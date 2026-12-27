# Energy tariff finder

A free, bilingual (English and Traditional Chinese) page that ranks UK household gas and electricity tariffs by their cost over 2027, using a home's own usage. No account is needed and nothing is sold.

- Reads a PDF bill inside the browser. The bill is not uploaded or saved.
- Covers all 14 price regions of Great Britain, from the open price feeds of Octopus, Co-op, EDF, E.ON Next and Sainsbury's Energy.
- Does **not** include Outfox, So Energy, British Gas, ScottishPower, OVO or other suppliers without an open feed. They may be cheaper.

Prototype. General information, not financial advice. Not connected with any supplier.

Page: https://zvezdaivan.github.io/deadfly/energy-tariff-finder/

## How it updates

`.github/workflows/energy-prices.yml` runs every day. It reads the feeds and saves the result on the `energy-data` branch, so the main branch stays free of daily commits. The page loads the newest prices from that branch and falls back to the `tariffs.json` beside it.

- If a feed fails, the previous prices and their date are kept.
- A fixed rate that jumps by more than 20% on the same version is held back.
- Withdrawn tariffs are removed.
- Warnings appear in the run summary under the Actions tab.

## What needs doing by hand

- **Every quarter:** update the price cap table in `data/base.json` from Ofgem. The run warns when it no longer matches.
- **Service scores:** Citizens Advice publishes new ones every three months. They are in `data/base.json`.
- **Before 2028:** the page costs January to December 2027, so the year and forecasts need updating.

## Run it yourself

Needs Node 20 or later. There are no packages to install. From this folder:

    node scripts/update.mjs
    python3 -m http.server
