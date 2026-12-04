import { useMemo, type CSSProperties } from 'react'
import { Autocomplete, TextField, Typography, createFilterOptions } from '@mui/material'
import { SelectField } from './components'
import './display-controls.css'

const primaryColors = [
  { value: '#486747', label: '苔绿' },
  { value: '#455d92', label: '靛蓝' },
  { value: '#80515d', label: '莓红' },
  { value: '#765b36', label: '琥珀' },
  { value: '#006a6a', label: '松石' },
  { value: '#00639b', label: '海蓝' },
  { value: '#65558f', label: '鸢紫' },
  { value: '#984061', label: '玫瑰' },
  { value: '#a04132', label: '朱红' },
  { value: '#855318', label: '陶橙' },
  { value: '#626200', label: '橄榄' },
  { value: '#526070', label: '岩灰' },
]

type SelectionProps = { value: string; onChange: (value: string) => void }

export function PrimaryColorPicker({ value, onChange, disabled = false }: SelectionProps & { disabled?: boolean }) {
  const selected = value.toLowerCase()
  const colors = primaryColors.some(color => color.value === selected)
    ? primaryColors
    : [...primaryColors, { value: selected, label: '自定义' }]
  return <div className="ds-color-control">
    <SelectField
      label="主色"
      openBelow
      disabled={disabled}
      value={selected}
      onChange={onChange}
      options={colors}
      renderOption={color => <span className="ds-color-value">
        <span className="ds-color-swatch" aria-hidden="true" style={{ '--ds-swatch-color': color.value } as CSSProperties} />
        {color.label}
      </span>}
    />
  </div>
}

const cityAliases: Record<string, string[]> = {
  UTC: ['协调世界时', '世界标准时间', '格林尼治', 'GMT'],
  'Asia/Shanghai': ['北京', '上海', '中国', '北京时间', '广州', '深圳', '武汉', '重庆', '成都', '南京', '杭州', '西安', 'Beijing'],
  'Asia/Hong_Kong': ['香港'],
  'Asia/Macau': ['澳门'],
  'Asia/Taipei': ['台北', '台湾'],
  'Asia/Tokyo': ['东京', '日本'],
  'Asia/Seoul': ['首尔', '韩国'],
  'Asia/Singapore': ['新加坡'],
  'Asia/Kuala_Lumpur': ['吉隆坡', '马来西亚'],
  'Asia/Bangkok': ['曼谷', '泰国'],
  'Asia/Ho_Chi_Minh': ['胡志明市', '越南'],
  'Asia/Saigon': ['胡志明市', '西贡', '越南', 'Asia/Ho_Chi_Minh'],
  'Asia/Jakarta': ['雅加达', '印度尼西亚'],
  'Asia/Manila': ['马尼拉', '菲律宾'],
  'Asia/Kolkata': ['加尔各答', '新德里', '印度'],
  'Asia/Calcutta': ['加尔各答', '新德里', '印度', 'Asia/Kolkata'],
  'Asia/Dubai': ['迪拜', '阿联酋'],
  'Europe/London': ['伦敦', '英国'],
  'Europe/Paris': ['巴黎', '法国'],
  'Europe/Berlin': ['柏林', '德国'],
  'Europe/Rome': ['罗马', '意大利'],
  'Europe/Madrid': ['马德里', '西班牙'],
  'Europe/Moscow': ['莫斯科', '俄罗斯'],
  'America/New_York': ['纽约', '美国东部', '美东', '华盛顿', '波士顿'],
  'America/Chicago': ['芝加哥', '美国中部', '美中', '达拉斯'],
  'America/Denver': ['丹佛', '美国山地'],
  'America/Phoenix': ['凤凰城', '菲尼克斯', '亚利桑那'],
  'America/Los_Angeles': ['洛杉矶', '美国西部', '美西', '旧金山', '西雅图'],
  'America/Anchorage': ['安克雷奇', '阿拉斯加'],
  'America/Toronto': ['多伦多', '加拿大东部'],
  'America/Vancouver': ['温哥华', '加拿大西部'],
  'America/Sao_Paulo': ['圣保罗', '巴西'],
  'Pacific/Honolulu': ['檀香山', '火奴鲁鲁', '夏威夷'],
  'Pacific/Auckland': ['奥克兰', '新西兰'],
  'Australia/Sydney': ['悉尼', '澳大利亚东部'],
  'Australia/Melbourne': ['墨尔本'],
  'Australia/Perth': ['珀斯', '澳大利亚西部'],
  'Africa/Cairo': ['开罗', '埃及'],
  'Africa/Johannesburg': ['约翰内斯堡', '南非'],
}

type TimeZoneOption = { value: string; label: string; aliases: string[] }

function timeZoneOption(value: string): TimeZoneOption {
  if (value === 'system') return { value, label: '跟随系统', aliases: ['默认', '本地', '自动', 'system', 'local'] }
  const aliases = cityAliases[value] ?? []
  return { value, label: aliases[0] ? `${aliases[0]}（${value}）` : value.replaceAll('_', ' '), aliases }
}

function availableTimeZones() {
  try {
    return Intl.supportedValuesOf('timeZone')
  } catch {
    return Object.keys(cityAliases)
  }
}

const timeZones = ['system', ...new Set(['UTC', ...availableTimeZones()])].map(timeZoneOption)
const filterTimeZones = createFilterOptions<TimeZoneOption>({
  trim: true,
  stringify: option => `${option.label} ${option.value} ${option.value.replaceAll('_', ' ')} ${option.aliases.join(' ')}`,
})

export function TimeZoneSelect({ value, onChange }: SelectionProps) {
  const options = useMemo(() => timeZones.some(option => option.value === value) ? timeZones : [...timeZones, timeZoneOption(value)], [value])
  const selected = options.find(option => option.value === value)!
  return <Autocomplete<TimeZoneOption, false, true>
    fullWidth
    disableClearable
    openOnFocus
    selectOnFocus
    autoHighlight
    handleHomeEndKeys
    options={options}
    value={selected}
    onChange={(_, option) => onChange(option.value)}
    getOptionLabel={option => option.label}
    isOptionEqualToValue={(option, current) => option.value === current.value}
    filterOptions={filterTimeZones}
    openText="展开时区"
    closeText="收起时区"
    noOptionsText="没有匹配的时区，请尝试城市名或 IANA 名称。"
    slotProps={{ paper: { className: 'ds-time-zone-menu' }, listbox: { className: 'ds-time-zone-options' } }}
    renderInput={params => <TextField {...params} label="时区" placeholder="搜索城市或 IANA 时区" helperText="支持北京、纽约、Asia/Shanghai 等关键词" />}
  />
}
