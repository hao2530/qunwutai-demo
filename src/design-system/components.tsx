import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Autocomplete, Box, Button, Checkbox, Chip,
  Dialog as MaterialDialog, DialogActions, DialogContent, DialogTitle, Divider, FormControlLabel,
  IconButton as MaterialIconButton, MenuItem, Paper, Slider, Stack, Switch, TextField,
  ToggleButton, ToggleButtonGroup, Typography, Badge, Snackbar, Tooltip,
  type IconButtonProps, type TextFieldProps,
} from '@mui/material'
import { Icon, type IconName } from './icons'
import { useDesign } from './DesignProvider'
import { GlassMaterial } from './GlassMaterial'

export { Alert, Autocomplete, Box, Button, Checkbox, Chip, Divider, FormControlLabel, Stack, Typography, Badge, Snackbar, Tooltip }
export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return <header className="ds-page-header"><Typography component="h1" variant="h1">{title}</Typography>{children}</header>
}
export function IconButton({ label, icon, ...props }: Omit<IconButtonProps, 'children'> & { label: string; icon: IconName }) {
  return <MaterialIconButton aria-label={label} title={label} {...props}><Icon name={icon} /></MaterialIconButton>
}
export function Field(props: TextFieldProps) { return <TextField fullWidth {...props} /> }
function FieldCaption({ id, htmlFor, children, required }: { id?: string; htmlFor?: string; children: ReactNode; required?: boolean }) {
  return <Typography component="label" variant="subtitle2" id={id} htmlFor={htmlFor}>{children}{required && <span aria-hidden="true"> *</span>}</Typography>
}
export function StackedField({ label, id, ...props }: Omit<TextFieldProps, 'label'> & { label: string }) {
  const generatedId = useId()
  const fieldId = id ?? generatedId
  return <div className="ds-stacked-field"><FieldCaption htmlFor={fieldId} required={props.required}>{label}</FieldCaption><Field id={fieldId} {...props} /></div>
}
type SelectOption = { value: string; label: string }

export function SelectField({ label, value, onChange, options, disabled, id, stacked = false, renderOption, openBelow = false }: { label: string; value: string; onChange: (value: string) => void; options: readonly SelectOption[]; disabled?: boolean; id?: string; stacked?: boolean; renderOption?: (option: SelectOption) => ReactNode; openBelow?: boolean }) {
  const generatedId = useId()
  const fieldId = id ?? generatedId
  const fieldRef = useRef<HTMLDivElement>(null)
  const [menuMaxHeight, setMenuMaxHeight] = useState<number>()
  const fitMenuBelow = useCallback((opening = false) => {
    const combobox = fieldRef.current?.querySelector('[role="combobox"]')
    const anchor = combobox?.parentElement
    if (!anchor || (!opening && combobox.getAttribute('aria-expanded') !== 'true')) return

    const bottomGutter = 16
    const availableHeight = () => Math.floor(window.innerHeight - anchor.getBoundingClientRect().bottom - bottomGutter)
    if (availableHeight() < Math.min(144, window.innerHeight / 3)) {
      anchor.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })
    }
    setMenuMaxHeight(Math.max(0, availableHeight()))
  }, [])
  useEffect(() => {
    if (!openBelow) return
    const handleResize = () => fitMenuBelow()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [fitMenuBelow, openBelow])

  const field = <TextField ref={openBelow ? fieldRef : undefined} id={fieldId} label={stacked ? undefined : label} select fullWidth value={value} disabled={disabled} onChange={event => onChange(event.target.value)} slotProps={{ select: {
    ...(stacked ? { labelId: `${fieldId}-caption` } : {}),
    ...(openBelow ? {
      onOpen: () => fitMenuBelow(true),
      MenuProps: {
        anchorOrigin: { vertical: 'bottom', horizontal: 'center' },
        transformOrigin: { vertical: 'top', horizontal: 'center' },
        marginThreshold: null,
        slotProps: { paper: { style: { maxHeight: menuMaxHeight } } },
      },
    } : {}),
  } }}>
    {options.map(option => <MenuItem key={option.value} value={option.value} style={{ minHeight: 'var(--ds-target, 48px)' }}>{renderOption?.(option) ?? option.label}</MenuItem>)}
  </TextField>
  return stacked ? <div className="ds-stacked-field"><FieldCaption id={`${fieldId}-caption`}>{label}</FieldCaption>{field}</div> : field
}
export function Toggle({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (value: boolean) => void; disabled?: boolean }) {
  return <FormControlLabel className="ds-toggle" label={label} labelPlacement="start" control={<Switch checked={checked} onChange={(_, value) => onChange(value)} disabled={disabled} slotProps={{ input: { 'aria-label': label } }} />} />
}
export function Range({ label, value, onChange, min = 0, max = 100, disabled }: { label: string; value: number; onChange: (value: number) => void; min?: number; max?: number; disabled?: boolean }) {
  const id = useId()
  return <div className="ds-range"><div className="ds-row-between"><Typography id={id}>{label}</Typography><output aria-live="polite">{value}%</output></div>
    <Slider aria-labelledby={id} value={value} min={min} max={max} disabled={disabled} onChange={(_, next) => onChange(Number(next))} valueLabelDisplay="auto" getAriaValueText={next => `${next}%`} />
  </div>
}
export function Section({ title, icon, children, defaultExpanded = false }: { title: string; icon?: IconName; children: ReactNode; defaultExpanded?: boolean }) {
  const id = useId()
  return <Accordion defaultExpanded={defaultExpanded} slots={{ heading: 'div' }}><AccordionSummary id={`${id}-heading`} aria-controls={`${id}-body`} expandIcon={<Icon name="expand" />}>{icon && <Icon name={icon} />}<Typography component="h2" variant="h2">{title}</Typography></AccordionSummary><AccordionDetails><div className="ds-page-stack">{children}</div></AccordionDetails></Accordion>
}
export function Surface({ children, className = '', component = 'div', glass = false }: { children: ReactNode; className?: string; component?: 'div' | 'li' | 'article'; glass?: boolean }) {
  const { tokens } = useDesign()
  return <Paper component={component} className={`ds-surface ${glass ? 'ds-glassable is-glass' : ''} ${className}`}>
    {glass && <GlassMaterial radius={tokens.radius.large} variant="surface" />}
    {children}
  </Paper>
}
export function EmptyState({ title }: { title: string }) { return <div className="ds-empty"><Icon name="check" /><Typography component="h2" variant="h2">{title}</Typography></div> }
export function Tabs({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: { value: string; label: string; count?: number }[] }) {
  return <ToggleButtonGroup aria-label={label} exclusive value={value} onChange={(_, next) => { if (next !== null) onChange(next) }}>{options.map(option => <ToggleButton key={option.value} value={option.value} aria-label={option.count === undefined ? option.label : `${option.label} ${option.count}`}>{option.label}{option.count !== undefined && <span className="ds-count">{option.count}</span>}</ToggleButton>)}</ToggleButtonGroup>
}
export function Dialog({ open, title, onClose, children, actions }: { open: boolean; title: string; onClose: () => void; children: ReactNode; actions?: ReactNode }) {
  const id = useId()
  return <MaterialDialog open={open} onClose={onClose} fullWidth maxWidth="sm" aria-labelledby={id} onTransitionExited={() => {
    if (document.activeElement === document.body) document.querySelector<HTMLElement>('main[tabindex="-1"]')?.focus({ preventScroll: true })
  }}>
    <DialogTitle id={`${id}-header`} component="div" className="ds-dialog-title"><Typography id={id} component="h2" variant="h2">{title}</Typography><IconButton label="关闭" icon="close" onClick={onClose} /></DialogTitle>
    <DialogContent dividers><div className="ds-page-stack">{children}</div></DialogContent>{actions && <DialogActions className="ds-dialog-actions">{actions}</DialogActions>}
  </MaterialDialog>
}
export function FilePicker({ label, accept, onChange, disabled }: { label: string; accept: string; onChange: (file: File) => void; disabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  return <><Button variant="outlined" disabled={disabled} startIcon={<Icon name="upload" />} onClick={() => input.current?.click()}>{label}</Button><input ref={input} hidden type="file" accept={accept} disabled={disabled} aria-label={label} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) onChange(file) }} /></>
}
