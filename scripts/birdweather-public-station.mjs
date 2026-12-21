// Publish only opted-in fixed stations contributing to the local detection feed.
// Rounded locations are approximate; never publish individual detection coordinates.
export function publicRecorder(station, inBorough) {
  if (!station?.id || !station.name || station.locationPrivacy !== false ||
      station.portableDetections !== false) return null;
  const {lat, lon} = station.coords || {};
  if (typeof lat !== 'number' || typeof lon !== 'number' ||
      !Number.isFinite(lat) || !Number.isFinite(lon) ||
      Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  if (!inBorough(lon,lat)) return null;
  return {id:String(station.id), name:String(station.name), lat:Number(lat.toFixed(2)),
    lng:Number(lon.toFixed(2)), inBorough:true};
}
