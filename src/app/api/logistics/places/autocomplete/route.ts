import { NextRequest, NextResponse } from 'next/server';

function classifyCategory(name: string, type?: string) {
  const nLower = (name || '').toLowerCase();
  const tLower = (type || '').toLowerCase();

  if (tLower.includes('hospital') || nLower.includes('hospital') || nLower.includes('clinic')) {
    return { category: 'hospital', label: 'Hospital / Healthcare' };
  }
  if (tLower.includes('hotel') || nLower.includes('hotel') || nLower.includes('resort') || nLower.includes('lodge')) {
    return { category: 'hotel', label: 'Hotel / Lodging' };
  }
  if (tLower.includes('apartment') || nLower.includes('apartment') || nLower.includes('residency') || nLower.includes('tower') || nLower.includes('enclave')) {
    return { category: 'residential', label: 'Apartment / Building' };
  }
  if (tLower.includes('school') || tLower.includes('university') || nLower.includes('college') || nLower.includes('school') || nLower.includes('university')) {
    return { category: 'education', label: 'Education / College' };
  }
  if (tLower.includes('restaurant') || nLower.includes('restaurant') || nLower.includes('cafe') || nLower.includes('biryani')) {
    return { category: 'food', label: 'Food & Dining' };
  }
  if (tLower.includes('station') || tLower.includes('airport') || nLower.includes('metro') || nLower.includes('railway') || nLower.includes('bus stop')) {
    return { category: 'transit', label: 'Transit Hub' };
  }
  if (tLower.includes('commercial') || tLower.includes('store') || nLower.includes('mall') || nLower.includes('mart') || nLower.includes('complex')) {
    return { category: 'commercial', label: 'Commercial / Shopping' };
  }
  return { category: 'place', label: 'Point of Interest' };
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get('q');
    const biasLat = searchParams.get('biasLat');
    const biasLng = searchParams.get('biasLng');
    const limit = parseInt(searchParams.get('limit') || '10', 10);

    if (!q || q.trim().length === 0) {
      return NextResponse.json({ success: true, count: 0, data: [] });
    }

    const cleanQuery = q.trim();
    const apiKey = process.env.GOOGLE_MAPS_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

    // 1. Google Places API (New) Autocomplete
    if (apiKey && apiKey !== 'your-google-maps-api-key') {
      try {
        const bodyPayload: any = {
          input: cleanQuery,
          includedRegionCodes: ['in'],
        };

        if (biasLat && biasLng && !isNaN(parseFloat(biasLat)) && !isNaN(parseFloat(biasLng))) {
          bodyPayload.locationBias = {
            circle: {
              center: { latitude: parseFloat(biasLat), longitude: parseFloat(biasLng) },
              radius: 50000.0,
            },
          };
        }

        const gRes = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': apiKey,
          },
          body: JSON.stringify(bodyPayload),
        });

        if (gRes.ok) {
          const gData = await gRes.json();
          if (gData.suggestions && Array.isArray(gData.suggestions) && gData.suggestions.length > 0) {
            const mapped = gData.suggestions.slice(0, limit).map((s: any) => {
              const p = s.placePrediction || {};
              const mainText = p.structuredFormat?.mainText?.text || p.text?.text || cleanQuery;
              const secondaryText = p.structuredFormat?.secondaryText?.text || '';
              const classification = classifyCategory(mainText, p.types?.[0]);

              return {
                place_id: p.placeId || `google-${p.place}`,
                id: p.placeId || `google-${p.place}`,
                name: mainText,
                displayName: p.text?.text || mainText,
                address: secondaryText ? `${mainText}, ${secondaryText}` : mainText,
                category: classification.category,
                categoryLabel: classification.label,
                types: p.types || [],
                source: 'google_places_new',
              };
            });

            return NextResponse.json({
              success: true,
              query: cleanQuery,
              count: mapped.length,
              data: mapped,
            });
          }
        }
      } catch (err: any) {
        console.warn('[Logistics API] Google Places (New) error, using fallback:', err.message);
      }
    }

    // 2. Multi-Entity Hybrid Fallback (Photon API + Nominatim)
    const photonUrl = new URL('https://photon.komoot.io/api/');
    photonUrl.searchParams.set('q', cleanQuery);
    photonUrl.searchParams.set('limit', String(limit));
    if (biasLat && biasLng) {
      photonUrl.searchParams.set('lat', biasLat);
      photonUrl.searchParams.set('lon', biasLng);
    }

    const photonRes = await fetch(photonUrl.toString(), {
      headers: { Accept: 'application/json' },
    }).catch(() => null);

    if (photonRes && photonRes.ok) {
      const pData = await photonRes.json();
      if (pData.features && Array.isArray(pData.features) && pData.features.length > 0) {
        const mapped = pData.features.map((f: any) => {
          const props = f.properties || {};
          const [lon, lat] = f.geometry?.coordinates || [];
          const mainName = props.name || props.street || 'Location';
          const classification = classifyCategory(mainName, props.type);
          const addressParts = [
            props.housenumber,
            props.street,
            props.locality || props.district,
            props.city,
            props.state,
            props.postcode,
          ].filter(Boolean);

          return {
            place_id: `photon-${props.osm_type || 'W'}-${props.osm_id || Math.random()}`,
            id: `photon-${props.osm_type || 'W'}-${props.osm_id || Math.random()}`,
            name: mainName,
            displayName: [mainName, ...addressParts].join(', '),
            address: [mainName, ...addressParts].join(', '),
            lat,
            lng: lon,
            category: classification.category,
            categoryLabel: classification.label,
            source: 'photon_osm',
          };
        });

        return NextResponse.json({
          success: true,
          query: cleanQuery,
          count: mapped.length,
          data: mapped,
        });
      }
    }

    return NextResponse.json({ success: true, count: 0, data: [] });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
