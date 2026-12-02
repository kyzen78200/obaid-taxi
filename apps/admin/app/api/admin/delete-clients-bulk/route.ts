import { createClient as createAdminClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/api-auth'

const supabaseAdmin = createAdminClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

async function deleteOne(clientId: string): Promise<string | null> {
  const { data: profile } = await supabaseAdmin
    .from('profiles').select('role').eq('id', clientId).single()
  if (!profile) return 'introuvable'
  if (profile.role === 'admin') return 'compte admin ignoré'

  const { error: e1 } = await supabaseAdmin
    .from('bookings')
    .update({ client_id: null, guest_name: 'Compte supprimé', guest_phone: '***', guest_email: null })
    .eq('client_id', clientId)
  if (e1) return e1.message

  await supabaseAdmin.from('notification_preferences').delete().eq('user_id', clientId)
  await supabaseAdmin.from('push_tokens').delete().eq('user_id', clientId)

  const { error: e4 } = await supabaseAdmin.from('loyalty_transactions').delete().eq('client_id', clientId)
  if (e4) return e4.message

  const { error: e5 } = await supabaseAdmin.from('profiles').delete().eq('id', clientId)
  if (e5) return e5.message

  const { error: e6 } = await supabaseAdmin.auth.admin.deleteUser(clientId)
  if (e6) return e6.message

  return null
}

export async function POST(req: NextRequest) {
  const { error } = await requireAdmin()
  if (error) return error

  let clientIds: string[]
  try {
    const body = await req.json()
    clientIds = body.clientIds
  } catch {
    return NextResponse.json({ error: 'Corps de requête invalide' }, { status: 400 })
  }

  if (!Array.isArray(clientIds) || clientIds.length === 0) {
    return NextResponse.json({ error: 'clientIds manquant ou vide' }, { status: 400 })
  }
  if (clientIds.length > 500) {
    return NextResponse.json({ error: 'Maximum 500 suppressions par appel' }, { status: 400 })
  }

  let success = 0
  const failures: { id: string; reason: string }[] = []

  for (const id of clientIds) {
    // Petit délai pour éviter le rate-limit Supabase auth
    if (success + failures.length > 0) {
      await new Promise(r => setTimeout(r, 150))
    }
    const err = await deleteOne(id)
    if (err) failures.push({ id, reason: err })
    else success++
  }

  return NextResponse.json({ success, failed: failures.length, failures })
}
