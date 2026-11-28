# ChargeFleet

Where medium- and heavy-duty trucks can fast-charge in the United States, counted every day from the U.S.
Department of Energy's [Alternative Fuels Data Center](https://afdc.energy.gov/stations) station records.

Most public fast charging in the country was built for cars. ChargeFleet separates the sites federal records
mark for trucks from the rest, shows where they are, and says plainly what the records leave out.

## Run it

```bash
npm install
npm run dev
```

The repository includes a snapshot of the station data, so no API key is needed to run or build the site.

## Checks

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## How it is built

Next.js 16, React 19, Tailwind CSS 4, [UI SDK](https://ui-sdk.dev) components and MapLibre GL JS, hosted on
Vercel. `AGENTS.md` describes the conventions.

## Data

Station records are public data from the U.S. Department of Energy. ChargeFleet is an independent project and
is not affiliated with the Department of Energy.

## Author

Built by [Jonah Berg](https://jonahberg.com).
