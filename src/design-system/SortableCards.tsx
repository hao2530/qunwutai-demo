import { useState, type ReactNode } from 'react'
import { DndContext, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, pointerWithin, useDroppable, useSensor, useSensors, type CollisionDetection, type KeyboardCoordinateGetter } from '@dnd-kit/core'
import { SortableContext, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Menu, MenuItem, ToggleButton, ToggleButtonGroup } from '@mui/material'
import { IconButton } from './components'
import { useDesign } from './DesignProvider'
import './sortable-cards.css'

type Card = { id: string; label: string }
type Status = { value: string; label: string; count: number }
type Controls = { dragHandle: ReactNode; moveMenu: ReactNode }
type Props = {
  cards: Card[]; status: string; statuses: Status[]; filters?: ReactNode; empty?: ReactNode
  onStatusChange: (value: string) => void
  onMove: (id: string, overId: string) => void
  onDropStatus: (id: string, status: string) => void
  renderCard: (id: string, controls: Controls) => ReactNode
}

const collisionDetection: CollisionDetection = args => args.pointerCoordinates
  ? pointerWithin(args)
  : closestCenter({ ...args, droppableContainers: args.droppableContainers.filter(item => item.data.current?.kind !== 'status') })

const cardKeyboardCoordinates: KeyboardCoordinateGetter = (event, args) => sortableKeyboardCoordinates(event, {
  ...args,
  context: { ...args.context, droppableRects: new Map([...args.context.droppableRects].filter(([id]) => args.context.droppableContainers.get(id)?.data.current?.kind !== 'status')) },
})

function StatusTarget({ option, selected, onSelect }: { option: Status; selected: boolean; onSelect: () => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: `status:${option.value}`, data: { kind: 'status', value: option.value, label: option.label } })
  return <ToggleButton ref={setNodeRef} value={option.value} selected={selected} onClick={onSelect} aria-label={`${option.label} ${option.count}`} className={`ds-status-drop${isOver ? ' is-over' : ''}`}>{option.label}<span className="ds-count">{option.count}</span></ToggleButton>
}

function SortableCard({ card, index, ...props }: Props & { card: Card; index: number }) {
  const { reducedMotion } = useDesign()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: card.id, data: { label: card.label }, transition: reducedMotion ? null : { duration: 160, easing: 'cubic-bezier(0.2,0,0,1)' } })
  const move = (offset: number) => { setAnchor(null); props.onMove(card.id, props.cards[index + offset].id) }
  return <div ref={setNodeRef} data-task-id={card.id} className={`ds-sortable-card${isDragging ? ' is-dragging' : ''}`} style={{ transform: CSS.Transform.toString(transform), transition }}>
    {props.renderCard(card.id, {
      dragHandle: <IconButton ref={setActivatorNodeRef} {...attributes} {...listeners} aria-roledescription="可排序事项" label={`拖动：${card.label}`} icon="drag" className="ds-drag-handle" />,
      moveMenu: <><IconButton label={`调整：${card.label}`} icon="more" aria-haspopup="menu" aria-expanded={Boolean(anchor)} onClick={event => setAnchor(event.currentTarget)} /><Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)} slotProps={{ list: { 'aria-label': `调整：${card.label}` } }}>
        <MenuItem disabled={index === 0} onClick={() => move(-1)}>上移</MenuItem><MenuItem disabled={index === props.cards.length - 1} onClick={() => move(1)}>下移</MenuItem>
        {props.statuses.map(option => <MenuItem key={option.value} disabled={option.value === props.status} onClick={() => { setAnchor(null); props.onDropStatus(card.id, option.value) }}>{option.value === 'completed' ? '标记完成' : `移至${option.label}`}</MenuItem>)}
      </Menu></>,
    })}
  </div>
}

export function SortableCards(props: Props) {
  const [dragging, setDragging] = useState(false)
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 8 } }), useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }), useSensor(KeyboardSensor, { coordinateGetter: cardKeyboardCoordinates }))
  const name = (id: string | number) => props.cards.find(card => card.id === id)?.label ?? '事项'
  const dropStatus = (id: string, status: string) => {
    props.onDropStatus(id, status)
    if (status !== props.status) requestAnimationFrame(() => document.querySelector<HTMLElement>('main')?.focus({ preventScroll: true }))
  }
  return <DndContext sensors={sensors} collisionDetection={collisionDetection} accessibility={{
    screenReaderInstructions: { draggable: '按空格键拿起事项，使用方向键调整顺序，再按空格键放下，按 Escape 取消。切换状态可使用调整菜单。' },
    announcements: {
      onDragStart: ({ active }) => `已拿起${name(active.id)}`,
      onDragOver: ({ over }) => over ? `移至${over.data.current?.kind === 'status' ? over.data.current.label : name(over.id)}` : '移出放置区域',
      onDragEnd: ({ over }) => over ? '已放下事项' : '已取消移动',
      onDragCancel: () => '已取消移动',
    },
  }} onDragStart={() => setDragging(true)} onDragCancel={() => setDragging(false)} onDragEnd={({ active, over }) => {
    setDragging(false)
    if (!over) return
    if (over.data.current?.kind === 'status') dropStatus(String(active.id), over.data.current.value)
    else if (active.id !== over.id) props.onMove(String(active.id), String(over.id))
  }}>
    <div className={`ds-status-bar${dragging ? ' is-dragging' : ''}`}><ToggleButtonGroup aria-label="事项状态" exclusive value={props.status}>{props.statuses.map(option => <StatusTarget key={option.value} option={option} selected={props.status === option.value} onSelect={() => props.onStatusChange(option.value)} />)}</ToggleButtonGroup></div>
    {props.filters}
    <SortableContext items={props.cards.map(card => card.id)} strategy={rectSortingStrategy}><div className="ds-task-list">{props.cards.map((card, index) => <SortableCard key={card.id} {...props} onDropStatus={dropStatus} card={card} index={index} />)}</div></SortableContext>
    {!props.cards.length && props.empty}
  </DndContext>
}
