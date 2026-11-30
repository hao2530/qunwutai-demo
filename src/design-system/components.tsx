import { useId, useRef, type ReactNode } from 'react'
import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Checkbox, Chip,
  Dialog as MaterialDialog, DialogActions, DialogContent, DialogTitle, Divider, FormControlLabel,
  IconButton as MaterialIconButton, MenuItem, Paper, Slider, Stack, Switch, TextField,
  ToggleButton, ToggleButtonGroup, Typography, Badge, Snackbar, Tooltip,
  type IconButtonProps, type TextFieldProps,
} from '@mui/material'
import { Icon, type IconName } from './icons'

export { Alert, Box, Button, Checkbox, Chip, Divider, FormControlLabel, Stack, Typography, Badge, Snackbar, Tooltip }
export function IconButton({ label, icon, ...props }: Omit<IconButtonProps, 'children'> & { label: string; icon: IconName }) {
  return <MaterialIconButton aria-label={label} title={label} {...props}><Icon name={icon} /></MaterialIconButton>
}
export function Field(props: TextFieldProps) { return <TextField fullWidth {...props} /> }
export function SelectField({ label, value, onChange, options, disabled, id }: { label: string; value: string; onChange: (value: string) => void; options: { value: string; label: string }[]; disabled?: boolean; id?: string }) {
  const generatedId = useId()
  return <TextField id={id ?? generatedId} label={label} select fullWidth value={value} disabled={disabled} onChange={event => onChange(event.target.value)}>
    {options.map(option => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)}
  </TextField>
}
export function Toggle({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (value: boolean) => void; disabled?: boolean }) {
  return <FormControlLabel className="ds-toggle" label={label} control={<Switch checked={checked} onChange={(_, value) => onChange(value)} disabled={disabled} slotProps={{ input: { 'aria-label': label } }} />} />
}
export function Range({ label, value, onChange, min = 0, max = 100, disabled }: { label: string; value: number; onChange: (value: number) => void; min?: number; max?: number; disabled?: boolean }) {
  const id = useId()
  return <div className="ds-range"><div className="ds-row-between"><Typography id={id}>{label}</Typography><output aria-live="polite">{value}%</output></div>
    <Slider aria-labelledby={id} value={value} min={min} max={max} disabled={disabled} onChange={(_, next) => onChange(Number(next))} valueLabelDisplay="auto" getAriaValueText={next => `${next}%`} />
  </div>
}
export function Section({ title, icon, children, defaultExpanded = false }: { title: string; icon?: IconName; children: ReactNode; defaultExpanded?: boolean }) {
  const id = useId()
  return <Accordion defaultExpanded={defaultExpanded}><AccordionSummary id={`${id}-heading`} aria-controls={`${id}-body`} expandIcon={<Icon name="expand" />}>{icon && <Icon name={icon} />}<Typography component="h2" variant="h2">{title}</Typography></AccordionSummary><AccordionDetails><div className="ds-page-stack">{children}</div></AccordionDetails></Accordion>
}
export function Surface({ children, className = '', component = 'div' }: { children: ReactNode; className?: string; component?: 'div' | 'li' | 'article' }) {
  return <Paper component={component} className={`ds-surface ${className}`}>{children}</Paper>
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
