import {
  Activity,
  Bean,
  Bone,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  Droplet,
  Eye,
  Flame,
  Flower2,
  Gauge,
  Heart,
  Moon,
  Scale,
  Smile,
  Stethoscope,
  Sun,
  TrendingDown,
  TrendingUp,
  TriangleAlert,
  Wind,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { formatDelta, type Delta, type MetricSeries } from '../domain/metrics'
import type { Level } from '../domain/types'
import type { TopicIcon as TopicIconName } from '../knowledge/topics'
import { fmtSmartDate } from '../lib/dates'
import { Link } from '../lib/router'

const LEVEL_ICON: Record<Level, LucideIcon> = {
  good: CircleCheck,
  watch: Eye,
  attention: CircleAlert,
  urgent: TriangleAlert,
  neutral: CircleDashed,
}

/** Status never relies on colour alone: every chip pairs an icon with words. */
export function LevelChip({ level, children }: { level: Level; children: ReactNode }) {
  const Icon = LEVEL_ICON[level]
  return (
    <span className={`chip lv-${level}`}>
      <Icon size={14} strokeWidth={2.4} aria-hidden="true" />
      {children}
    </span>
  )
}

export function LevelIcon({ level, size = 18 }: { level: Level; size?: number }) {
  const Icon = LEVEL_ICON[level]
  return <Icon size={size} strokeWidth={2.2} aria-hidden="true" />
}

const TOPIC_ICONS: Record<TopicIconName, LucideIcon> = {
  droplet: Droplet,
  heart: Heart,
  activity: Activity,
  gauge: Gauge,
  sun: Sun,
  scale: Scale,
  bean: Bean,
  wind: Wind,
  smile: Smile,
  flame: Flame,
  bone: Bone,
  flower: Flower2,
  zap: Zap,
  moon: Moon,
  stethoscope: Stethoscope,
}

export function TopicIcon({ name, small }: { name: TopicIconName; small?: boolean }) {
  const Icon = TOPIC_ICONS[name]
  return (
    <span className={`tile-icon${small ? ' small' : ''}`} aria-hidden="true">
      <Icon size={small ? 18 : 22} strokeWidth={2} />
    </span>
  )
}

export function DeltaText({ series, delta, now }: { series: MetricSeries; delta: Delta; now: Date }) {
  if (delta.direction === 'flat') return <span className="delta">No change since {fmtSmartDate(delta.since, now)}</span>
  const Icon = delta.direction === 'up' ? TrendingUp : TrendingDown
  return (
    <span className={`delta ${delta.tone}`}>
      <Icon size={15} strokeWidth={2.3} aria-hidden="true" />
      {formatDelta(series, delta)} since {fmtSmartDate(delta.since, now)}
    </span>
  )
}

export function Back({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="back">
      <ChevronLeft size={18} aria-hidden="true" />
      {children}
    </Link>
  )
}

export function SectionHead({ title, hint, more }: { title: string; hint?: ReactNode; more?: { to: string; label: string } }) {
  return (
    <div className="section-head">
      <h2>{title}</h2>
      {more ? (
        <Link to={more.to} className="more">
          {more.label}
          <ChevronRight size={16} aria-hidden="true" />
        </Link>
      ) : hint ? (
        <span className="hint">{hint}</span>
      ) : null}
    </div>
  )
}

interface SheetProps {
  title: string
  open: boolean
  onClose: () => void
  children: ReactNode
}

/** A modal that sits at the bottom of the screen on phones and in the centre on larger screens. */
export function Sheet({ title, open, onClose, children }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      className="sheet"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
    >
      {open && (
        <div className="sheet-body">
          <div className="sheet-head">
            <h2>{title}</h2>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
              <X size={20} />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  )
}

export function Seg<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Footnote() {
  return (
    <p className="footnote">
      Clearwell explains what is in your record in plain language. It does not diagnose or replace advice from your care
      team. Goals shown are common targets — yours may differ. If something feels urgent, call your clinic or emergency
      services.
    </p>
  )
}
