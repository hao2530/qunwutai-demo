import { afterEach, describe, expect, it, vi } from 'vitest'
import { isWeatherLocation, locationLabel, parseForecast, searchWeatherLocations, temperatureLabel } from './weather'

const changsha = { name: '长沙市', latitude: 28.19874, longitude: 112.97087, country_code: 'CN', admin1: '湖南', admin2: '长沙市', feature_code: 'PPLA', population: 3093980 }
const town = { name: '长沙', latitude: 31.1, longitude: 108.4, country_code: 'CN', admin1: '重庆市', admin2: '重庆市', feature_code: 'PPLA4', population: 47170 }

describe('天气地点搜索', () => {
  afterEach(() => vi.unstubAllGlobals())

  function mockPlaces(responses: Record<string, object[] | number>) {
    const fetchPlaces = vi.fn(async (url: URL) => {
      const results = responses[url.searchParams.get('name') ?? ''] ?? []
      return typeof results === 'number' ? new Response(null, { status: results }) : Response.json({ results })
    })
    vi.stubGlobal('fetch', fetchPlaces)
    return fetchPlaces
  }

  it.each(['长沙', '长沙市', 'Changsha'])('搜索 %s 只显示湖南长沙市，合并重复项', async query => {
    const fetchPlaces = mockPlaces({ 长沙: [town], 长沙市: [changsha], Changsha: [town, changsha, changsha] })
    const locations = await searchWeatherLocations(query, new AbortController().signal)
    expect(locations.map(locationLabel)).toEqual(['长沙市 · 湖南'])
    expect(locations[0]).toMatchObject({ latitude: changsha.latitude, longitude: changsha.longitude })
    if (query === '长沙') expect(fetchPlaces).toHaveBeenCalledTimes(2)
  })

  it('保留真正同名的城市并标注其上级地区', async () => {
    const paris = { name: 'Paris', feature_code: 'PPLA', latitude: 48.85, longitude: 2.35, admin1: 'Île-de-France', country: 'France' }
    const texas = { ...paris, feature_code: 'PPL', latitude: 33.66, longitude: -95.55, population: 24_000, admin1: 'Texas', country: 'United States' }
    mockPlaces({ Paris: [paris, texas] })
    const locations = await searchWeatherLocations('Paris', new AbortController().signal)
    expect(locations.map(locationLabel)).toEqual(expect.arrayContaining(['Paris · Île-de-France · France', 'Paris · Texas · United States']))
    expect(locations).toHaveLength(2)
  })

  it.each(['长沙县', '岳麓区'])('精确搜索 %s 不回退到市级坐标', async query => {
    mockPlaces({ [query]: [changsha, town] })
    const locations = await searchWeatherLocations(query, new AbortController().signal)
    expect(locations.map(locationLabel)).toEqual([`${query} · 长沙市 · 湖南`])
    expect(locations[0].longitude).not.toBe(changsha.longitude)
  })

  it('精确区县搜索保留同名区县的上级行政区', async () => {
    const district = { name: '朝阳区', latitude: 39.92, longitude: 116.44, country_code: 'CN', admin1: '北京市', feature_code: 'ADM3' }
    mockPlaces({ 朝阳区: [district, { ...district, latitude: 43.83, longitude: 125.29, admin2: '长春市', admin1: '吉林' }, town] })
    const locations = await searchWeatherLocations('朝阳区', new AbortController().signal)
    expect(locations.map(locationLabel)).toEqual(['朝阳区 · 北京市', '朝阳区 · 长春市 · 吉林'])
  })

  it('一条查询失败时仍可显示有效城市，全部失败时交给页面重试', async () => {
    mockPlaces({ 长沙: 503, 长沙市: [changsha], 未知区: 503 })
    await expect(searchWeatherLocations('长沙', new AbortController().signal)).resolves.toHaveLength(1)
    await expect(searchWeatherLocations('未知区', new AbortController().signal)).rejects.toThrow('503')
  })
})

describe('真实天气数据', () => {
  it('按当地时间使用当天高低温并保留跨午夜预报', () => {
    const result = parseForecast({
      current: { time: '2026-12-03T23:30', temperature_2m: 7.4, apparent_temperature: 5.7, weather_code: 61 },
      daily: { time: ['2026-12-03', '2026-12-04'], temperature_2m_max: [13, 15], temperature_2m_min: [6, 7] },
      hourly: { time: ['2026-12-03T23:00', '2026-12-04T00:00', '2026-12-04T01:00'], temperature_2m: [8, 7, 6], weather_code: [61, 80, 3] },
    })
    expect(result).toMatchObject({ temperature: 7.4, condition: '小雨', high: 13, low: 6, feels: 5.7 })
    expect(result.hours.map(hour => [hour.time, hour.condition])).toEqual([['现在', '小雨'], ['00:00', '小阵雨'], ['01:00', '阴']])
  })

  it('保留真实零值，不伪造缺失数据', () => {
    expect(() => parseForecast({ current: { time: '2026-12-03T23:30', temperature_2m: null } })).toThrow()
    const result = parseForecast({ current: { time: '2026-12-03T23:30', temperature_2m: 0, weather_code: 123 } })
    expect(result).toMatchObject({ temperature: 0, high: null, low: null, feels: null, condition: '天气状况未知' })
    expect(temperatureLabel(result.temperature)).toBe('0°')
    expect(temperatureLabel(result.high)).toBe('—')
  })

  it('拒绝错误的地区格式和坐标', () => {
    expect(isWeatherLocation({ name: '武汉', region: '湖北', latitude: 30.58, longitude: 114.27 })).toBe(true)
    expect(isWeatherLocation({ name: '武汉', region: '湖北', latitude: 91, longitude: 114.27 })).toBe(false)
    expect(isWeatherLocation({ name: '武汉', region: '湖北', latitude: 30.58, longitude: '114.27' })).toBe(false)
  })
})
