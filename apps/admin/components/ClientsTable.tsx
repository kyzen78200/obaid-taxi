'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Star, AlertTriangle } from '@/components/Icons'

interface Client {
  id: string
  full_name: string | null
  phone: string | null
  loyalty_points: number | null
  created_at: string
  noShowCount: number
}

interface BulkAction {
  label: string
  className: string
  handler: (ids: string[]) => Promise<void>
}

export default function ClientsTable({ clients }: { clients: Client[] }) {
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [bulkError, setBulkError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  const allSelected = clients.length > 0 && selected.size === clients.length

  function toggleAll() {
    if (allSelected) {
      setSelected(new Set())
    } else {
      setSelected(new Set(clients.map(c => c.id)))
    }
  }

  function toggleOne(id: string) {
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function handleBulkDelete() {
    setBulkError(null)
    const ids = Array.from(selected)
    try {
      const res = await fetch('/api/admin/delete-clients-bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientIds: ids }),
      })
      const data = await res.json()
      if (!res.ok) {
        setBulkError(data.error ?? 'Erreur serveur')
      } else if (data.failed > 0) {
        setBulkError(`${data.failed} suppression(s) ont échoué sur ${ids.length}.`)
      }
    } catch {
      setBulkError('Erreur réseau')
    }
    setConfirmDelete(false)
    setSelected(new Set())
    startTransition(() => router.refresh())
  }

  // ── Bulk actions registry — add future actions here ──
  const bulkActions: BulkAction[] = [
    {
      label: 'Supprimer la sélection',
      className: 'bg-red-600 hover:bg-red-700 text-white',
      handler: async () => setConfirmDelete(true),
    },
  ]

  return (
    <>
      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b border-gray-100 bg-gray-50">
              <th className="pl-4 pr-2 py-3">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                />
              </th>
              <th className="px-6 py-3">Nom</th>
              <th className="px-6 py-3">Téléphone</th>
              <th className="px-6 py-3">Points</th>
              <th className="px-6 py-3">Inscrit le</th>
              <th className="px-6 py-3">Alertes</th>
              <th className="px-6 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {clients.map((client, i) => (
              <tr
                key={client.id}
                className={`hover:bg-blue-50 transition-colors ${
                  selected.has(client.id) ? 'bg-blue-50' : i % 2 === 0 ? 'bg-white' : 'bg-gray-50'
                }`}
              >
                <td className="pl-4 pr-2 py-4">
                  <input
                    type="checkbox"
                    checked={selected.has(client.id)}
                    onChange={() => toggleOne(client.id)}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                </td>
                <td className="px-6 py-4 font-medium text-gray-900">{client.full_name ?? '—'}</td>
                <td className="px-6 py-4 text-gray-600">{client.phone ?? '—'}</td>
                <td className="px-6 py-4">
                  <span className="text-yellow-700 font-medium flex items-center gap-1">
                    <Star className="w-3.5 h-3.5" /> {client.loyalty_points ?? 0}
                  </span>
                </td>
                <td className="px-6 py-4 text-gray-500 text-xs">
                  {new Date(client.created_at).toLocaleDateString('fr-FR')}
                </td>
                <td className="px-6 py-4">
                  {client.noShowCount > 0 && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                      <AlertTriangle className="w-3 h-3" /> {client.noShowCount} no-show
                    </span>
                  )}
                </td>
                <td className="px-6 py-4">
                  <Link href={`/clients/${client.id}`} className="text-blue-700 hover:text-blue-900 font-medium text-sm">
                    Voir →
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Floating action bar */}
      {selected.size > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 bg-gray-900 text-white px-5 py-3 rounded-2xl shadow-2xl">
          <span className="text-sm font-medium">
            {selected.size} client{selected.size > 1 ? 's' : ''} sélectionné{selected.size > 1 ? 's' : ''}
          </span>
          <div className="w-px h-5 bg-gray-600" />
          {bulkActions.map(action => (
            <button
              key={action.label}
              onClick={() => action.handler(Array.from(selected))}
              disabled={isPending}
              className={`text-sm font-medium px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50 ${action.className}`}
            >
              {action.label}
            </button>
          ))}
          <button
            onClick={() => setSelected(new Set())}
            className="text-gray-400 hover:text-white text-xs px-2 py-1 rounded transition-colors"
          >
            ✕
          </button>
        </div>
      )}

      {/* Bulk error */}
      {bulkError && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 bg-red-600 text-white text-sm px-4 py-2 rounded-xl shadow-lg">
          {bulkError}
        </div>
      )}

      {/* Delete confirmation modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md mx-4">
            <h2 className="text-lg font-bold text-gray-900 mb-2">
              Supprimer {selected.size} compte{selected.size > 1 ? 's' : ''} ?
            </h2>
            <p className="text-sm text-gray-600 mb-1">
              {selected.size} compte{selected.size > 1 ? 's client' : ' client'} seront définitivement supprimés.
            </p>
            <p className="text-sm text-gray-500 mb-6">
              L'historique des courses sera anonymisé et conservé. Cette action est irréversible.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setConfirmDelete(false)}
                disabled={isPending}
                className="text-gray-700 border border-gray-300 text-sm font-medium px-4 py-2 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
              >
                Annuler
              </button>
              <button
                onClick={handleBulkDelete}
                disabled={isPending}
                className="bg-red-600 hover:bg-red-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors disabled:opacity-50"
              >
                {isPending ? 'Suppression…' : `Confirmer (${selected.size})`}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
