import { NextRequest, NextResponse } from 'next/server'

const apiKey = () => process.env.GOOGLE_MAPS_SERVER_KEY ?? process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY!

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const placeId = searchParams.get('place_id')

  if (!placeId) {
    return NextResponse.json({ status: 'INVALID_REQUEST' }, { status: 400 })
  }

  try {
    const res = await fetch(`https://places.googleapis.com/v1/places/${placeId}`, {
      headers: {
        'X-Goog-Api-Key': apiKey(),
        'X-Goog-FieldMask': 'id,displayName,formattedAddress,location',
      },
    })

    const data = await res.json()

    if (!res.ok) {
      console.error('[places/details] API error:', JSON.stringify(data))
      return NextResponse.json({ status: 'NOT_FOUND' }, { status: 404 })
    }

    return NextResponse.json({
      result: {
        place_id: data.id ?? placeId,
        name: data.displayName?.text ?? '',
        formatted_address: data.formattedAddress ?? '',
        geometry: {
          location: {
            lat: data.location?.latitude ?? 0,
            lng: data.location?.longitude ?? 0,
          },
        },
      },
      status: 'OK',
    })
  } catch (err) {
    console.error('[places/details] fetch error:', err)
    return NextResponse.json({ status: 'UNKNOWN_ERROR' }, { status: 500 })
  }
}
