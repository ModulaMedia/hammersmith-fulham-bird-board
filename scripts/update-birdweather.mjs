import {publicRecorder} from './birdweather-public-station.mjs';
import {BIRDWEATHER_MIN_CONFIDENCE,passesBirdWeatherScreen,filterBirdWeatherFeed,localAudioReviewReason} from '../dist/birdweather-confidence.mjs';
const endpoint = 'https://app.birdweather.com/graphql';
const boundaryUrl = 'https://www.planning.data.gov.uk/entity/8600296.geojson';
const outputPath = new URL('../dist/data/birdweather.json', import.meta.url);
const confidenceThreshold = BIRDWEATHER_MIN_CONFIDENCE;
const maxPages = 20;

async function getJson(url, options = {}) {
  const response = await fetch(url, {...options, signal: AbortSignal.timeout(60000)});
  if (!response.ok) throw new Error(`${response.status} from ${url}: ${await response.text()}`);
  return response.json();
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

const polygons = coordinatesFromBoundary(await getJson(boundaryUrl));
const boundaryPoints = polygons.flat(2);
const bounds = {
  minLat: Math.min(...boundaryPoints.map(point => point[1])),
  maxLat: Math.max(...boundaryPoints.map(point => point[1])),
  minLon: Math.min(...boundaryPoints.map(point => point[0])),
  maxLon: Math.max(...boundaryPoints.map(point => point[0]))
};
// Discover public fixed recorders first, so pagination cannot be exhausted by
// nearby out-of-borough recorders before retrieving the full 30-day period.
const area = {ne:{lat:bounds.maxLat,lon:bounds.maxLon},sw:{lat:bounds.minLat,lon:bounds.minLon}};
const period = {count:30,unit:'day'};
const stationQuery = `query BoroughStations($after:String,$period:InputDuration!,$ne:InputLocation!,$sw:InputLocation!) {
  stations(first:100,after:$after,period:$period,ne:$ne,sw:$sw) {
    nodes { id name locationPrivacy portableDetections coords {lat lon} }
    pageInfo {hasNextPage endCursor}
  }
}`;
const stationIds = new Set();
let stationCursor=null;
for(let page=0;page<maxPages;page++){
  const result=await getJson(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:stationQuery,variables:{after:stationCursor,period,...area}})});
  const connection=result.data?.stations;
  if(result.errors?.length||!connection?.pageInfo)throw new Error('BirdWeather station discovery failed.');
  for(const node of connection.nodes||[]){
    const station=publicRecorder(node,(lng,lat)=>inBorough(lng,lat,polygons));
    if(station)stationIds.add(station.id);
  }
  if(!connection.pageInfo.hasNextPage)break;
  stationCursor=connection.pageInfo.endCursor;
  if(!stationCursor||page===maxPages-1)throw new Error('BirdWeather station discovery incomplete.');
}
const query = `query BoroughDetections($first: Int!, $after: String, $stationIds: [ID!]!, $period: InputDuration!, $confidenceGte: Float!, $ne: InputLocation!, $sw: InputLocation!) {
  detections(first: $first, after: $after, stationIds: $stationIds, period: $period, confidenceGte: $confidenceGte, ne: $ne, sw: $sw) {
    nodes { id confidence certainty timestamp coords { lat lon } species { commonName scientificName ebirdCode } station { id name locationPrivacy portableDetections coords { lat lon } } }
    pageInfo { hasNextPage endCursor }
  }
}`;
const all = new Map();
const stations = new Map();
const withheld = new Set();
let after = null, hasNextPage = stationIds.size>0, pages = 0;
while (hasNextPage && pages < maxPages) {
  const payload = {query, variables: {
    first: 250, after, stationIds:[...stationIds], period, confidenceGte: confidenceThreshold,
    ne: {lat: bounds.maxLat, lon: bounds.maxLon}, sw: {lat: bounds.minLat, lon: bounds.minLon}
  }};
  const result = await getJson(endpoint, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload)});
  if (result.errors?.length) throw new Error('BirdWeather GraphQL error: ' + result.errors.map(e => e.message).join('; '));
  const connection = result.data?.detections;
  if (!connection?.pageInfo) throw new Error('BirdWeather response did not include detections.pageInfo.');
  for (const detection of connection.nodes || []) {
    const lat = Number(detection.coords?.lat), lon = Number(detection.coords?.lon);
    if (!stationIds.has(String(detection.station?.id)) || !detection.id || !Number.isFinite(lat) || !Number.isFinite(lon) || !inBorough(lon, lat, polygons)) continue;
    const species = detection.species || {};
    const record = {
      id: String(detection.id), species: species.commonName || 'Unknown bird', latin: species.scientificName || '',
      ebirdCode: species.ebirdCode || '', timestamp: detection.timestamp,
      confidence: Number(detection.confidence || 0), certainty: detection.certainty ?? null,
      station: detection.station?.name || 'BirdWeather station', stationId: detection.station?.id ? String(detection.station.id) : null
    };
    all.set(record.id, record);
    if (record.stationId) {
      const station = publicRecorder(detection.station, (lng, lat) => inBorough(lng, lat, polygons));
      // Fail closed if any record for the same station does not permit publication.
      if (!station) { withheld.add(record.stationId); stations.delete(record.stationId); }
      else if (!withheld.has(record.stationId)) stations.set(record.stationId, station);
    }
  }
  hasNextPage = Boolean(connection.pageInfo.hasNextPage);
  after = connection.pageInfo.endCursor || null;
  if (hasNextPage && !after) throw new Error('BirdWeather pagination indicated more results without an end cursor.');
  pages++;
}
const records = [...all.values()].filter(record=>stations.has(record.stationId)&&passesBirdWeatherScreen(record)).sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));
const feed = {
  source: 'BirdWeather', updatedAt: new Date().toISOString(), periodHours: 720,
  confidenceThreshold, recordCount: records.length, truncated: hasNextPage, stations: [...stations.values()].sort((a,b)=>a.name.localeCompare(b.name)), records
};
const fs = await import('node:fs/promises');
const published=filterBirdWeatherFeed(feed);
const withheldRecords=records.flatMap(record=>{const reason=localAudioReviewReason(record);return reason?[{...record,reason}]:[];});
const reviewPath=new URL('./data/birdweather-review.json',import.meta.url);
await fs.writeFile(reviewPath,JSON.stringify({source:'BirdWeather',updatedAt:feed.updatedAt,periodHours:feed.periodHours,records:withheldRecords},null,2)+'\n');
await fs.writeFile(outputPath, JSON.stringify(published, null, 2) + '\n');
console.log(`Held ${withheldRecords.length} potential misidentifications for review outside the site feed.`);
console.log(`Saved ${published.records.length} in-borough BirdWeather detections from the last 30 days (confidence ≥ ${confidenceThreshold}; truncated=${hasNextPage}).`);
