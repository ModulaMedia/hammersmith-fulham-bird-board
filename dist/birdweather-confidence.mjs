// Match the collection threshold and the public display, including cached feeds.
export const BIRDWEATHER_MIN_CONFIDENCE = 0.85;
export function meetsBirdWeatherConfidence(record) {
  const confidence = Number(record?.confidence);
  return Number.isFinite(confidence) && confidence >= BIRDWEATHER_MIN_CONFIDENCE && confidence <= 1;
}
export function filterBirdWeatherConfidence(feed) {
  const records = (feed.records || []).filter(meetsBirdWeatherConfidence);
  return {...feed, confidenceThreshold:BIRDWEATHER_MIN_CONFIDENCE, recordCount:records.length, records};
}
