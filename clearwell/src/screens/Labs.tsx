import { useMemo, useState } from 'react'
import { MetricRow } from '../components/shared'
import { Footnote, LevelChip, SectionHead, Seg } from '../components/ui'
import { assess, formatPoint, unitSuffix } from '../domain/metrics'
import type { MetricView } from '../domain/topics'
import { fmtDate, fmtSmartDate, parseDate } from '../lib/dates'
import { Link } from '../lib/router'
import { useApp } from '../state/store'
import { NoRecords } from './NoRecords'

type View = 'topic' | 'date'

function needsLook(v: MetricView): boolean {
  return v.assessment.level === 'watch' || v.assessment.level === 'attention' || v.assessment.level === 'urgent'
}

export function Labs() {
  const { model } = useApp()
  const { labGroups, labs, labCounts, latestLabDate, now } = model
  const [filter, setFilter] = useState<string>('all')
  const [view, setView] = useState<View>('topic')

  const byDate = useMemo(() => {
    const days = new Map<string, { view: MetricView; index: number }[]>()
    for (const v of labs) {
      v.series.points.forEach((p, index) => {
        const day = p.date.slice(0, 10)
        days.set(day, [...(days.get(day) ?? []), { view: v, index }])
      })
    }
    return [...days.entries()].sort((a, b) => parseDate(b[0]).getTime() - parseDate(a[0]).getTime())
  }, [labs])

  if (labs.length === 0) return <NoRecords />

  const off = labs.filter(needsLook).length
  const total = labCounts.good + labCounts.watch + labCounts.attention + labCounts.urgent
  const groups = labGroups
    .map((g) => ({ ...g, items: filter === 'look' ? g.items.filter(needsLook) : g.items }))
    .filter((g) => g.items.length > 0 && (filter === 'all' || filter === 'look' || filter === g.group.id))

  return (
    <>
      <div className="page-head">
        <h1>Labs</h1>
        <p className="lede">
          Your results, grouped by what they tell you and shown against your own goals where you have them
          {latestLabDate ? `. Newest results: ${fmtSmartDate(latestLabDate, now)}.` : '.'}
        </p>
      </div>

      <section className="section" style={{ marginTop: 18 }}>
        <div className="card">
          <div className="card-title">
            {labCounts.good} of {total} latest results are in range or at goal
          </div>
          <div className="segbar" style={{ height: 10, marginTop: 12 }} aria-hidden="true">
            {(['good', 'watch', 'attention', 'urgent'] as const).map((level) =>
              labCounts[level] > 0 ? <span key={level} className={`lv-${level}`} style={{ flex: labCounts[level] }} /> : null,
            )}
          </div>
          <div className="chart-caption" style={{ marginTop: 12 }}>
            <LevelChip level="good">{labCounts.good} in range or at goal</LevelChip>
            {labCounts.watch > 0 && <LevelChip level="watch">{labCounts.watch} slightly off</LevelChip>}
            {labCounts.attention > 0 && <LevelChip level="attention">{labCounts.attention} outside range</LevelChip>}
            {labCounts.urgent > 0 && <LevelChip level="urgent">{labCounts.urgent} need prompt attention</LevelChip>}
          </div>
        </div>
      </section>

      <section className="section" style={{ marginTop: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <Seg
            label="How to group results"
            value={view}
            onChange={setView}
            options={[
              { value: 'topic', label: 'By topic' },
              { value: 'date', label: 'By date' },
            ]}
          />
        </div>

        {view === 'topic' ? (
          <>
            <div className="pills" style={{ marginTop: 12 }} role="group" aria-label="Filter results">
              <button type="button" className="pill" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
                All <span className="n">{labs.length}</span>
              </button>
              {off > 0 && (
                <button type="button" className="pill" aria-pressed={filter === 'look'} onClick={() => setFilter('look')}>
                  Worth a look <span className="n">{off}</span>
                </button>
              )}
              {labGroups.map((g) => (
                <button key={g.group.id} type="button" className="pill" aria-pressed={filter === g.group.id} onClick={() => setFilter(g.group.id)}>
                  {g.group.label}
                </button>
              ))}
            </div>
            <div className="cols-2" style={{ marginTop: 14, alignItems: 'start' }}>
              {groups.map((g) => (
                <div className="card flush" key={g.group.id}>
                  <div style={{ padding: '16px 20px 6px' }}>
                    <div className="card-title">{g.group.label}</div>
                    <div className="row-sub">{g.group.blurb}</div>
                  </div>
                  <div className="rows">
                    <div />
                    {g.items.map((v) => (
                      <MetricRow key={v.series.id} view={v} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="stack" style={{ marginTop: 14 }}>
            {byDate.map(([day, results]) => (
              <div className="card" key={day}>
                <SectionHead title={fmtDate(day, 'medium')} hint={`${results.length} result${results.length === 1 ? '' : 's'}`} />
                <table className="table">
                  <tbody>
                    {results.map(({ view: v, index }) => {
                      const point = v.series.points[index]
                      const a = assess(point, v.resolved)
                      return (
                        <tr key={v.series.id}>
                          <td>
                            <Link to={`/labs/${v.series.id}`} style={{ fontWeight: 600 }}>
                              {v.series.friendly}
                            </Link>
                            {v.series.friendly !== v.series.name && <span className="term"> · {v.series.name}</span>}
                          </td>
                          <td className="num">
                            {formatPoint(v.series, point)}
                            <span className="faint" style={{ fontWeight: 500 }}>{unitSuffix(v.series.unit)}</span>
                          </td>
                          <td style={{ textAlign: 'right', width: 1, paddingLeft: 12 }}>
                            <LevelChip level={a.level}>{a.label}</LevelChip>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        )}
      </section>
      <Footnote />
    </>
  )
}
