import { useEffect, useState } from 'react'
import { useStored } from './preferences'
import { fetchForecast, initialWeatherLocation, isWeatherLocation, locationId, weatherLocationKey, type Weather, type WeatherLocation } from './weather'

const refreshInterval = 15 * 60 * 1000
const forecastCache = new Map<string, { weather: Weather; fetchedAt: number }>()

export function useWeatherLocation() {
  const [initial] = useState(initialWeatherLocation)
  return useStored(weatherLocationKey, initial, isWeatherLocation)
}

export function useForecast(location: WeatherLocation) {
  const key = locationId(location)
  const [result, setResult] = useState<{ key: string; weather?: Weather; failed: boolean }>()
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    async function update() {
      try {
        const weather = await fetchForecast(location, controller.signal)
        if (controller.signal.aborted) return
        forecastCache.set(key, { weather, fetchedAt: Date.now() })
        setResult({ key, weather, failed: false })
      } catch {
        if (!controller.signal.aborted) setResult({ key, failed: true })
      }
    }
    const cached = forecastCache.get(key)
    const remaining = cached ? refreshInterval - (Date.now() - cached.fetchedAt) : 0
    if (cached && remaining > 0) setResult({ key, weather: cached.weather, failed: false })
    else { setResult(undefined); void update() }
    let interval: number | undefined
    const timer = window.setTimeout(() => {
      void update()
      interval = window.setInterval(update, refreshInterval)
    }, remaining > 0 ? remaining : refreshInterval)
    return () => { controller.abort(); window.clearTimeout(timer); window.clearInterval(interval) }
  }, [key, location, attempt])

  return {
    weather: result?.key === key ? result.weather : undefined,
    failed: result?.key === key && result.failed,
    retry: () => setAttempt(current => current + 1),
  }
}
