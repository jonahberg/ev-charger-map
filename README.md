# ChargeFleet

[ChargeFleet](https://chargefleet.vercel.app) tracks U.S. charging hubs built for medium- and heavy-duty
trucks from more than one fleet. Compare up to three hubs, check charging gaps along an interstate or
download the records that match your filters.

Each hub links to its sources and shows when the record was reviewed. **Confirmed** means a current
operator or host source supports the status. **Reported** means other published sources support it.
The directory tracks openings. For availability, pricing and reservations, check with the operator.

- [Explore California hubs with MCS and operator or host confirmation](https://chargefleet.vercel.app/?state=CA&mcs=1&confirmed=1)
- [Check I-5](https://chargefleet.vercel.app/routes/i-5)
- [Download CSV, JSON or GeoJSON and read the API guide](https://chargefleet.vercel.app/download)

A reviewed station record from the U.S. Department of Energy’s
[Alternative Fuels Data Center](https://afdc.energy.gov/stations) can supply a missing charger count or
opening estimate for a planned hub. ChargeFleet labels those figures and drops expired federal estimates.
Passing an estimated date never changes the status to open.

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

The directory cites operators, hosts, public records and reporting. Credit ChargeFleet when reusing the data.
Federal station records are public data from the U.S. Department of Energy; ChargeFleet is independent and not
affiliated with it. Built by [Jonah Berg](https://jonahberg.com).
