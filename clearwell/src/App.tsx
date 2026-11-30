import { Activity, Bell, FlaskConical, HeartPulse, House, Link2, Pill, type LucideIcon } from 'lucide-react'
import { useEffect } from 'react'
import { APP_NAME } from './brand'
import { useRoute } from './lib/route'
import { Link } from './lib/router'
import { Alerts } from './screens/Alerts'
import { Connect } from './screens/Connect'
import { Health } from './screens/Health'
import { Home } from './screens/Home'
import { LabDetail } from './screens/LabDetail'
import { Labs } from './screens/Labs'
import { MedDetail } from './screens/MedDetail'
import { Meds } from './screens/Meds'
import { Prevention } from './screens/Prevention'
import { TopicDetail } from './screens/TopicDetail'
import { Track } from './screens/Track'
import { TrackDetail } from './screens/TrackDetail'
import { Visit } from './screens/Visit'
import { useApp } from './state/store'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
}

const NAV: NavItem[] = [
  { to: '/', label: 'Home', icon: House },
  { to: '/health', label: 'My health', icon: HeartPulse },
  { to: '/labs', label: 'Labs', icon: FlaskConical },
  { to: '/meds', label: 'Medicines', icon: Pill },
  { to: '/track', label: 'Track', icon: Activity },
]

function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="var(--accent)" />
      <path
        d="M7 17.5h4.2l2.3-6 3.6 10.5 2.6-6.5H25"
        fill="none"
        stroke="var(--on-accent)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function isCurrent(path: string, to: string): boolean {
  return to === '/' ? path === '/' : path === to || path.startsWith(`${to}/`)
}

function Screen({ segments }: { segments: string[] }) {
  const [section, id] = segments
  switch (section) {
    case undefined:
      return <Home />
    case 'health':
      if (id === 'prevention') return <Prevention />
      return id ? <TopicDetail id={id} /> : <Health />
    case 'labs':
      return id ? <LabDetail id={id} /> : <Labs />
    case 'meds':
      return id ? <MedDetail id={id} /> : <Meds />
    case 'track':
      return id ? <TrackDetail id={id} /> : <Track />
    case 'alerts':
      return <Alerts />
    case 'visit':
      return <Visit />
    case 'connect':
      return <Connect />
    default:
      return <Home />
  }
}

export default function App() {
  const route = useRoute()
  const { model, user, notice, hasSample } = useApp()
  const todo = model.alerts.filter((a) => a.tone === 'do').length
  const initials =
    model.patient?.name
      .split(' ')
      .map((part) => part[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() ?? ''

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [route.path])

  return (
    <div className={`app${user.showChartTerms ? '' : ' hide-terms'}`}>
      <nav className="sidebar" aria-label="Main">
        <Link to="/" className="brand">
          <BrandMark />
          {APP_NAME}
        </Link>
        {NAV.map((item) => (
          <Link key={item.to} to={item.to} className="side-link" aria-current={isCurrent(route.path, item.to) ? 'page' : undefined}>
            <item.icon size={20} aria-hidden="true" />
            {item.label}
          </Link>
        ))}
        <Link to="/alerts" className="side-link" aria-current={isCurrent(route.path, '/alerts') ? 'page' : undefined}>
          <Bell size={20} aria-hidden="true" />
          For you
          {todo > 0 && <span className="count" aria-label={`${todo} to do`}>{todo}</span>}
        </Link>
        <div className="side-gap" />
        <Link to="/connect" className="side-link" aria-current={isCurrent(route.path, '/connect') ? 'page' : undefined}>
          <Link2 size={20} aria-hidden="true" />
          My records
        </Link>
        {model.patient && (
          <Link to="/connect" className="side-person">
            <span className="avatar" aria-hidden="true">{initials}</span>
            <span>
              <strong>{model.patient.name}</strong>
              <small>
                {hasSample ? 'Sample record' : model.age !== undefined ? `${model.age} years old` : ''}
              </small>
            </span>
          </Link>
        )}
      </nav>

      <div className="main">
        <header className="topbar">
          <Link to="/" className="brand">
            <BrandMark />
            {APP_NAME}
            {hasSample && <span className="chip plain lv-accent sample-tag">Sample</span>}
          </Link>
          <div className="topbar-actions">
            <Link to="/alerts" className="icon-btn" aria-label={`For you: ${todo} to do`}>
              <Bell size={21} />
              {todo > 0 && <span className="badge" aria-hidden="true">{todo}</span>}
            </Link>
            <Link to="/connect" className="avatar" aria-label="My records and settings">
              {initials || <Link2 size={16} />}
            </Link>
          </div>
        </header>
        <main>
          <Screen segments={route.segments} />
        </main>
      </div>

      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}

      <nav className="tabbar" aria-label="Main">
        {NAV.map((item) => (
          <Link key={item.to} to={item.to} className="tab" aria-current={isCurrent(route.path, item.to) ? 'page' : undefined}>
            <span className="tab-icon">
              <item.icon size={21} aria-hidden="true" />
            </span>
            {item.label}
          </Link>
        ))}
      </nav>
    </div>
  )
}
