import { useEffect, useState } from 'react'
import { Alert, Autocomplete, Button, Field, Typography } from '../design-system'
import { useWeatherLocation } from '../domain/useWeather'
import { locationId, locationLabel, searchWeatherLocations, type WeatherLocation } from '../domain/weather'

export function WeatherLocationSettings() {
  const location = useWeatherLocation()
  const [input, setInput] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ query: string; options: WeatherLocation[]; failed: boolean }>()
  const query = input.trim()
  const current = result?.query === query && query.length >= 2 ? result : undefined

  useEffect(() => {
    if (query.length < 2) return
    const controller = new AbortController()
    const delay = window.setTimeout(async () => {
      try {
        const options = await searchWeatherLocations(query, controller.signal)
        if (!controller.signal.aborted) setResult({ query, options, failed: false })
      } catch {
        if (!controller.signal.aborted) setResult({ query, options: [], failed: true })
      }
    }, 300)
    return () => { window.clearTimeout(delay); controller.abort() }
  }, [query, attempt])

  return <>
    <Autocomplete<WeatherLocation>
      fullWidth autoHighlight openOnFocus
      value={null}
      inputValue={input}
      onInputChange={(_, value, reason) => { if (reason === 'input' || reason === 'clear') setInput(value) }}
      onChange={(_, option) => { if (option) { location.setValue(option); setInput(''); setResult(undefined) } }}
      options={current?.options ?? []}
      filterOptions={options => options}
      getOptionLabel={locationLabel}
      getOptionKey={locationId}
      loading={query.length >= 2 && !current}
      loadingText="正在搜索天气地区…"
      noOptionsText={query.length < 2 ? '请输入至少两个字或字母' : current?.failed ? '暂时无法搜索地区' : '没有匹配地区，试试完整地名或上级城市。'}
      openText="展开地区搜索" closeText="收起地区搜索" clearText="清除搜索词"
      renderInput={params => <Field {...params} label="搜索天气地区" placeholder="例如：长沙市、岳麓区" helperText={`当前地区：${locationLabel(location.value)}`} />}
    />
    {current?.failed && <Alert severity="warning" action={<Button variant="text" size="small" onClick={() => { setResult(undefined); setAttempt(value => value + 1) }}>重试搜索</Button>}>地区搜索暂不可用，请检查网络。</Alert>}
    {location.error && <Alert severity="warning">{location.error}</Alert>}
    <Typography variant="caption" className="ds-muted">数据来源：Open-Meteo。无需开启设备定位。</Typography>
  </>
}
