import { createClient as createAdminClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/api-auth'

const supabaseAdmin = createAdminClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

export async function POST(req: NextRequest) {
  const { user, error } = await requireAdmin()
  if (error) return error

  let clientId: string
  try {
    const body = await req.json()
    clientId = body.clientId
  } catch {
    return NextResponse.json({ error: 'Corps de requête invalide' }, { status: 400 })
  }

  if (!clientId || typeof clientId !== 'string') {
    return NextResponse.json({ error: 'clientId manquant' }, { status: 400 })
  }

  // Guard: prevent admin from deleting another admin
  const { data: targetProfile } = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('id', clientId)
    .single()

  if (!targetProfile) {
    return NextResponse.json({ error: 'Client introuvable' }, { status: 404 })
  }
  if (targetProfile.role === 'admin') {
    return NextResponse.json({ error: 'Impossible de supprimer un compte admin' }, { status: 403 })
  }

  // Anonymize bookings (preserve history for accounting)
  const { error: e1 } = await supabaseAdmin
    .from('bookings')
    .update({ client_id: null, guest_name: 'Compte supprimé', guest_phone: '***', guest_email: null })
    .eq('client_id', clientId)
  if (e1) return NextResponse.json({ error: e1.message }, { status: 500 })

  const { error: e2 } = await supabaseAdmin.from('notification_preferences').delete().eq('user_id', clientId)
  if (e2) return NextResponse.json({ error: e2.message }, { status: 500 })

  const { error: e3 } = await supabaseAdmin.from('push_tokens').delete().eq('user_id', clientId)
  if (e3) return NextResponse.json({ error: e3.message }, { status: 500 })

  const { error: e4 } = await supabaseAdmin.from('loyalty_transactions').delete().eq('client_id', clientId)
  if (e4) return NextResponse.json({ error: e4.message }, { status: 500 })

  const { error: e5 } = await supabaseAdmin.from('profiles').delete().eq('id', clientId)
  if (e5) return NextResponse.json({ error: e5.message }, { status: 500 })

  const { error: e6 } = await supabaseAdmin.auth.admin.deleteUser(clientId)
  if (e6) return NextResponse.json({ error: e6.message }, { status: 500 })

  return NextResponse.json({ success: true })
}
