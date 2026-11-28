# Freight corridor data: sources and how the files were made

Built by `scripts/build-corridors.ts` on November 27, 2026
(`PATH=/opt/homebrew/bin:$PATH npx tsx scripts/build-corridors.ts --cache <dir>`). Downloads go to the cache
directory, outside the repo; pages read only the four committed JSON files here. Nothing is fetched at build or
request time.

## Sources

### National Highway Freight Network (NHFN)

- Service: `https://services.arcgis.com/xOi1kZaI0eWDREZv/arcgis/rest/services/NTAD_National_Highway_Freight_Network/FeatureServer/0`
  (Bureau of Transportation Statistics, National Transportation Atlas Database).
- Version: records carry `VERSION` 2023.02.08 and 2023.03.10 (compiled January 27, 2023); the service reports its
  data last edited May 13, 2026. 12,989 segments, WGS84.
- Fetched in pages of 2,000 ordered by `OBJECTID`, with `maxAllowableOffset=0.0002` (about 20 m) and 5-decimal
  coordinates. Each page is checked for its expected record count, and the build asserts 12,989 unique ids.
- Acknowledgment: **Federal Highway Administration (FHWA) and the Bureau of Transportation Statistics (BTS).**

### National Zero-Emission Freight Corridor Strategy GIS files

- `https://driveelectric.gov/files/zef-gis-files.zip` (40.6 MB, 12 nested shapefile zips), published with the
  strategy (March 2024).
- Strategy figures checked against the PDF at `https://driveelectric.gov/files/zef-corridor-strategy.pdf`, Table 1:
  12,000 / 19,000 / 37,000 / 49,000 corridor miles (23 / 36 / 72 / 94% of the NHFN) for 2024–2027 / 2027–2030 /
  2030–2035 / 2035–2040.
- Acknowledgment: **Joint Office of Energy and Transportation, National Zero-Emission Freight Corridor Strategy
  (2024).**

### FHWA Interstate route log, Table 1 (main routes), "as of January 2026"

- `https://www.fhwa.dot.gov/planning/national_highway_system/interstate_highway_system/routefinder/table01.cfm`.
  The live page returned a server error on November 27, 2026, so the build read the Internet Archive's copy of
  November 18, 2026 (`https://web.archive.org/web/2026id_/<that URL>`). Used only to check route lengths and to
  choose which road a route follows where it shares one.

### U.S. Census Bureau places

- Population: `https://www2.census.gov/programs-surveys/popest/datasets/2020-2024/cities/totals/sub-est2024.csv`
  (Vintage 2024 estimates, incorporated places).
- Locations: `https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2024_Gazetteer/2024_Gaz_place_national.zip`
  (internal points and land area, all places including CDPs).
- Used for city ticks on the strip maps (places of 50,000 or more), route-end labels and hub-area names.

## Files

| File | What it holds |
| --- | --- |
| `interstates.json` | 25 interstate centrelines (`[lng, lat, mile]`), state runs, stretches carried on other routes' roads, cities, and the length reconciliation below. |
| `zef-corridors.json` | Corridor lines by the first phase that includes them, and per-phase miles. |
| `zef-hubs.json` | Hub areas per federal hub file (Phases 1 and 2 share one), outer ring then holes. |
| `zef-ports.json` | The principal ports in the Phase 1–2 facilities file. |

Coordinates are rounded to 4 decimals (about 11 m) and simplified with Douglas-Peucker at 0.002° (about 0.14 mi),
far inside the 5-mile proximity test. Route mile values are measured on the 20 m source geometry before
simplification, so simplifying does not shorten a route. Total size about 308 KB gzipped.

## How the interstates were assembled

1. Take the route's own NHFN segments (`SIGN1`, e.g. `I10`). I-76 and I-84 are each two separate interstates under
   one number; they are split by state (`i-76-west` CO–NE, `i-76-east` OH–NJ, `i-84-west` OR–UT, `i-84-east` PA–MA)
   and never joined.
2. Join segment ends within 0.05 mi into a graph; each connected piece becomes its longest path (spurs and second
   carriageways are left off). Short pieces lying alongside a longer one (for example the New Jersey Turnpike's twin
   spurs on I-95) are left off too.
3. Order the pieces from the west end (even numbers) or south end (odd numbers) by cheapest insertion.
4. Bridge each hole between pieces: up to 0.5 mi, a straight seam; longer, the shortest path over other
   interstates' segments (trying first the routes FHWA's route log lists as overlaps for this one, so I-35 follows
   I-35E through Dallas and St. Paul as FHWA counts it), accepted if no longer than 1.5 times the straight distance
   plus 3 mi. Ends may hop up to 3 mi onto that road; a hop longer than 0.5 mi is marked as a straight join. With no
   road, a straight join up to 25 mi is marked; longer is a build error.
5. Measure cumulative miles along the full-detail line. Pages place nothing on a straight join.

States are read from `STATE_CODE` (the `ST_NAME` field has typos such as "Hwaii").

### Length reconciliation (miles)

"Own" is the route's own segments on the centreline, measured on their geometry; "LENGTH" sums the NHFN `LENGTH`
field over all the route's own segments. FHWA's "Total Miles" counts shared road under one number and lists overlaps
separately; the NHFN does not always file shared road under the same number FHWA does, so the centreline should match
one of the two FHWA readings, not always the same one.

| Route | Centreline | Own | LENGTH | FHWA total | FHWA total + overlaps | Carried on other roads |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| I-5 | 1,380.8 | 1,380.8 | 1,381.4 | 1,381.4 | 1,381.4 | none |
| I-10 | 2,455.6 | 2,451.2 | 2,454.8 | 2,457.6 | 2,460.0 | I-5 1.6, I-35 2.5 |
| I-15 | 1,432.6 | 1,432.6 | 1,433.2 | 1,438.6 | 1,485.5 | none |
| I-20 | 1,535.7 | 1,533.7 | 1,536.4 | 1,409.8 | 1,590.0 | I-55 1.6 |
| I-25 | 1,061.3 | 1,061.3 | 1,060.9 | 1,060.6 | 1,060.6 | none |
| I-30 | 366.1 | 366.1 | 366.6 | 367.3 | 367.3 | none |
| I-35 | 1,569.1 | 1,428.2 | 1,427.4 | 1,494.5 | 1,659.8 | I-35E 96.8 and 39.4, I-29 4.4 |
| I-40 | 2,549.0 | 2,546.3 | 2,551.3 | 2,552.9 | 2,583.0 | I-35 0.9, I-24 1.7 |
| I-44 | 636.9 | 631.0 | 631.7 | 626.3 | 631.6 | I-35 4.4, I-55 1.4 |
| I-45 | 285.1 | 285.1 | 284.8 | 285.0 | 285.0 | none |
| I-55 | 944.9 | 932.4 | 931.6 | 940.1 | 984.9 | I-69 9.3, I-40 2.7 |
| I-65 | 888.2 | 886.1 | 885.5 | 885.0 | 890.7 | I-40 2.1 |
| I-70 | 2,168.3 | 2,058.1 | 2,063.3 | 2,061.2 | 2,178.4 | I-76 87.5, I-55 18.4, I-35 1.2, I-65 1.4 |
| I-75 | 1,783.8 | 1,748.5 | 1,747.9 | 1,693.5 | 1,741.0 | I-40 16.9, I-71 18.3 |
| I-76 (CO, NE) | 186.3 | 186.3 | 186.6 | 186.9 | 186.9 | none |
| I-76 (OH to NJ) | 435.3 | 435.0 | 436.2 | 436.1 | 523.4 | none |
| I-77 | 614.7 | 602.4 | 602.8 | 606.8 | 679.5 | I-81 8.5, I-76 3.2 |
| I-80 | 2,900.1 | 2,879.2 | 2,886.1 | 2,891.6 | 3,214.4 | I-15 3.2, I-29 3.0, I-35 14.3 |
| I-81 | 853.3 | 853.3 | 854.2 | 781.3 | 820.5 | none |
| I-84 (OR to UT) | 769.7 | 730.2 | 731.8 | 733.1 | 769.0 | I-15 39.5 |
| I-84 (PA to MA) | 231.4 | 231.2 | 231.8 | 232.4 | 232.4 | none |
| I-85 | 669.3 | 627.9 | 628.5 | 631.3 | 640.5 | I-285 1.5, I-75 8.3, I-40 31.6 |
| I-90 | 3,078.8 | 2,698.0 | 2,705.1 | 2,706.0 | 3,115.7 | I-15 8.0, I-39 78.7, I-94 15.3, I-80 277.6 |
| I-94 | 1,604.8 | 1,486.8 | 1,491.4 | 1,441.8 | 1,595.7 | I-694 1.3, I-90 92.2, I-43 5.8, I-80 18.4 |
| I-95 | 1,893.2 | 1,888.1 | 1,900.1 | 1,904.6 | 1,904.6 | I-495 1.6, I-276 3.5 |

Straight joins (no mapped road): I-70 at the Mississippi River in St. Louis (1.8 mi; the Stan Musial bridge is not
in the NHFN), near Troy, Ill. (0.6 mi) and at Breezewood, Pa. (1.1 mi); I-77 at the West Virginia–Virginia line
(0.5 mi); I-90 near Tomah, Wis. (0.6 mi); I-95 at the Capital Beltway (0.7 mi).

## Corridor phases

The Phase 4 corridor file carries all four phase flags; each segment is drawn by its first phase. Three segments
have flags that skip a phase (`1011` twice, `0101` once); they are drawn by their first set flag. The corridor files
are stored in USA Contiguous Equidistant Conic (ESRI:102005, GRS 1980) and are reprojected with Snyder's ellipsoidal
inverse (checked against NHFN vertices to the service's 5-decimal rounding). They are not cut at the same places as
the NHFN (only 6,844 of 12,951 segments pair with an NHFN record by route, state and both ends), so phase miles are
measured on the reprojected geometry:

| Phase | Years | Measured miles | Table 1 | Share of NHFN `LENGTH` total (52,065 mi) |
| --- | --- | ---: | ---: | ---: |
| 1 | 2024–2027 | 12,039 | 12,000 (23%) | 23.1% |
| 2 | 2027–2030 | 18,786 | 19,000 (36%) | 36.1% |
| 3 | 2030–2035 | 37,079 | 37,000 (72%) | 71.2% |
| 4 | 2035–2040 | 48,547 | 49,000 (94%) | 93.2% |

Phase 4 covers 94% of the network by design, which is why it sits below the NHFN total.

Hubs: one multipolygon per file. Outer rings are hub areas; holes are assigned to the outer ring that contains them
and excluded from containment tests. Phases 1 and 2 share an identical file of 15 areas; the Phase 3 file has 13
(several Phase 1–2 areas merge into one eastern region); the Phase 4 file has 4 (the contiguous states as one area,
Alaska, Hawaii and Puerto Rico). Areas are named after the two most populous Census places inside them.

Ports: the Phase 1–2 facilities file has 23 rows of `TYPE` `Principal_Ports`; three repeat a port with no geometry
(Los Angeles, Long Beach, Houston), leaving 20.
