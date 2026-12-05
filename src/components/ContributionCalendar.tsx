import { contributionWeeks, type ContributionDay } from '@/lib/contributions'

const LEVELS = ['level-0', 'level-1', 'level-2', 'level-3', 'level-4'] as const

const GUTTER = ['', 'Mon', '', 'Wed', '', 'Fri', '']

export function ContributionCalendar({ days }: { days: ContributionDay[] }) {
  const weeks = contributionWeeks(days)
  if (weeks.length === 0) return <p className="muted">No contribution data available.</p>

  return (
    <div>
      <div className="cal-scroll">
        <div className="cal-body">
          <div className="cal-labels" aria-hidden="true">
            {GUTTER.map((label, index) => (
              <span key={index}>{label}</span>
            ))}
          </div>
          <div className="cal-grid">
            {weeks.map((week) => (
              <div className="cal-week" key={week.start}>
                {week.cells.map((cell) => (
                  <span
                    key={cell.day}
                    className={`cal-cell ${LEVELS[cell.level]}${cell.padding ? ' is-pad' : ''}`}
                    title={`${cell.day}: ${cell.count} contribution${cell.count === 1 ? '' : 's'}`}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="cal-legend">
        <span>Less</span>
        {LEVELS.map((level) => (
          <span key={level} className={`cal-cell ${level}`} />
        ))}
        <span>More</span>
      </div>
    </div>
  )
}
