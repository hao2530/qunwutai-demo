export type WeatherLocation = { name: string; region: string; latitude: number; longitude: number }
type WeatherHour = { time: string; temperature: number | null; condition: string }
export type Weather = {
  time: string; temperature: number; condition: string; high: number | null; low: number | null;
  feels: number | null; hours: WeatherHour[]
}

const defaultLocation = { name: '武汉', region: '湖北 · 中国', latitude: 30.58333, longitude: 114.26667 }
const legacyLocations: Record<string, WeatherLocation> = Object.fromEntries([
  defaultLocation,
  { name: '北京', region: '中国', latitude: 39.9042, longitude: 116.4074 },
  { name: '上海', region: '中国', latitude: 31.2304, longitude: 121.4737 },
  { name: '广州', region: '广东 · 中国', latitude: 23.1291, longitude: 113.2644 },
  { name: '深圳', region: '广东 · 中国', latitude: 22.5431, longitude: 114.0579 },
  { name: '成都', region: '四川 · 中国', latitude: 30.5728, longitude: 104.0668 },
  { name: '西安', region: '陕西 · 中国', latitude: 34.3416, longitude: 108.9398 },
].map(location => [location.name, location]))

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {}
}

const numberOrNull = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? value : null
const items = (value: unknown): unknown[] => Array.isArray(value) ? value : []
const localTime = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)
const conditions: Record<number, string> = {
  0: '晴', 1: '大部晴朗', 2: '多云', 3: '阴', 45: '雾', 48: '雾凇',
  51: '小毛毛雨', 53: '毛毛雨', 55: '较强毛毛雨', 56: '冻毛毛雨', 57: '冻毛毛雨',
  61: '小雨', 63: '中雨', 65: '大雨', 66: '冻雨', 67: '强冻雨',
  71: '小雪', 73: '中雪', 75: '大雪', 77: '雪粒', 80: '小阵雨', 81: '阵雨', 82: '强阵雨',
  85: '阵雪', 86: '强阵雪', 95: '雷暴', 96: '雷暴伴冰雹', 99: '强雷暴伴冰雹',
}
const conditionFor = (code: unknown) => typeof code === 'number' ? conditions[code] ?? '天气状况未知' : '天气状况未知'
export const temperatureLabel = (value: number | null, unit = '°') => value === null ? '—' : `${Math.round(value) || 0}${unit}`
export const weatherLocationKey = 'qw-md3-weather-location'
export const locationLabel = (location: WeatherLocation) => location.region ? `${location.name} · ${location.region}` : location.name
export const locationId = (location: WeatherLocation) => `${location.latitude},${location.longitude}`

export function isWeatherLocation(value: unknown): value is WeatherLocation {
  const location = record(value)
  const latitude = numberOrNull(location.latitude)
  const longitude = numberOrNull(location.longitude)
  return typeof location.name === 'string' && Boolean(location.name.trim()) && typeof location.region === 'string'
    && latitude !== null && Math.abs(latitude) <= 90 && longitude !== null && Math.abs(longitude) <= 180
}

export function initialWeatherLocation(): WeatherLocation {
  try {
    const previous: unknown = JSON.parse(window.localStorage.getItem('qw-md3-weather-city') ?? 'null')
    if (typeof previous === 'string' && Object.hasOwn(legacyLocations, previous)) return legacyLocations[previous]
  } catch { return defaultLocation }
  return defaultLocation
}

async function request(url: URL, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(9000)]) })
  if (!response.ok) throw new Error(`天气服务返回 ${response.status}`)
  return response.json()
}

const cityFeatures = new Set(['PPLC', 'PPLA', 'PPLA2'])
const areaSuffix = /(?:自治州|地区|盟|省|自治区|區|区|縣|县|旗|鄉|乡|鎮|镇|街道|村)$/u
const hanName = /^\p{Script=Han}{2,}$/u
const placeKey = (name: string) => name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim()
const cityKey = (name: string) => placeKey(name).replace(/市$/u, '')
const localDistricts: WeatherLocation[] = [
  { name: '长沙县', region: '长沙市 · 湖南', latitude: 28.24919, longitude: 113.07483 },
  { name: '岳麓区', region: '长沙市 · 湖南', latitude: 28.22444, longitude: 112.92889 },
]

async function lookupPlaces(name: string, signal: AbortSignal) {
  const url = new URL('https://geocoding-api.open-meteo.com/v1/search')
  url.search = new URLSearchParams({ name, count: '50', language: 'zh', format: 'json' }).toString()
  return items(record(await request(url, signal)).results)
}

export async function searchWeatherLocations(query: string, signal: AbortSignal): Promise<WeatherLocation[]> {
  const [term = '', qualifier = ''] = query.split(/[,，]/u).map(part => part.trim())
  if (term.length < 2) return []
  const isArea = hanName.test(term) && areaSuffix.test(term)
  const names = [term]
  if (hanName.test(term) && !isArea && cityKey(term).length >= 2) {
    names.push(term.endsWith('市') ? term.slice(0, -1) : `${term}市`)
  }
  const responses = await Promise.allSettled(names.map(name => lookupPlaces(qualifier ? `${name}, ${qualifier}` : name, signal)))
  signal.throwIfAborted()

  const candidates = responses.flatMap(response => response.status === 'fulfilled' ? response.value : []).flatMap(entry => {
    const { name, latitude, longitude, admin1, admin2, admin3, admin4, country, country_code, feature_code, population } = record(entry)
    if (typeof name !== 'string') return []
    const feature = typeof feature_code === 'string' ? feature_code : ''
    const size = numberOrNull(population) ?? 0
    const city = cityFeatures.has(feature) || (feature === 'PPLA3' && name.endsWith('市'))
      || (feature === 'PPL' && size >= (country_code === 'CN' ? 50_000 : 20_000))
    const exact = isArea ? placeKey(name) === placeKey(term) : cityKey(name) === cityKey(term)
    const locality = [
      ...(!city ? [admin4, admin3] : []), admin2, admin1, ...(country_code === 'CN' && admin1 ? [] : [country]),
    ].filter((part): part is string => typeof part === 'string' && !!part && cityKey(part) !== cityKey(name))
    const location = { name, latitude, longitude, region: [...new Set(locality)].join(' · ') }
    return isWeatherLocation(location) ? [{ location, city, exact, size }] : []
  })

  const exactCities = candidates.filter(item => item.city && item.exact)
  const cities = candidates.filter(item => item.city)
  const relevant = isArea ? candidates.filter(item => item.exact)
    : exactCities.length ? exactCities : cities.length ? cities : candidates
  relevant.sort((left, right) => Number(right.exact) - Number(left.exact) || right.size - left.size)

  const matches = new Map<string, WeatherLocation>()
  const coordinates = new Set<string>()
  for (const { location } of relevant) {
    const key = `${cityKey(location.name)}|${placeKey(location.region)}`
    if (matches.has(key) || coordinates.has(locationId(location))) continue
    matches.set(key, location)
    coordinates.add(locationId(location))
  }
  const fallback = localDistricts.find(location => location.name === term
    && (!qualifier || ['湖南', '湖南省', 'hunan', '中国', 'china', 'cn'].includes(placeKey(qualifier))))
  if (fallback && ![...matches.values()].some(location => location.region.split(' · ').includes('长沙市'))) {
    return [fallback, ...matches.values()].slice(0, 8)
  }
  const failure = responses.find(response => response.status === 'rejected')
  if (!matches.size && failure) throw failure.reason
  return [...matches.values()].slice(0, 8)
}

export function parseForecast(value: unknown): Weather {
  const data = record(value)
  const current = record(data.current)
  const hourly = record(data.hourly)
  const daily = record(data.daily)
  const currentTime = current.time
  const temperature = numberOrNull(current.temperature_2m)
  if (!localTime(currentTime) || temperature === null) throw new Error('天气服务缺少当前数据')
  const day = items(daily.time).indexOf(currentTime.slice(0, 10))
  const hourlyTemperatures = items(hourly.temperature_2m)
  const hourlyCodes = items(hourly.weather_code)
  const condition = conditionFor(current.weather_code)
  const upcoming = items(hourly.time).flatMap((time, index) => {
    if (!localTime(time) || time <= currentTime) return []
    return [{ time: time.slice(11), temperature: numberOrNull(hourlyTemperatures[index]), condition: conditionFor(hourlyCodes[index]) }]
  }).slice(0, 4)
  return {
    time: currentTime, temperature, condition, feels: numberOrNull(current.apparent_temperature),
    high: numberOrNull(items(daily.temperature_2m_max)[day]), low: numberOrNull(items(daily.temperature_2m_min)[day]),
    hours: [{ time: '现在', temperature, condition }, ...upcoming],
  }
}

export async function fetchForecast(location: WeatherLocation, signal: AbortSignal) {
  const url = new URL('https://api.open-meteo.com/v1/forecast')
  url.search = new URLSearchParams({
    latitude: String(location.latitude), longitude: String(location.longitude), timezone: 'auto', forecast_days: '2',
    current: 'temperature_2m,apparent_temperature,weather_code', hourly: 'temperature_2m,weather_code', daily: 'temperature_2m_max,temperature_2m_min',
  }).toString()
  return parseForecast(await request(url, signal))
}
