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
