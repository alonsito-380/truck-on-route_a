// OsmAnd protocol (Traccar Client and many trackers): GET or POST with
//   id, lat, lon, timestamp, speed (knots), bearing/heading
// as query string or form fields, or the JSON body of Traccar Client 9+:
//   { device_id, location: { timestamp, coords: { latitude, longitude, speed (m/s), heading } } }
// It is translated to the native position format (contracts/gps-ingest.md).

const KNOTS_TO_KMH = 1.852;
const MPS_TO_KMH = 3.6;

const pick = (source, ...names) => {
  for (const name of names) {
    const value = source?.[name];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return undefined;
};

const toNumber = (value) => {
  if (value === undefined) return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : Number.NaN;
};

/** Unix seconds, unix milliseconds or an ISO/“yyyy-MM-dd HH:mm:ss” UTC date; else server time. */
export function parseTimestamp(value, now = new Date()) {
  if (value === undefined) return now.toISOString();
  const text = String(value).trim();
  if (/^\d+(\.\d+)?$/.test(text)) {
    const number = Number(text);
    return new Date(number > 1e12 ? number : number * 1000).toISOString();
  }
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(text)
    ? `${text.replace(' ', 'T')}Z`
    : text;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? text : date.toISOString();
}

/** Unknown speed/heading are sent as negative numbers by some devices: treat them as missing. */
const optionalNonNegative = (value) => (value === undefined || value < 0 ? undefined : value);
// A GPS glitch can report an absurd speed; the position is still good, so cap the speed.
const MAX_SPEED_KMH = 200;
const kmh = (value, factor) =>
  value === undefined ? undefined : Math.min(Math.round(value * factor * 10) / 10, MAX_SPEED_KMH);

/**
 * Reads one OsmAnd request. Returns { deviceUid, key, position } with the position still to be
 * validated by positionSchema; deviceUid/key are undefined when missing.
 */
export function parseOsmand({ query = {}, body = {}, params = {} }, now = new Date()) {
  const json = body && typeof body === 'object' ? body : {};
  const coords = json.location?.coords;
  const fields = { ...query, ...(coords ? {} : json) };

  const deviceUid = pick(fields, 'id', 'deviceid') ?? pick(json, 'device_id');
  const key = params.key ?? pick(fields, 'key');

  let position;
  if (coords) {
    const speed = optionalNonNegative(toNumber(pick(coords, 'speed')));
    const heading = optionalNonNegative(toNumber(pick(coords, 'heading')));
    position = {
      lat: toNumber(pick(coords, 'latitude')),
      lng: toNumber(pick(coords, 'longitude')),
      recordedAt: parseTimestamp(pick(json.location, 'timestamp'), now),
      speedKmh: kmh(speed, MPS_TO_KMH),
      heading: heading === undefined ? undefined : Math.round(heading) % 360,
    };
  } else {
    const speed = optionalNonNegative(toNumber(pick(fields, 'speed')));
    const heading = optionalNonNegative(toNumber(pick(fields, 'bearing', 'heading')));
    position = {
      lat: toNumber(pick(fields, 'lat')),
      lng: toNumber(pick(fields, 'lon', 'lng')),
      recordedAt: parseTimestamp(pick(fields, 'timestamp'), now),
      speedKmh: kmh(speed, KNOTS_TO_KMH),
      heading: heading === undefined ? undefined : Math.round(heading) % 360,
    };
  }
  for (const name of ['speedKmh', 'heading']) {
    if (position[name] === undefined) delete position[name];
  }
  return {
    deviceUid: deviceUid === undefined ? undefined : String(deviceUid),
    key: key === undefined ? undefined : String(key),
    position,
  };
}
