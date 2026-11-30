# ChargeFleet

A checked list of truck charging hubs in the United States: places built for medium- and heavy-duty trucks
where trucks from more than one fleet can charge. Each hub is read from its operator's own page or
announcement, and carries its sources and the date it was checked. Where an operator gives no chargers or
expected date for a hub not yet open, a reviewed station record from the U.S. Department of Energy's
[Alternative Fuels Data Center](https://afdc.energy.gov/stations) fills it in, marked as the record's.

## How the list is built

The researched records live in `data/hubs/research/`, each with its source URL, publisher, date read and the
words that support it. Two scripts turn them into `data/hubs/hubs.json`, the list the site serves:

```bash
npm run hubs:geocode   # once, when records gain street addresses: U.S. Census Bureau geocoder
npm run hubs:checks    # fold the checkers' reviews and the hand decisions (names too) into review.json
npm run hubs           # normalize, dedupe, place and validate, then write data/hubs/hubs.json
```

`/method` on the site explains what counts as a hub and how each one is checked. To correct a hub, open an
issue with a link to the source.

## Run it

```bash
npm install
npm run dev
```

The repository includes the hub list and a snapshot of the federal station data, so no API key is needed to
run or build the site. Before committing: `npm run typecheck && npm run lint && npm test && npm run build`.
`AGENTS.md` describes the conventions.

## Data and credit

Hub facts come from operators' public pages and announcements and are free to use with credit to ChargeFleet.
Federal station records are public data from the U.S. Department of Energy; ChargeFleet is independent and not
affiliated with it. Built by [Jonah Berg](https://jonahberg.com).
