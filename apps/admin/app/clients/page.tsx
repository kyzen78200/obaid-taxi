import { createClient } from '@/lib/supabase/server'
import AdminLayout from '@/components/AdminLayout'
import ClientsTable from '@/components/ClientsTable'
import Link from 'next/link'
import { User, Users, AlertTriangle } from '@/components/Icons'

const PAGE_SIZES = [10, 25, 50, 100, 200]
const DEFAULT_PAGE_SIZE = 30

interface SearchParams {
  search?: string
  page?: string
  limit?: string
  type?: string
}

export default async function ClientsPage({ searchParams }: { searchParams: SearchParams }) {
  const supabase = createClient()

  const search   = searchParams.search ?? ''
  const type     = searchParams.type   ?? 'all'
  const page     = Math.max(1, parseInt(searchParams.page  ?? '1', 10))
  const pageSize = PAGE_SIZES.includes(parseInt(searchParams.limit ?? '', 10))
    ? parseInt(searchParams.limit!, 10)
    : DEFAULT_PAGE_SIZE
  const offset   = (page - 1) * pageSize

  // ── Registered clients ──
  let profilesQuery = supabase
    .from('profiles')
    .select('id, full_name, phone, loyalty_points, created_at', { count: 'exact' })
    .eq('role', 'client')
    .order('created_at', { ascending: false })
    .range(offset, offset + pageSize - 1)

  if (search) {
    profilesQuery = profilesQuery.ilike('full_name', `%${search}%`)
  }

  // ── Guest clients ──
  let guestQuery = supabase
    .from('bookings')
    .select('guest_name, guest_phone, guest_email, created_at')
    .is('client_id', null)
    .not('guest_phone', 'is', null)
    .order('created_at', { ascending: false })
    .limit(500)

  if (search) {
    guestQuery = guestQuery.ilike('guest_name', `%${search}%`)
  }

  const [{ data: profiles, count: profileCount }, { data: guestBookings }] = await Promise.all([
    profilesQuery,
    guestQuery,
  ])

  // Deduplicate guests by phone number
  const seenPhones = new Set<string>()
  const guests: { name: string; phone: string; email: string | null; created_at: string }[] = []
  for (const b of guestBookings ?? []) {
    if (b.guest_phone && !seenPhones.has(b.guest_phone)) {
      seenPhones.add(b.guest_phone)
      guests.push({ name: b.guest_name ?? 'Invité', phone: b.guest_phone, email: b.guest_email ?? null, created_at: b.created_at })
    }
  }

  const totalRegistered = profileCount ?? 0
  const totalGuests     = guests.length
  const totalPages      = Math.max(1, Math.ceil(totalRegistered / pageSize))

  // ── No-show counts ──
  const profileIds = (profiles ?? []).map(p => p.id)
  let noShowMap: Record<string, number> = {}
  if (profileIds.length > 0) {
    const { data: noShows } = await supabase
      .from('bookings').select('client_id').in('client_id', profileIds).eq('status', 'no_show')
    for (const ns of noShows ?? []) {
      if (ns.client_id) noShowMap[ns.client_id] = (noShowMap[ns.client_id] ?? 0) + 1
    }
  }

  const guestPhones = guests.map(g => g.phone)
  let guestNoShowMap: Record<string, number> = {}
  if (guestPhones.length > 0) {
    const { data: guestNoShows } = await supabase
      .from('bookings').select('guest_phone').in('guest_phone', guestPhones).eq('status', 'no_show')
    for (const ns of guestNoShows ?? []) {
      if (ns.guest_phone) guestNoShowMap[ns.guest_phone] = (guestNoShowMap[ns.guest_phone] ?? 0) + 1
    }
  }

  // ── URL builder helpers ──
  const buildQs = (overrides: Record<string, string | number>) => {
    const base: Record<string, string> = {
      ...(search   ? { search }              : {}),
      ...(type !== 'all' ? { type }          : {}),
      ...(pageSize !== DEFAULT_PAGE_SIZE ? { limit: String(pageSize) } : {}),
      page: String(page),
    }
    const merged = { ...base, ...Object.fromEntries(Object.entries(overrides).map(([k, v]) => [k, String(v)])) }
    // Drop defaults to keep URLs clean
    if (merged.page === '1') delete merged.page
    if (merged.limit === String(DEFAULT_PAGE_SIZE)) delete merged.limit
    return '/clients' + (Object.keys(merged).length ? '?' + new URLSearchParams(merged).toString() : '')
  }

  const buildCsvHref = (t: string) => {
    const qs = new URLSearchParams({ ...(search ? { search } : {}), type: t, export: 'csv' }).toString()
    return `/clients/export?${qs}`
  }

  return (
    <AdminLayout>
      <div className="mb-6 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Clients</h1>
          <p className="text-sm text-gray-500 mt-1">
            {totalRegistered} compte{totalRegistered > 1 ? 's' : ''} enregistré{totalRegistered > 1 ? 's' : ''} · {totalGuests} invité{totalGuests > 1 ? 's' : ''}
          </p>
        </div>
        <Link href={buildCsvHref(type)} className="bg-green-700 hover:bg-green-800 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors">
          ↓ Exporter CSV
        </Link>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl shadow-sm p-4 mb-6">
        <form method="GET" className="flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-medium text-gray-600 mb-1">Rechercher</label>
            <input type="text" name="search" defaultValue={search}
              placeholder="Nom du client..."
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div className="flex-1 min-w-[160px]">
            <label className="block text-xs font-medium text-gray-600 mb-1">Type</label>
            <select name="type" defaultValue={type}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="all">Tous les clients</option>
              <option value="registered">Comptes enregistrés</option>
              <option value="guest">Invités uniquement</option>
            </select>
          </div>
          <div className="min-w-[130px]">
            <label className="block text-xs font-medium text-gray-600 mb-1">Afficher</label>
            <select name="limit" defaultValue={String(pageSize)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
              {PAGE_SIZES.map(s => (
                <option key={s} value={s}>{s} par page</option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <button type="submit" className="bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors">
              Filtrer
            </button>
            <Link href="/clients" className="text-gray-500 hover:text-gray-700 text-sm px-3 py-2 rounded-lg border border-gray-300 hover:bg-gray-50 transition-colors">
              Réinitialiser
            </Link>
          </div>
        </form>
      </div>

      <div className="space-y-6">

        {/* ── Registered clients ── */}
        {type !== 'guest' && (
          <div className="bg-white rounded-xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <User className="w-5 h-5 text-blue-600" />
                <h2 className="font-semibold text-gray-900">Comptes enregistrés</h2>
              </div>
              <span className="text-sm text-gray-400">
                {offset + 1}–{Math.min(offset + pageSize, totalRegistered)} sur {totalRegistered}
              </span>
            </div>

            {!profiles || profiles.length === 0 ? (
              <div className="px-6 py-8 text-center text-gray-400 text-sm">Aucun client enregistré</div>
            ) : (
              <ClientsTable
                clients={(profiles ?? []).map(c => ({ ...c, noShowCount: noShowMap[c.id] ?? 0 }))}
              />
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between gap-4">
                <span className="text-xs text-gray-400">
                  Page {page} sur {totalPages}
                </span>
                <div className="flex items-center gap-1">
                  {/* Previous */}
                  {page > 1 ? (
                    <Link href={buildQs({ page: page - 1 })} className="px-3 py-1.5 text-sm rounded-lg border border-gray-300 hover:bg-gray-50 text-gray-700 transition-colors">
                      ← Préc.
                    </Link>
                  ) : (
                    <span className="px-3 py-1.5 text-sm rounded-lg border border-gray-200 text-gray-300 cursor-not-allowed">← Préc.</span>
                  )}

                  {/* Page numbers */}
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter(p => p === 1 || p === totalPages || Math.abs(p - page) <= 2)
                    .reduce<(number | '…')[]>((acc, p, i, arr) => {
                      if (i > 0 && p - (arr[i - 1] as number) > 1) acc.push('…')
                      acc.push(p)
                      return acc
                    }, [])
                    .map((p, i) =>
                      p === '…' ? (
                        <span key={`ellipsis-${i}`} className="px-2 text-gray-400 text-sm">…</span>
                      ) : (
                        <Link
                          key={p}
                          href={buildQs({ page: p })}
                          className={`px-3 py-1.5 text-sm rounded-lg border transition-colors ${
                            p === page
                              ? 'bg-blue-700 text-white border-blue-700'
                              : 'border-gray-300 hover:bg-gray-50 text-gray-700'
                          }`}
                        >
                          {p}
                        </Link>
                      )
                    )
                  }

                  {/* Next */}
                  {page < totalPages ? (
                    <Link href={buildQs({ page: page + 1 })} className="px-3 py-1.5 text-sm rounded-lg border border-gray-300 hover:bg-gray-50 text-gray-700 transition-colors">
                      Suiv. →
                    </Link>
                  ) : (
                    <span className="px-3 py-1.5 text-sm rounded-lg border border-gray-200 text-gray-300 cursor-not-allowed">Suiv. →</span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── Guest clients ── */}
        {type !== 'registered' && (
          <div className="bg-white rounded-xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-gray-500" />
                <h2 className="font-semibold text-gray-900">Clients invités</h2>
              </div>
              <span className="text-sm text-gray-400">{totalGuests}</span>
            </div>

            {guests.length === 0 ? (
              <div className="px-6 py-8 text-center text-gray-400 text-sm">Aucun client invité</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b border-gray-100 bg-gray-50">
                      <th className="px-6 py-3">Nom</th>
                      <th className="px-6 py-3">Téléphone</th>
                      <th className="px-6 py-3">Email</th>
                      <th className="px-6 py-3">Alertes</th>
                      <th className="px-6 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {guests.map((guest, i) => {
                      const noShowCount = guestNoShowMap[guest.phone] ?? 0
                      return (
                        <tr key={guest.phone} className={`hover:bg-blue-50 transition-colors ${i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
                          <td className="px-6 py-4 font-medium text-gray-900">{guest.name}</td>
                          <td className="px-6 py-4 text-gray-600">{guest.phone}</td>
                          <td className="px-6 py-4 text-gray-500">{guest.email ?? '—'}</td>
                          <td className="px-6 py-4">
                            {noShowCount > 0 && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                                <AlertTriangle className="w-3 h-3" /> {noShowCount} no-show
                              </span>
                            )}
                          </td>
                          <td className="px-6 py-4">
                            <Link href={`/clients/guest?phone=${encodeURIComponent(guest.phone)}`} className="text-blue-700 hover:text-blue-900 font-medium text-sm">
                              Voir →
                            </Link>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </AdminLayout>
  )
}
