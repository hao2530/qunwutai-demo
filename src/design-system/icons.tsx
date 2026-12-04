import { createContext, useContext, type ReactNode } from 'react'
import TodayRounded from '@mui/icons-material/TodayRounded'
import CalendarMonthRounded from '@mui/icons-material/CalendarMonthRounded'
import InboxRounded from '@mui/icons-material/InboxRounded'
import HubRounded from '@mui/icons-material/HubRounded'
import NotificationsRounded from '@mui/icons-material/NotificationsRounded'
import PaletteRounded from '@mui/icons-material/PaletteRounded'
import StorageRounded from '@mui/icons-material/StorageRounded'
import AddRounded from '@mui/icons-material/AddRounded'
import CloseRounded from '@mui/icons-material/CloseRounded'
import CheckRounded from '@mui/icons-material/CheckRounded'
import ArchiveRounded from '@mui/icons-material/ArchiveRounded'
import SearchRounded from '@mui/icons-material/SearchRounded'
import ChevronLeftRounded from '@mui/icons-material/ChevronLeftRounded'
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded'
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded'
import DownloadRounded from '@mui/icons-material/DownloadRounded'
import UploadRounded from '@mui/icons-material/UploadRounded'
import LanguageRounded from '@mui/icons-material/LanguageRounded'
import SettingsRounded from '@mui/icons-material/SettingsRounded'
import LinkRounded from '@mui/icons-material/LinkRounded'
import MoreHorizRounded from '@mui/icons-material/MoreHorizRounded'
import ScheduleRounded from '@mui/icons-material/ScheduleRounded'
import LocationOnRounded from '@mui/icons-material/LocationOnRounded'
import RestoreRounded from '@mui/icons-material/RestoreRounded'
import LightModeRounded from '@mui/icons-material/LightModeRounded'
import DarkModeRounded from '@mui/icons-material/DarkModeRounded'
import BrightnessAutoRounded from '@mui/icons-material/BrightnessAutoRounded'
import InfoRounded from '@mui/icons-material/InfoRounded'
import WarningRounded from '@mui/icons-material/WarningRounded'
import MenuBookRounded from '@mui/icons-material/MenuBookRounded'
import DeleteRounded from '@mui/icons-material/DeleteRounded'
import DragIndicatorRounded from '@mui/icons-material/DragIndicatorRounded'
import type { SvgIconProps } from '@mui/material/SvgIcon'
import SvgIcon from '@mui/material/SvgIcon'
import { CalendarDays, Calendar, Inbox, Network, Bell, Palette, Database, Plus, X, Check, Archive, Search, ChevronLeft, ChevronRight, ChevronDown, Download, Upload, Globe, Settings, Link, Ellipsis, Clock, MapPin, RotateCcw, Sun, Moon, Monitor, Info, TriangleAlert, BookOpen, Trash2, GripVertical } from 'lucide-react'

const icons = {
  today: TodayRounded, calendar: CalendarMonthRounded, tasks: InboxRounded, sources: HubRounded,
  bell: NotificationsRounded, display: PaletteRounded, data: StorageRounded, add: AddRounded,
  close: CloseRounded, check: CheckRounded, archive: ArchiveRounded, search: SearchRounded,
  back: ChevronLeftRounded, forward: ChevronRightRounded, expand: ExpandMoreRounded,
  download: DownloadRounded, upload: UploadRounded, palette: PaletteRounded, language: LanguageRounded,
  settings: SettingsRounded, link: LinkRounded, more: MoreHorizRounded, clock: ScheduleRounded,
  location: LocationOnRounded, restore: RestoreRounded, sun: LightModeRounded, moon: DarkModeRounded,
  system: BrightnessAutoRounded, info: InfoRounded, warning: WarningRounded, book: MenuBookRounded, delete: DeleteRounded, drag: DragIndicatorRounded,
} as const

export type IconName = keyof typeof icons
const outlineIcons = {
  today: CalendarDays, calendar: Calendar, tasks: Inbox, sources: Network, bell: Bell, display: Palette, data: Database,
  add: Plus, close: X, check: Check, archive: Archive, search: Search, back: ChevronLeft, forward: ChevronRight, expand: ChevronDown,
  download: Download, upload: Upload, palette: Palette, language: Globe, settings: Settings, link: Link, more: Ellipsis, clock: Clock,
  location: MapPin, restore: RotateCcw, sun: Sun, moon: Moon, system: Monitor, info: Info, warning: TriangleAlert, book: BookOpen, delete: Trash2, drag: GripVertical,
} satisfies Record<IconName, typeof Plus>
const IconContext = createContext<'rounded' | 'outline'>('rounded')
export function IconProvider({ children, family = 'rounded' }: { children: ReactNode; family?: 'rounded' | 'outline' }) {
  return <IconContext.Provider value={family}>{children}</IconContext.Provider>
}
export function Icon({ name, ...props }: { name: IconName } & SvgIconProps) {
  const family = useContext(IconContext)
  if (family === 'outline') return <SvgIcon component={outlineIcons[name]} inheritViewBox aria-hidden="true" focusable="false" {...props} sx={{ fill: 'none', ...props.sx }} />
  const Component = icons[name]
  return <Component aria-hidden="true" focusable="false" fontSize="medium" {...props} />
}
