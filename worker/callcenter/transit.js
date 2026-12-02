// Google's own transit directions for the call center's trip planner: a second opinion beside the City's timetable
// planner, with real walking routes along streets (the City's planner estimates walks from straight-line distance).
// Routes API, computeRoutes with travelMode TRANSIT: https://developers.google.com/maps/documentation/routes/transit-route
// Uses the Worker secret GOOGLE_MAPS_KEY, which must allow "Routes API". Answers <page>/api?from=lat,lon&to=lat,lon&t=<ms>.

const BOX = [-93.45, 30.05, -93.0, 30.4];   // around Lake Charles; anything outside is refused
const pt = v => { const [a, b] = String(v || '').split(',').map(Number); return Number.isFinite(a) && Number.isFinite(b) && a > BOX[1] && a < BOX[3] && b > BOX[0] && b < BOX[2] ? [a, b] : null; };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store' } });
const mins = d => Math.max(1, Math.round(parseFloat(d || '0') / 60));   // "754s" to minutes

export async function googleTransit(request, env, url) {
  const from = pt(url.searchParams.get('from')), to = pt(url.searchParams.get('to'));
  if (!from || !to) return json({ error: 'Start and destination must be in the Lake Charles area.' }, 400);
  if (!env.GOOGLE_MAPS_KEY) return json({ error: 'Google directions are not set up (GOOGLE_MAPS_KEY).' }, 503);
  let t = Number(url.searchParams.get('t')) || Date.now();
  if (t < Date.now()) t = Date.now();   // Google only plans from now on
  const body = {
    origin: { location: { latLng: { latitude: from[0], longitude: from[1] } } },
    destination: { location: { latLng: { latitude: to[0], longitude: to[1] } } },
    travelMode: 'TRANSIT', departureTime: new Date(t).toISOString(), languageCode: 'en-US', units: 'IMPERIAL',
    transitPreferences: { allowedTravelModes: ['BUS'] },
  };
  let data;
  try {
    const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'X-Goog-Api-Key': env.GOOGLE_MAPS_KEY,
        'X-Goog-FieldMask': 'routes.duration,routes.localizedValues,routes.legs.steps.travelMode,routes.legs.steps.staticDuration,routes.legs.steps.distanceMeters,routes.legs.steps.transitDetails' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(6000),
    });
    data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Google directions answered ${res.status}: ${data.error?.message || 'no reason given'}`);
  } catch (e) {
    console.error('google transit', e?.message || e);
    return json({ error: 'Google directions did not answer.', google: String(e?.message || e).slice(0, 300) }, 502);
  }
  const route = (data.routes || [])[0];
  if (!route) return json({ found: false });
  return json({ found: true, ...shape(route) });
}

// Google's answer cut down to what the page shows: each walk and each bus ride, in order.
export function shape(route) {
  const steps = [];
  for (const s of (route.legs || []).flatMap(l => l.steps || [])) {
    if (s.travelMode === 'TRANSIT' && s.transitDetails) {
      const d = s.transitDetails, sd = d.stopDetails || {}, lv = d.localizedValues || {}, line = d.transitLine || {};
      steps.push({ kind: 'bus', line: line.nameShort || line.name || 'Bus', name: line.name || '', color: line.color || '', agency: line.agencies?.[0]?.name || '',
        headsign: d.headsign || '', from: sd.departureStop?.name || '', to: sd.arrivalStop?.name || '', stops: d.stopCount || 0,
        dep: lv.departureTime?.time?.text || '', arr: lv.arrivalTime?.time?.text || '', depAt: sd.departureTime || '', arrAt: sd.arrivalTime || '' });
    } else {
      const last = steps.at(-1), m = s.distanceMeters || 0, sec = parseFloat(s.staticDuration || '0');
      if (last && last.kind === 'walk') { last.m += m; last.sec += sec; } else steps.push({ kind: 'walk', m, sec });
    }
  }
  for (const s of steps) if (s.kind === 'walk') { s.min = Math.max(1, Math.round(s.sec / 60)); s.miles = +(s.m / 1609).toFixed(2); delete s.sec; delete s.m; }
  const rides = steps.filter(s => s.kind === 'bus');
  return {
    minutes: mins(route.duration), walkMin: steps.filter(s => s.kind === 'walk').reduce((a, s) => a + s.min, 0),
    fare: route.localizedValues?.transitFare?.text || '',
    first: rides[0]?.depAt || '', last: rides.at(-1)?.arrAt || '', steps,
  };
}
