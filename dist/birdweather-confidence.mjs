// Match the collection threshold and the public display, including cached feeds.
export const BIRDWEATHER_MIN_CONFIDENCE = 0.85;
// Reviewed exclusions only: new or scarce UK species are not rejected simply
// because they are absent from the incomplete local archive. Recheck entries
// against the BOU list on future taxonomy/list updates.
export const reviewedRangeExclusions = [
  {scientificName:'Dryocopus martius',ebirdCode:'blawoo1',commonName:'Black Woodpecker',
   reason:'Not on the BOU accepted British List (categories A, B or C), 31 December 2026.',
   source:'https://bou.org.uk/british-list/',checkedOn:'2027-01-01'}
];
export function meetsBirdWeatherConfidence(record) {
  const confidence = Number(record?.confidence);
  return Number.isFinite(confidence) && confidence >= BIRDWEATHER_MIN_CONFIDENCE && confidence <= 1;
}
export function passesBirdWeatherScreen(record) {
  const latin=String(record?.latin||'').trim().toLowerCase(), code=String(record?.ebirdCode||'').trim().toLowerCase();
  const common=String(record?.species||'').trim().toLowerCase();
  return meetsBirdWeatherConfidence(record) && !reviewedRangeExclusions.some(exclusion=>
    latin===exclusion.scientificName.toLowerCase() || code===exclusion.ebirdCode ||
    (!latin && common===exclusion.commonName.toLowerCase()));
}
export function filterBirdWeatherFeed(feed) {
  const records = (feed.records || []).filter(passesBirdWeatherScreen);
  return {...feed, confidenceThreshold:BIRDWEATHER_MIN_CONFIDENCE, recordCount:records.length, records};
}
// Compatibility with cached HTML from the confidence-only release.
export const filterBirdWeatherConfidence=filterBirdWeatherFeed;
