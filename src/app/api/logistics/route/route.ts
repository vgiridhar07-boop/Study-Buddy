import { NextRequest, NextResponse } from 'next/server';

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function decodeGooglePolyline(encoded: string): Array<[number, number]> {
  if (!encoded || typeof encoded !== 'string') return [];
  const points: Array<[number, number]> = [];
  let index = 0;
  const len = encoded.length;
  let lat = 0;
  let lng = 0;

  while (index < len) {
    let b: number;
    let shift = 0;
    let result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += dlat;

    shift = 0;
    result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += dlng;

    points.push([parseFloat((lat / 1e5).toFixed(6)), parseFloat((lng / 1e5).toFixed(6))]);
  }
  return points;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const startLng = searchParams.get('startLng');
    const startLat = searchParams.get('startLat');
    const endLng = searchParams.get('endLng');
    const endLat = searchParams.get('endLat');

    if (!startLng || !startLat || !endLng || !endLat) {
      return NextResponse.json(
        {
          success: false,
          error: 'Missing required route coordinates: startLng, startLat, endLng, endLat',
        },
        { status: 400 }
      );
    }

    const sLng = parseFloat(startLng);
    const sLat = parseFloat(startLat);
    const eLng = parseFloat(endLng);
    const eLat = parseFloat(endLat);

    if (isNaN(sLng) || isNaN(sLat) || isNaN(eLng) || isNaN(eLat)) {
      return NextResponse.json(
        { success: false, error: 'Coordinates must be valid numbers' },
        { status: 400 }
      );
    }

    const apiKey = process.env.GOOGLE_MAPS_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

    // 1. Primary: Google Routes API
    if (apiKey && apiKey !== 'your-google-maps-api-key') {
      try {
        const googleUrl = 'https://routes.googleapis.com/directions/v2:computeRoutes';
        const gResponse = await fetch(googleUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': apiKey,
            'X-Goog-FieldMask':
              'routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline,routes.legs.steps',
          },
          body: JSON.stringify({
            origin: { location: { latLng: { latitude: sLat, longitude: sLng } } },
            destination: { location: { latLng: { latitude: eLat, longitude: eLng } } },
            travelMode: 'DRIVE',
            routingPreference: 'TRAFFIC_AWARE_OPTIMAL',
          }),
        });

        if (gResponse.ok) {
          const gData = await gResponse.json();
          if (gData.routes && gData.routes.length > 0) {
            const gRoute = gData.routes[0];
            const distMeters = gRoute.distanceMeters || 0;
            const durationSec =
              parseInt(String(gRoute.duration || '0s').replace('s', ''), 10) || 0;
            const coords = decodeGooglePolyline(gRoute.polyline?.encodedPolyline);

            return NextResponse.json({
              success: true,
              data: {
                engine: 'google_routes',
                distanceKm: parseFloat((distMeters / 1000).toFixed(2)),
                distanceMeters: distMeters,
                durationSeconds: durationSec,
                durationMins: Math.max(1, Math.round(durationSec / 60)),
                encodedPolyline: gRoute.polyline?.encodedPolyline,
                coordinates: coords,
                steps: (gRoute.legs?.[0]?.steps || []).map((st: any) => ({
                  instruction:
                    st.navigationInstruction?.instructions || 'Proceed along designated route',
                  distanceMeters: st.distanceMeters || 0,
                })),
              },
            });
          }
        }
      } catch (err: any) {
        console.warn('[Logistics API] Google Routes API failed, falling back to OSRM:', err.message);
      }
    }

    // 2. Open-Source Road Network Fallback: OSRM
    try {
      const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${sLng},${sLat};${eLng},${eLat}?overview=full&geometries=geojson&steps=true`;
      const res = await fetch(osrmUrl, {
        headers: { 'User-Agent': 'SmartEduLogisticsDelivery/1.0' },
      });

      if (res.ok) {
        const data = await res.json();
        if (data.routes && data.routes.length > 0) {
          const route = data.routes[0];
          const rawSteps = route.legs?.[0]?.steps || [];

          const cleanSteps = rawSteps.map((st: any) => {
            const type = st.maneuver?.type || 'turn';
            const modifier = st.maneuver?.modifier ? ` ${st.maneuver.modifier}` : '';
            const street = st.name ? ` on ${st.name}` : '';
            let instruction = `${type}${modifier}${street}`.trim();
            if (type === 'depart') instruction = `Depart from ${st.name || 'origin'}`;
            if (type === 'arrive') instruction = `Arrive at ${st.name || 'destination'}`;

            return {
              instruction: instruction.charAt(0).toUpperCase() + instruction.slice(1),
              streetName: st.name || 'Road',
              distanceMeters: Math.round(st.distance),
              durationSeconds: Math.round(st.duration),
            };
          });

          return NextResponse.json({
            success: true,
            data: {
              engine: 'osrm_contraction_hierarchies',
              distanceKm: parseFloat((route.distance / 1000).toFixed(2)),
              distanceMeters: Math.round(route.distance),
              durationSeconds: Math.round(route.duration),
              durationMins: Math.max(1, Math.round(route.duration / 60)),
              coordinates: route.geometry.coordinates.map(([lng, lat]: [number, number]) => [lat, lng]),
              steps: cleanSteps,
            },
          });
        }
      }
    } catch (osrmErr: any) {
      console.warn('[Logistics API] OSRM route fetch failed, using calibrated road-factor fallback:', osrmErr.message);
    }

    // 3. Fallback: Calibrated Haversine distance * 1.3x road network factor
    const straightMeters = haversineMeters(sLat, sLng, eLat, eLng) || 1000;
    const estRoadMeters = Math.max(100, Math.round(straightMeters * 1.3));
    const estDistKm = parseFloat((estRoadMeters / 1000).toFixed(2));
    const estDurationSec = Math.round((estDistKm / 35) * 3600); // 35 km/h urban speed

    return NextResponse.json({
      success: true,
      data: {
        engine: 'haversine_road_factor_fallback',
        warning: 'Live road routing temporarily unavailable; calculated using calibrated road factor (1.3x)',
        distanceKm: estDistKm,
        distanceMeters: estRoadMeters,
        durationSeconds: estDurationSec,
        durationMins: Math.max(1, Math.round(estDurationSec / 60)),
        coordinates: [[sLat, sLng], [eLat, eLng]],
        steps: [
          { instruction: 'Depart origin along designated corridor', distanceMeters: Math.round(estRoadMeters * 0.5) },
          { instruction: 'Arrive at destination pinpoint', distanceMeters: Math.round(estRoadMeters * 0.5) },
        ],
      },
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
