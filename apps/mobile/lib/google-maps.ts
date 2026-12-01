import Constants from 'expo-constants'

const GOOGLE_MAPS_API_KEY =
  Constants.expoConfig?.extra?.googleMapsApiKey
  ?? process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY!

export interface RouteInfo {
  distance_km: number
  duration_min: number
  encoded_polyline: string
}

/**
 * Récupère la distance (km), la durée estimée (min) et le tracé encodé
 * entre deux points via l'API Google Directions.
 *
 * @param origin - Coordonnées du point de départ
 * @param destination - Coordonnées du point d'arrivée
 * @returns Infos de trajet incluant la polyline encodée pour l'affichage sur carte
 * @throws Error si la requête HTTP échoue ou si Google Directions retourne un status != 'OK'
 *         (ex : ZERO_RESULTS si les deux points sont inaccessibles, REQUEST_DENIED si la clé est invalide)
 */
export async function getRouteInfo(
  origin: { lat: number; lng: number },
  destination: { lat: number; lng: number }
): Promise<RouteInfo> {
  const params = new URLSearchParams({
    origin: `${origin.lat},${origin.lng}`,
    destination: `${destination.lat},${destination.lng}`,
  })
  const url = `https://otaxi.fr/api/route-info?${params}`
  console.log('[getRouteInfo] calling', url)

  let res: Response
  try {
    res = await fetch(url)
  } catch (err) {
    console.error('[getRouteInfo] fetch failed (réseau) :', err)
    throw new Error(`Réseau: impossible de joindre le serveur`)
  }

  console.log('[getRouteInfo] status', res.status)

  if (!res.ok) {
    const text = await res.text().catch(() => '(no body)')
    console.error('[getRouteInfo] HTTP error', res.status, text)
    throw new Error(`Erreur serveur ${res.status}: ${text.slice(0, 120)}`)
  }

  const data = await res.json()
  console.log('[getRouteInfo] response', JSON.stringify(data))

  if (data.error) throw new Error(`API: ${data.error}`)

  return {
    distance_km: data.distance_km,
    duration_min: data.duration_min,
    encoded_polyline: data.polyline ?? '',
  }
}

export { GOOGLE_MAPS_API_KEY }
