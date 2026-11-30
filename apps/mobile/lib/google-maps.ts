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
  const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': GOOGLE_MAPS_API_KEY,
      'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline',
    },
    body: JSON.stringify({
      origin: { location: { latLng: { latitude: origin.lat, longitude: origin.lng } } },
      destination: { location: { latLng: { latitude: destination.lat, longitude: destination.lng } } },
      travelMode: 'DRIVE',
      routingPreference: 'TRAFFIC_UNAWARE',
    }),
  })

  if (!res.ok) throw new Error('Erreur lors du calcul de l\'itinéraire')

  const data = await res.json()

  if (!data.routes?.length) {
    throw new Error('Impossible de calculer l\'itinéraire')
  }

  const route = data.routes[0]
  const durationSeconds = parseInt(route.duration ?? '0s', 10)

  return {
    distance_km: Math.round((route.distanceMeters / 1000) * 10) / 10,
    duration_min: Math.ceil(durationSeconds / 60),
    encoded_polyline: route.polyline?.encodedPolyline ?? '',
  }
}

export { GOOGLE_MAPS_API_KEY }
