import {isLondonChecklistSpecies,londonBirdChecklist} from './london-bird-list.mjs';
// Match the collection threshold and the public display, including cached feeds.
export const BIRDWEATHER_MIN_CONFIDENCE = 0.85;
export function meetsBirdWeatherConfidence(record) {
  const confidence = Number(record?.confidence);
  return Number.isFinite(confidence) && confidence >= BIRDWEATHER_MIN_CONFIDENCE && confidence <= 1;
}
export function passesBirdWeatherScreen(record) {
  return meetsBirdWeatherConfidence(record) && isLondonChecklistSpecies(record?.latin);
}
export function filterBirdWeatherFeed(feed) {
  const records = (feed.records || []).filter(passesBirdWeatherScreen);
  return {...feed, confidenceThreshold:BIRDWEATHER_MIN_CONFIDENCE,
    speciesFilter:{source:londonBirdChecklist.source,edition:londonBirdChecklist.edition,
      checklistEntries:londonBirdChecklist.checklistEntries,sourceUrl:londonBirdChecklist.sourceUrl},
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
    return Number.isFinite(t)&&t>=start&&t<=end&&passesBirdWeatherScreen(r);
  });
  const oldest=Math.min(...records.map(r=>Date.parse(r.timestamp)));
  const partial=!(Number(feed?.periodHours||24)>=duration)||Boolean(feed?.truncated&&oldest>start);
  return {records,partial};
}
