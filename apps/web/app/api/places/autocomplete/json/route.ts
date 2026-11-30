import { NextRequest, NextResponse } from 'next/server'

const apiKey = () => process.env.GOOGLE_MAPS_SERVER_KEY ?? process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY!

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const input = searchParams.get('input')
  const language = searchParams.get('language') ?? 'fr'
  const components = searchParams.get('components') ?? ''

  if (!input) {
    return NextResponse.json({ predictions: [], status: 'INVALID_REQUEST' })
  }

  // Parse "country:fr" → ['fr']
  const regionCodes = components
    .split('|')
    .filter(p => p.startsWith('country:'))
    .map(p => p.replace('country:', ''))

  const body: Record<string, unknown> = { input, languageCode: language }
  if (regionCodes.length > 0) body.includedRegionCodes = regionCodes

  try {
    const res = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey(),
      },
      body: JSON.stringify(body),
    })

    const data = await res.json()

    if (!res.ok) {
      console.error('[places/autocomplete] API error:', JSON.stringify(data))
      return NextResponse.json({ predictions: [], status: 'REQUEST_DENIED' })
    }

    const predictions = (data.suggestions ?? []).map((s: any) => {
      const p = s.placePrediction
      return {
        description: p.text?.text ?? '',
        place_id: p.placeId ?? '',
        structured_formatting: {
          main_text: p.structuredFormat?.mainText?.text ?? '',
          secondary_text: p.structuredFormat?.secondaryText?.text ?? '',
        },
        types: p.types ?? [],
      }
    })

    return NextResponse.json({ predictions, status: 'OK' })
  } catch (err) {
    console.error('[places/autocomplete] fetch error:', err)
    return NextResponse.json({ predictions: [], status: 'UNKNOWN_ERROR' })
  }
}
