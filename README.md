# Hammersmith & Fulham Bird Arrivals and Departures

A free, static monthly board for seasonal bird movements and eBird reports from hotspots and other mapped locations in the London Borough of Hammersmith & Fulham.

## GitHub Pages setup

1. Create a GitHub repository and push this project to its `main` branch.
2. In **Settings → Pages**, choose **GitHub Actions** as the build and deployment source.
3. In **Settings → Secrets and variables → Actions**, add repository secret `EBIRD_API_KEY` with the personal key from eBird.
4. Run **Update eBird observations** once from the Actions tab. The Pages workflow deploys on pushes to `main`; the updater runs daily at 05:23 UTC and can also be started manually.

For free GitHub Pages on GitHub Free, the repository needs to be public. Do not commit the eBird key. The updater uses it only in the Actions runner and writes filtered public observations to `dist/data/observations.json`.

## Data and limits

- The updater fetches non-provisional reports from eBird hotspot feeds and the recent nearby geospatial feed, then checks observation coordinates against the Hammersmith & Fulham borough polygon from Planning Data. Nearby results at known borough hotspots are excluded from the additional location set so the board can label the two kinds of reports separately. Private locations are omitted.
- The feed is updated daily. Hotspot queries cover the most recent 30 days; eBird's nearby feed returns recent records (the latest observation per species in the search area), not every checklist. Daily runs retain accepted records so reports stay available by month and year.
- Only this small, curated set is included: Sand Martin, Swallow, House Martin, Common Swift, Common Whitethroat, Redwing, Fieldfare, Brambling and Siskin. This reduces rarity/passage noise but does not certify breeding or exclude every bird that may have been flying over. eBird hotspot reports are evidence of reports at a mapped location, not proof of first arrival, residence, breeding or departure.
- eBird does not provide a borough migration calendar from its regional summaries. Expected dates in the page are provisional seasonal guidance, not live predictions. Actual eBird reports are shown for the selected month and year.
- If Actions stop for more than 30 days, some observations can fall outside the API window before they are archived. Run the workflow regularly.

## Expected board seasonality

Seasonality is a downstream output of the public-layer build. The existing DuckDB step must first create `birds_hf_public.csv` from `hf_ebird_records_final.csv` and apply `excluded_taxa.csv`. Immediately after that step, add this command to `refresh.sh`:

```sh
npm run build:seasonality -- /path/to/hf_ebird_records_final.csv /path/to/birds_hf_public.csv
```

The public-layer CSV determines the seasonality species universe and expected row count on every build. The generator rejects blank or duplicate common names, filters the full observation archive to that set, and the validator requires exact species-set equality. There is no fixed species-count setting. Raw eBird source records should stay out of the public site and repository; only the derived calendar and audit outputs belong in `dist/data`.

The calendar includes the modal arrival/departure month, its frequency, and the number of completed years contributing timing evidence. It also emits validation, audit, and change-history CSVs. Timing excludes the current incomplete year; earliest/latest occurrence months include it. Residents, low-evidence species, and irregular species have no board timing.

## BirdWeather acoustic detections

A separate public BirdWeather feed is refreshed daily by the same GitHub Actions workflow. It requests BirdNET detections from the last 24 hours at confidence 0.70 or higher, then checks detection coordinates against the exact Hammersmith & Fulham boundary before writing `dist/data/birdweather.json`. No BirdWeather key is required. The page labels these as automated audio detections: they are not human-verified sightings, proof of species presence, or counts of individual birds. Individual detection coordinates remain private. The local hotspot map includes approximate locations (rounded to 0.01 degrees) of contributing public fixed stations only when BirdWeather explicitly reports location privacy disabled and the station and detection coordinates are both inside the borough. Out-of-borough, private, portable, and unverifiable station locations are omitted from both the local feed and station map. The detection list displays station, timestamp and model confidence.

## Recorded species: eBird archive

This is an explicit source switch from NBN Atlas to eBird archive aggregates, not a display-only change. The 133 public-layer entries include two hybrids; the displayed entry count is not a strict species count. Membership changes and provenance are detailed in `docs/recorded-species-source-switch-review.md`.

The Recorded species panel uses `dist/data/ebird-history.json`, generated from the validated `birds_hf_public.csv` and matching borough eBird archive. It publishes only species names, scientific names, archive record counts and the latest observation date per species. Dates mean **last recorded in the supplied archive**, not the latest sighting anywhere in the borough. The recent API feed remains separate; it does not automatically refresh these historical aggregates. Missing records do not establish absence.

Regenerate manually after obtaining updated, validated inputs:

```sh
python3 scripts/import-ebird-history.py /private/path/birds_hf_public.csv /private/path/hf_ebird_records_final.csv dist/data/ebird-history.json
```

The exporter checks public-layer uniqueness and reconciles each species' count and date range against the archive. Keep raw source data, observers, checklist IDs and coordinates private. This display change does not adopt API archive ingestion or alter the Expected board pipeline. The legacy NBN importer and credited JSON remain available in the repository, but the Recorded species panel no longer uses them.

## Bird Rankings (feature candidate)

The Historical category includes five archive-derived ranking views. Generation,
coverage, privacy limits and the explicit downstream managed-refresh command are
documented in [the Bird Rankings review](docs/bird-rankings-review.md).
`npm run build:archive-boards` prepares a new private review bundle; it never
publishes. Daily API updates remain separate. Historical hotspot rankings are
deferred pending location validation. ADR-001 remains operational; ADR-002 is
not adopted by this feature.

## Local validation

```sh
node --check scripts/update-ebird.mjs
```

No API key is needed to preview the static page. The empty feed is deliberate; no sightings are fabricated.

## Evidence-led public interface

The home page lists the latest available human-reported observations, with the
actual observation date and the latest report locations. The period board
allows today, this week and the last 30 days. Feed refresh time is separate from
observation time. Historical monthly reporting is shown as twelve observed
counts and the number of years with records for each taxon, never as an arrival
or departure forecast. The old source calculations and validation history are
retained, but the prediction boards are retired from the public interface.

The BirdWeather table groups repeated detections by taxon and displays last
detection, recorder, detection count and model-score range. Identifications
with no matching or at most two matching historical archive records are flagged
for verification rather than presented as rare sightings; all acoustic
identifications remain unverified. The public reporting rankings are restricted
to most and least recorded, not population trends. Borough species cards and
the local guide use the borough observation feed; the WWT comparison data
remains separate.

The main navigation is a single five-section menu: Overview, Sightings, Map,
BirdWeather and Explore. On small screens it stays at the bottom with space
for the device safe area; desktop users have a sticky horizontal menu.
Explore contains Species guide, Seasonal records and Rankings. Contributors,
Sources and TV mode are in the More menu. Only the selected view is shown;
the older panel links remain compatible, and back/forward navigation restores
the selected section. Existing map hotspot and ranking details remain usable
within their own views.

The public map keeps every verified eBird hotspot whose mapped point is inside
the borough, including locations without a report in the past 30 days. Only
recent or explicitly required hotspots are queried for recent observations,
so inactive directory entries add no unnecessary observation requests. The map
distinguishes active reports, no reports in the selected period, district or
river-reach markers, and restricted or check-access sites. Last eBird report
dates are directory metadata, not evidence of continuous bird presence.

Community activity is displayed as aggregate reporting counts, not per-person
rankings. A private archive calculation also publishes broad historical reporting bands
with at least five contributors per band. Individual ranks, exact per-person counts and
observer identifiers are never included in this derived summary. Observer names and other observer identity fields are excluded from
current public feeds and future refreshes. Checklist counts describe represented
checklists, not distinct contributors. Names are removed without changing the
validated bird observation dates, taxa, locations or counts.

### Optional habitat map

The map has a locally hosted, opt-in habitat overlay from Natural England's
[Living England 2022–23](https://www.data.gov.uk/dataset/3a87c13c-1303-4452-9da4-5bb0ce84667f/living-england-2022-23)
dataset (Zone 10, feature service in the metadata). It includes woodland,
grassland, scrub and water only where the source reliability is medium or above;
high and very high are grouped and displayed more strongly. These are broad
satellite-derived classifications, not surveyed bird locations, public-access
boundaries, or an exhaustive borough habitat inventory. Full source credits and
license are in `dist/data/habitat-overlay.json`.

To reproduce, query the Zone 10 service `/query` using the official Planning Data
borough envelope, `where=Relblty IN ('Medium','High','Very High') AND Prmry_H IN
('Broadleaved, Mixed and Yew Woodland','Improved and Semi-Improved Grassland',
'Unimproved Grassland','Scrub','Fen, Marsh and Swamp','Water')`, with GeoJSON
geometry in EPSG:4326 and fields OBJECTID, Prmry_H and Relblty. Page through
all results ordered by OBJECTID; then run
`python scripts/build-habitat-overlay.py source.geojson borough.geojson` with
Shapely installed. The generated static SVG is clipped to the authoritative
borough polygon before projection. No runtime GIS service, AI credits, or
additional recurring job is required.
