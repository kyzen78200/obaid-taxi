import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'

const PROXY_URL = 'https://otaxi.fr/api/places'

type Prediction = {
  place_id: string
  description: string
  structured_formatting: { main_text: string; secondary_text: string }
}

export type PlacesResult = {
  address: string
  coords: { lat: number; lng: number }
}

export type PlacesAutocompleteRef = {
  setAddressText: (text: string) => void
  clear: () => void
}

interface Props {
  placeholder: string
  onSelect: (result: PlacesResult) => void
}

export const PlacesAutocomplete = forwardRef<PlacesAutocompleteRef, Props>(
  ({ placeholder, onSelect }, ref) => {
    const [query, setQuery] = useState('')
    const [predictions, setPredictions] = useState<Prediction[]>([])
    const [loading, setLoading] = useState(false)
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

    useImperativeHandle(ref, () => ({
      setAddressText: (text: string) => {
        setQuery(text)
        setPredictions([])
      },
      clear: () => {
        setQuery('')
        setPredictions([])
      },
    }))

    async function fetchPredictions(input: string) {
      if (input.length < 2) { setPredictions([]); return }
      setLoading(true)
      try {
        const url = `${PROXY_URL}/autocomplete/json?input=${encodeURIComponent(input)}&language=fr&components=country:fr&key=x`
        const res = await fetch(url)
        const data = await res.json()
        setPredictions(data.status === 'OK' ? (data.predictions ?? []) : [])
      } catch {
        setPredictions([])
      } finally {
        setLoading(false)
      }
    }

    function handleChange(text: string) {
      setQuery(text)
      if (debounceRef.current) clearTimeout(debounceRef.current)
      debounceRef.current = setTimeout(() => fetchPredictions(text), 300)
    }

    async function handleSelect(prediction: Prediction) {
      setQuery(prediction.description)
      setPredictions([])
      try {
        const res = await fetch(`${PROXY_URL}/details/json?place_id=${prediction.place_id}&key=x`)
        const data = await res.json()
        if (data.status === 'OK' && data.result?.geometry?.location) {
          onSelect({
            address: prediction.description,
            coords: {
              lat: data.result.geometry.location.lat,
              lng: data.result.geometry.location.lng,
            },
          })
        }
      } catch {}
    }

    return (
      <View style={styles.container}>
        <TextInput
          value={query}
          onChangeText={handleChange}
          placeholder={placeholder}
          placeholderTextColor="#9CA3AF"
          style={styles.input}
          autoCorrect={false}
          autoComplete="off"
          returnKeyType="search"
        />
        {loading && (
          <ActivityIndicator
            size="small"
            color="#1D4ED8"
            style={styles.spinner}
          />
        )}
        {predictions.length > 0 && (
          <FlatList
            data={predictions}
            keyExtractor={item => item.place_id}
            keyboardShouldPersistTaps="handled"
            style={styles.list}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.row}
                onPress={() => handleSelect(item)}
              >
                <Text style={styles.mainText} numberOfLines={1}>
                  {item.structured_formatting.main_text}
                </Text>
                <Text style={styles.secondaryText} numberOfLines={1}>
                  {item.structured_formatting.secondary_text}
                </Text>
              </TouchableOpacity>
            )}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
          />
        )}
      </View>
    )
  }
)

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  input: {
    fontSize: 15,
    color: '#111827',
    height: 40,
    paddingHorizontal: 0,
  },
  spinner: {
    position: 'absolute',
    right: 0,
    top: 10,
  },
  list: {
    position: 'absolute',
    top: 44,
    left: -26,
    right: -8,
    backgroundColor: '#FFF',
    borderRadius: 8,
    zIndex: 100,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    maxHeight: 220,
  },
  row: {
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  mainText: {
    fontSize: 14,
    color: '#111827',
    fontWeight: '500',
  },
  secondaryText: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 1,
  },
  separator: {
    height: 1,
    backgroundColor: '#F3F4F6',
    marginHorizontal: 14,
  },
})
