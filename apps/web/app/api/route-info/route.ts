import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const origin = searchParams.get('origin')
  const destination = searchParams.get('destination')

  if (!origin || !destination) {
    return NextResponse.json({ error: 'Missing params' }, { status: 400 })
  }

  const apiKey = process.env.GOOGLE_MAPS_SERVER_KEY ?? process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY!

  function toWaypoint(value: string) {
    const parts = value.split(',')
    if (parts.length === 2) {
      const lat = parseFloat(parts[0])
      const lng = parseFloat(parts[1])
      if (!isNaN(lat) && !isNaN(lng)) {
        return { location: { latLng: { latitude: lat, longitude: lng } } }
      }
    }
    return { address: value }
  }

  const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline',
    },
    body: JSON.stringify({
      origin: toWaypoint(origin),
      destination: toWaypoint(destination),
      travelMode: 'DRIVE',
      routingPreference: 'TRAFFIC_UNAWARE',
    }),
  })

  const data = await res.json()

  if (!res.ok || !data.routes?.[0]) {
    console.error('[route-info] Routes API error:', JSON.stringify(data))
    return NextResponse.json({ error: data.error?.message ?? 'Routes API error' }, { status: 400 })
  }

  const route = data.routes[0]
  const durationSeconds = parseInt(route.duration ?? '0s', 10)
  return NextResponse.json({
    distance_km: Math.round((route.distanceMeters / 1000) * 10) / 10,
    duration_min: Math.round(durationSeconds / 60),
    polyline: route.polyline?.encodedPolyline ?? '',
  })
}
