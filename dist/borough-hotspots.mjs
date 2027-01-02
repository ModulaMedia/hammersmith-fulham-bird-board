// Official eBird identity and mapped coordinates, verified 31 October 2026:
// https://ebird.org/hotspot/L939893 (Directions link).
export const requiredBoroughHotspots = [
  {locId: 'L939893', name: 'Ravenscourt Park', lat: 51.4966678, lng: -0.2383518}
];
const excludedIds = new Set(['L12107155', 'L939896']);
export function isExcludedBoroughLocation(location) {
  const id = location.locId || location.hotspotId;
  const name = String(location.name || location.locName || location.hotspot || '');
  return excludedIds.has(id) || /kensal green|(?:WWT\s+)?London Wetland Centre/i.test(name);
}

// Apply to retained snapshots too: previously accepted outside-borough records
// must not survive indefinitely or affect the board's species/report totals.
export function sanitizeBoroughFeed(feed) {
  const hotspots = new Map(requiredBoroughHotspots.map(h => [h.locId, {...h}]));
  for (const h of feed.hotspots || []) {
    if (h?.locId && !isExcludedBoroughLocation(h)) hotspots.set(h.locId, h);
  }
  const records = new Map();
  for (const original of feed.records || []) {
    if (isExcludedBoroughLocation(original)) continue;
    if (original?.reportType==='personal-area') {
      const record=sanitisePersonalAreaRecord(original);
      if(record){const key=`${record.species}|${record.date}|${record.hotspot}|`;const old=records.get(key);
        if(!old||(record.howMany??-1)>(old.howMany??-1))records.set(key,record);}
      continue;
    }
    // Never carry raw non-hotspot location records into new snapshots.
    if(original?.reportType==='other-location'||original?.locationPrivate===true)continue;
    const required = requiredBoroughHotspots.find(h => h.locId === original.hotspotId ||
      (!original.hotspotId && h.name === original.hotspot));
    const {observer,observerName,userDisplayName,userId,observerId,...publicRecord}=original;
    const record = required ? {...publicRecord, hotspotId: required.locId, hotspot: required.name, reportType: 'hotspot'} : publicRecord;
    const key = `${record.species}|${record.date}|${record.hotspotId || record.hotspot}|${record.checklistId || ''}`;
    records.set(key, record);
  }
  return {...feed, hotspots: [...hotspots.values()], records: [...records.values()]};
}

// Broad, public ward names only; a personal-area row must not carry any individual identifier.
export const personalWardNames = new Set(["Addison", "Avonmore", "Brook Green", "College Park & Old Oak", "Coningham", "Fulham Reach", "Fulham Town", "Grove", "Hammersmith Broadway", "Lillie", "Munster", "Palace & Hurlingham", "Parsons Green & Sandford", "Ravenscourt", "Sands End", "Shepherd's Bush Green", "Walham Green", "Wendell Park", "West Kensington", "White City", "Wormholt"]);

export function sanitisePersonalAreaRecord(row) {
  const ward=typeof row?.hotspot==='string'&&row.hotspot.endsWith(' ward')?row.hotspot.slice(0,-5):'';
  const day=row?.date;
  if(row?.reportType!=='personal-area'||!personalWardNames.has(ward)||typeof row.species!=='string'||!row.species.trim()||
    typeof row.latin!=='string'||!row.latin.trim()||typeof row.speciesCode!=='string'||!row.speciesCode.trim()||
    typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day+'T00:00Z'))||
    new Date(day+'T00:00Z').toISOString().slice(0,10)!==day)return null;
  const count=row.howMany==null||row.howMany===''?null:Number(row.howMany);
  return {species:row.species,latin:row.latin,speciesCode:row.speciesCode,year:Number(day.slice(0,4)),month:Number(day.slice(5,7)),date:day,
    notable:false,reportType:'personal-area',hotspot:ward+' ward',hotspotId:null,checklistId:null,howMany:Number.isInteger(count)&&count>=0?count:null};
}
