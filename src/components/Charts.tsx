'use client'

import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

const AXIS = { stroke: '#8b98a5', fontSize: 12 }
const GRID = '#27303b'
const TOOLTIP = { background: '#171d25', border: '1px solid #27303b', borderRadius: 6, color: '#e6edf3' }

export function StarVelocityChart({ data }: { data: { week: string; stars: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="week" {...AXIS} tickFormatter={(value: string) => value.slice(5)} />
        <YAxis allowDecimals={false} {...AXIS} width={32} />
        <Tooltip contentStyle={TOOLTIP} />
        <Bar dataKey="stars" fill="#58a6ff" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}

export function TrafficChart({ data }: { data: { day: string; views: number; uniques: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="day" {...AXIS} tickFormatter={(value: string) => value.slice(5)} />
        <YAxis allowDecimals={false} {...AXIS} width={32} />
        <Tooltip contentStyle={TOOLTIP} />
        <Legend />
        <Line type="monotone" dataKey="views" stroke="#58a6ff" dot={false} strokeWidth={2} />
        <Line type="monotone" dataKey="uniques" name="unique visitors" stroke="#3fb950" dot={false} strokeWidth={2} />
      </LineChart>
    </ResponsiveContainer>
  )
}

const SERIES_COLORS = ['#58a6ff', '#3fb950', '#d29922', '#f778ba', '#a371f7', '#39c5cf', '#e5534b', '#8b98a5']

export function CumulativeChart({ data }: { data: { week: string; total: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="week" {...AXIS} tickFormatter={(value: string) => value.slice(5)} />
        <YAxis allowDecimals={false} {...AXIS} width={32} />
        <Tooltip contentStyle={TOOLTIP} />
        <Line type="monotone" dataKey="total" name="stars earned" stroke="#d29922" dot={false} strokeWidth={2} />
      </LineChart>
    </ResponsiveContainer>
  )
}

export function CompareChart({ data }: { data: { name: string; series: { week: string; stars: number }[] }[] }) {
  const weeks = [...new Set(data.flatMap((repo) => repo.series.map((point) => point.week)))].sort()
  const rows = weeks.map((week) => {
    const row: Record<string, string | number> = { week }
    for (const repo of data) row[repo.name] = repo.series.find((point) => point.week === week)?.stars ?? 0
    return row
  })
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={rows}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="week" {...AXIS} tickFormatter={(value: string) => value.slice(5)} />
        <YAxis allowDecimals={false} {...AXIS} width={32} />
        <Tooltip contentStyle={TOOLTIP} />
        <Legend />
        {data.map((repo, index) => (
          <Line
            key={repo.name}
            type="monotone"
            dataKey={repo.name}
            stroke={SERIES_COLORS[index % SERIES_COLORS.length]}
            dot={false}
            strokeWidth={2}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  )
}

export function LanguageChart({ data }: { data: { name: string; percent: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(160, data.length * 28)}>
      <BarChart data={data} layout="vertical" margin={{ left: 24 }}>
        <CartesianGrid stroke={GRID} horizontal={false} />
        <XAxis type="number" unit="%" {...AXIS} />
        <YAxis type="category" dataKey="name" {...AXIS} width={90} />
        <Tooltip contentStyle={TOOLTIP} formatter={(value) => `${String(value)}%`} />
        <Bar dataKey="percent" fill="#58a6ff" radius={[0, 3, 3, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}
