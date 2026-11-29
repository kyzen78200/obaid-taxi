import { NextRequest, NextResponse } from 'next/server'

const ADMIN_URL = process.env.NEXT_PUBLIC_ADMIN_URL ?? 'https://admin.otaxi.fr'

export async function POST(req: NextRequest) {
  const { bookingId } = await req.json()
  if (!bookingId) return NextResponse.json({ error: 'bookingId requis' }, { status: 400 })

  const secret = process.env.BOOKING_NOTIFY_SECRET
  if (!secret) {
    console.error('[notify-booking] BOOKING_NOTIFY_SECRET not set')
    return NextResponse.json({ ok: true })
  }

  try {
    await fetch(`${ADMIN_URL}/api/notify/booking-created`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Secret ${secret}`,
      },
      body: JSON.stringify({ bookingId }),
    })
  } catch (err) {
    console.error('[notify-booking] Failed to reach admin:', err)
  }

  return NextResponse.json({ ok: true })
}
