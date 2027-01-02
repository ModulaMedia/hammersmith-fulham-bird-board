import {isLondonChecklistSpecies,londonBirdChecklist} from './london-bird-list.mjs';
import {localAudioEvidence} from './local-audio-evidence.mjs';
// Match the collection threshold and the public display, including cached feeds.
export const BIRDWEATHER_MIN_CONFIDENCE = 0.85;
export function meetsBirdWeatherConfidence(record) {
  const confidence = Number(record?.confidence);
  return Number.isFinite(confidence) && confidence >= BIRDWEATHER_MIN_CONFIDENCE && confidence <= 1;
}
export function passesBirdWeatherScreen(record) {
  return meetsBirdWeatherConfidence(record) && isLondonChecklistSpecies(record?.latin);
}
// A conservative screen for public automatic identifications, not a declaration
// that a withheld species is absent. Require recurring independent local records.
const monthFormat=new Intl.DateTimeFormat('en-GB',{month:'numeric',timeZone:'Europe/London'});
export function localAudioReviewReason(record) {
  const name=String(record?.latin||'').trim().replace(/\s+/g,' ');
  const canonical=londonBirdChecklist.scientificAliases[name]||name;
  const evidence=localAudioEvidence[canonical];
  if(!evidence||evidence[0]===0)return 'No matching historical borough reports';
  if(evidence[0]<5)return 'Fewer than five historical borough reports';
  const time=Date.parse(record?.timestamp);
  if(!Number.isFinite(time))return 'Detection date unavailable';
  const month=Number(monthFormat.format(new Date(time)))-1;
  if(![(month+11)%12,month,(month+1)%12].some(i=>evidence[i+1]>=2))return 'Insufficient recurring seasonal borough reports';
  return null;
}
export function passesLocalBirdWeatherScreen(record){
  return passesBirdWeatherScreen(record)&&localAudioReviewReason(record)===null;
}
export function filterBirdWeatherFeed(feed) {
  const records = (feed.records || []).filter(passesLocalBirdWeatherScreen);
  return {...feed, confidenceThreshold:BIRDWEATHER_MIN_CONFIDENCE,
    speciesFilter:{source:londonBirdChecklist.source,edition:londonBirdChecklist.edition,
      checklistEntries:londonBirdChecklist.checklistEntries,sourceUrl:londonBirdChecklist.sourceUrl},
    localPlausibility:{minimumHistoricalReports:5,minimumYearsInAnyAdjacentMonth:2,source:'Historical borough eBird reports'},
    recordCount:records.length, records};
}
// Compatibility with cached HTML from the confidence-only release.
export const filterBirdWeatherConfidence=filterBirdWeatherFeed;

// Windows end at the actual feed refresh, not the time a cached page is opened.
export function selectBirdWeatherPeriod(feed,hours=24) {
  const duration=[24,168,720].includes(hours)?hours:24;
  const end=Date.parse(feed?.updatedAt);
  const start=end-duration*3600000;
  const records=(feed?.records||[]).filter(r=>{
    const t=Date.parse(r.timestamp);
    return Number.isFinite(t)&&t>=start&&t<=end&&passesLocalBirdWeatherScreen(r);
  });
  const oldest=Math.min(...records.map(r=>Date.parse(r.timestamp)));
  const partial=!(Number(feed?.periodHours||24)>=duration)||Boolean(feed?.truncated&&oldest>start);
  return {records,partial};
}
