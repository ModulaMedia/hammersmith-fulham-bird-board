import {requiredBoroughHotspots, isExcludedBoroughLocation, sanitizeBoroughFeed} from "../dist/borough-hotspots.mjs";

import {personalAreaReport,mergePersonalAreaRecords,wardSearchCentres} from "./personal-area-reporting.mjs";

const apiKey = process.env.EBIRD_API_KEY;
if (!apiKey) throw new Error('Set EBIRD_API_KEY in the GitHub Actions repository secrets.');

const apiRoot = 'https://api.ebird.org/v2';
const boundaryUrl = 'https://www.planning.data.gov.uk/entity/8600296.geojson';
const outputPath = new URL('../dist/data/observations.json', import.meta.url);
const explicitlyIncludedHotspotNames = new Set(['Hammersmith (LBC District)', 'Furnival Gardens', 'Furnivall Gardens', 'Hammersmith Cemetery / Magravine Cemetery', 'Magravine Cemetery']); // Keep these borough hotspots in refreshes even without a recent checklist; accept common Furnivall spellings.

async function getJson(url, headers = {}) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const response = await fetch(url, {headers, signal: AbortSignal.timeout(60000)});
    if (response.ok) return response.json();
    const message = await response.text();
    if (response.status === 429 && attempt < 4) {
      const retryAfter = Number(response.headers.get('retry-after'));
      const delay = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : Math.min(16000, 2000 * (2 ** attempt));
      console.warn(`eBird rate limit; retrying in ${Math.round(delay / 1000)} seconds.`);
      await new Promise(resolve => setTimeout(resolve, delay));
      continue;
    }
    throw new Error(`${response.status} from ${String(url).split('?')[0]}: ${message}`);
  }
  throw new Error(`Repeated rate limiting from ${String(url).split('?')[0]}.`);
}

function coordinatesFromBoundary(value) {
  const geometry = value.type === 'Feature' ? value.geometry : value.type === 'FeatureCollection' ? value.features[0]?.geometry : value;
  if (!geometry || !['Polygon', 'MultiPolygon'].includes(geometry.type)) throw new Error('Boundary response did not contain polygon geometry.');
  return geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
}

function insideRing(point, ring) {
  const [x, y] = point;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (((yi > y) !== (yj > y)) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function insidePolygon(point, polygon) {
  return insideRing(point, polygon[0]) && !polygon.slice(1).some(hole => insideRing(point, hole));
}

function inBorough(lon, lat, polygons) {
  return polygons.some(polygon => insidePolygon([lon, lat], polygon));
}

// Keep eBird common names consistent with British English on the board.
function normalizeCommonName(name, latin = '') {
  if (latin === 'Motacilla alba') return 'Pied Wagtail';
  return String(name || '').replace(/^(?:Eurasian|European)\s+/i, '').replace(/^Gray(?=\s)/i, 'Grey');
}

const polygons = coordinatesFromBoundary(await getJson(boundaryUrl));
// Discover the complete eBird directory near the borough, then keep only
// hotspots whose mapped coordinates fall inside the exact borough boundary.
// Query each hotspot's location feed so multiple checklists/reports are retained;
// the nearby geo endpoint returns only the latest report per species.
const headers = {'X-eBirdApiToken': apiKey};
const hotspotUrl = new URL(`${apiRoot}/ref/hotspot/geo`);
hotspotUrl.search = new URLSearchParams({lat: '51.49', lng: '-0.23', dist: '10', back: '30', fmt: 'json'});
const nearbyHotspots = await getJson(hotspotUrl, headers);
// Also look up configured hotspots without the recent-activity filter so the
// map keeps verified public eBird entries even if their last reports were older than 30 days.
const allHotspotUrl = new URL(`${apiRoot}/ref/hotspot/geo`);
allHotspotUrl.search = new URLSearchParams({lat: '51.49', lng: '-0.23', dist: '10', fmt: 'json'});
const allNearbyHotspots = await getJson(allHotspotUrl, headers);
const recentHotspotIds = new Set(nearbyHotspots.map(h => h.locId));
const hotspotCandidates = new Map([...requiredBoroughHotspots, ...allNearbyHotspots, ...nearbyHotspots].map(h => [h.locId, h]));
const boroughHotspots = [...hotspotCandidates.values()].filter(h => {
  const name = String(h.name || h.locName || '');
  return h.locId && !isExcludedBoroughLocation(h) && Number.isFinite(Number(h.lat)) && Number.isFinite(Number(h.lng)) && inBorough(Number(h.lng), Number(h.lat), polygons);
});

const boroughHotspotIds = new Set(boroughHotspots.map(hotspot => hotspot.locId));
const reportingHotspots = boroughHotspots.filter(h=>recentHotspotIds.has(h.locId) ||
  requiredBoroughHotspots.some(required=>required.locId===h.locId) ||
  explicitlyIncludedHotspotNames.has(String(h.name||h.locName||'')));

// Tile the borough with overlapping small-radius requests. The nearby endpoint
// returns only the latest observation of each species in each search area, so
// several centres reduce the chance that an outside-borough report hides a local one.
const nearbyCenters = [
  {lat: '51.47', lng: '-0.27'}, {lat: '51.47', lng: '-0.23'}, {lat: '51.47', lng: '-0.19'},
  {lat: '51.51', lng: '-0.27'}, {lat: '51.51', lng: '-0.23'}, {lat: '51.51', lng: '-0.19'},
  {lat: '51.54', lng: '-0.27'}, {lat: '51.54', lng: '-0.23'}, {lat: '51.54', lng: '-0.19'}
];
const nearbyObservations = (await mapLimit([...nearbyCenters,...wardSearchCentres], 3, async center => {
  const nearbyUrl = new URL(`${apiRoot}/data/obs/geo/recent`);
  nearbyUrl.search = new URLSearchParams({
    ...center, dist: center.dist||'3', back: '30', maxResults: '10000',
    includeProvisional: 'false', hotspot: 'false', detail: 'full', sppLocale: 'en'
  });
  return getJson(nearbyUrl, headers);
})).flat();

// A broad recent feed returns only one observation per species in each search
// area. The species-specific endpoint returns the most recent observation at
// each location, recovering local reports otherwise masked by nearby ones.
// Pilot on Blackbird, the reported omission. Keep the request bounded and
// apply the identical borough/approval/ward privacy filters below.
const additionalSpeciesCodes = ['eurbla'];
for (const speciesCode of additionalSpeciesCodes) {
  const speciesUrl = new URL(`${apiRoot}/data/obs/geo/recent/${speciesCode}`);
  speciesUrl.search = new URLSearchParams({
    lat: '51.50', lng: '-0.22', dist: '6', back: '7',
    hotspot: 'false', includeProvisional: 'false', maxResults: '10000', sppLocale: 'en'
  });
  try {
    const speciesRows = await getJson(speciesUrl, headers);
    if (!Array.isArray(speciesRows)) throw new Error('Unexpected species feed format');
    nearbyObservations.push(...speciesRows.filter(row => row.speciesCode === speciesCode));
    console.log(`Species-specific feed ${speciesCode}: ${speciesRows.length} candidates; borough and privacy filtering will follow.`);
  } catch {
    // Optional supplement must not interrupt the normal feed.
    console.warn(`Species-specific supplement unavailable for ${speciesCode}.`);
  }
}

async function mapLimit(items, limit, callback) {
  const output = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({length: Math.min(limit, items.length)}, async () => {
    while (next < items.length) {
      const index = next++;
      output[index] = await callback(items[index]);
    }
  }));
  return output;
}

const hotspotResults = await mapLimit(reportingHotspots, 2, async hotspot => {
  const params = new URLSearchParams({back: '30', includeProvisional: 'false', maxResults: '10000', detail: 'full'});
  const observationsUrl = new URL(`${apiRoot}/data/obs/${encodeURIComponent(hotspot.locId)}/recent`);
  observationsUrl.search = params;
  const notableUrl = new URL(`${apiRoot}/data/obs/${encodeURIComponent(hotspot.locId)}/recent/notable`);
  notableUrl.search = params;
  const [observations, notableObservations] = await Promise.all([
    getJson(observationsUrl, headers),
    getJson(notableUrl, headers)
  ]);
  const notableKeys = new Set(notableObservations.map(observation => `${observation.comName}|${String(observation.obsDt).slice(0, 10)}`));
  return {observations, notableKeys};
});
const observations = hotspotResults.flatMap(result => result.observations);
const notableByLocation = new Map(reportingHotspots.map((hotspot, index) => [hotspot.locId, hotspotResults[index].notableKeys]));

const fs = await import('node:fs/promises');
let feed;
try { feed = JSON.parse(await fs.readFile(outputPath, 'utf8')); }
catch { feed = {source: 'eBird', updatedAt: null, records: []}; }
// Use the hotspot ID consistently so old records keyed by hotspot name are
// normalised and repeated daily runs replace, rather than duplicate, reports.
const recordKey = record => `${record.species}|${record.date}|${record.hotspotId || record.hotspot}|${record.checklistId || ''}`;
feed = sanitizeBoroughFeed(feed);
const byId = new Map(feed.records.map(record => {
  const normalized = {...record, species: normalizeCommonName(record.species, record.latin), reportType: record.reportType || 'hotspot'};
  return [recordKey(normalized), normalized];
}));
let accepted = 0, acceptedNearby = 0;

for (const observation of observations) {
  if (!observation.locId || isExcludedBoroughLocation(observation) || !Number.isFinite(Number(observation.lat)) || !Number.isFinite(Number(observation.lng))) continue;
  if (observation.obsValid !== true) continue;
  if (!inBorough(Number(observation.lng), Number(observation.lat), polygons)) continue;
  const date = String(observation.obsDt).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
  const [year, month] = date.split('-').map(Number);
  const notable = notableByLocation.get(observation.locId)?.has(`${observation.comName}|${date}`) === true;
  const record = {species: normalizeCommonName(observation.comName, observation.sciName), latin: observation.sciName || '', speciesCode: observation.speciesCode || '', year, month, date, notable, reportType: 'hotspot', hotspot: observation.locName, hotspotId: observation.locId, checklistId: observation.subId || null, howMany: observation.howMany !== null && observation.howMany !== undefined && observation.howMany !== '' && Number.isFinite(Number(observation.howMany)) ? Number(observation.howMany) : null};
  byId.set(recordKey(record), record);
  accepted++;
}

for (const observation of nearbyObservations) {
  if (!observation.locId || boroughHotspotIds.has(observation.locId) || isExcludedBoroughLocation(observation)) continue;
  const record=personalAreaReport(observation,normalizeCommonName,(lon,lat)=>inBorough(lon,lat,polygons));
  if(!record)continue;
  const key=recordKey(record);
  byId.set(key,mergePersonalAreaRecords(byId.get(key),record));
  acceptedNearby++;
}

const records = [...byId.values()].sort((a, b) => a.date.localeCompare(b.date) || a.species.localeCompare(b.species));
const hotspotDirectory = boroughHotspots.map(hotspot => ({
  locId: hotspot.locId,
  name: hotspot.name || hotspot.locName || 'eBird hotspot',
  lat: Number(hotspot.lat),
  lng: Number(hotspot.lng),
  lastReported: /^\d{4}-\d{2}-\d{2}$/.test(String(hotspot.latestObsDt||hotspot.lastObsDt||'').slice(0,10)) ? String(hotspot.latestObsDt||hotspot.lastObsDt).slice(0,10) : null,
  recent30Days: recentHotspotIds.has(hotspot.locId)
}));
feed = sanitizeBoroughFeed({source: 'eBird', updatedAt: new Date().toISOString(), hotspots: hotspotDirectory, records, lastRunNewReports: accepted + acceptedNearby, lastRunNewNearbyReports: acceptedNearby, lastRunNearbyCandidates: nearbyObservations.length});
await fs.writeFile(outputPath, `${JSON.stringify(feed, null, 2)}\n`);
console.log(`Saved ${records.length} retained reports: ${accepted} new hotspot reports from ${reportingHotspots.length} recently active/required borough hotspots; directory has ${boroughHotspots.length} verified locations and ${acceptedNearby} accepted non-hotspot observations grouped by borough ward/day/species.`);