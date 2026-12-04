import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const placeId = searchParams.get('placeId');

    if (!placeId) {
      return NextResponse.json(
        { success: false, error: 'Missing required placeId query parameter' },
        { status: 400 }
      );
    }

    const apiKey = process.env.GOOGLE_MAPS_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

    // 1. Google Places API (New) Place Details
    if (
      apiKey &&
      apiKey !== 'your-google-maps-api-key' &&
      !placeId.startsWith('photon-') &&
      !placeId.startsWith('osm-')
    ) {
      try {
        const url = `https://places.googleapis.com/v1/places/${encodeURIComponent(
          placeId
        )}?fields=id,displayName,formattedAddress,location,types&key=${apiKey}`;

        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          const mainName =
            data.displayName?.text ||
            data.formattedAddress?.split(',')[0] ||
            'Selected Place';

          return NextResponse.json({
            success: true,
            data: {
              place_id: data.id,
              id: data.id,
              name: mainName,
              displayName: data.formattedAddress || mainName,
              address: data.formattedAddress || mainName,
              formattedAddress: data.formattedAddress || mainName,
              lat: data.location?.latitude,
              lng: data.location?.longitude,
              types: data.types || [],
              source: 'google_places_new',
            },
          });
        }
      } catch (err: any) {
        console.warn('[Logistics API] Google Places Details error:', err.message);
      }
    }

    return NextResponse.json(
      { success: false, error: 'Place details not found or provider unavailable' },
      { status: 404 }
    );
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
