'use client'

import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

const NES = {
  black: '#212529',
  primary: '#209cee',
  success: '#92cc41',
  warning: '#f7d51d',
  error: '#e76e55',
  gray: '#adafbc',
}
const AXIS = { stroke: NES.black, fontSize: 8, fontFamily: "'Press Start 2P', monospace" }
const GRID = 'rgba(33, 37, 41, 0.16)'
const TOOLTIP = {
  background: '#ffffff',
  border: '4px solid #212529',
  borderRadius: 0,
  color: '#212529',
  fontFamily: "'Press Start 2P', monospace",
  fontSize: 9,
  padding: 10,
}

export function StarVelocityChart({ data }: { data: { week: string; stars: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="week" {...AXIS} tickFormatter={(value: string) => value.slice(5)} />
        <YAxis allowDecimals={false} {...AXIS} width={36} />
        <Tooltip contentStyle={TOOLTIP} cursor={{ fill: 'rgba(32, 156, 238, 0.12)' }} />
        <Bar dataKey="stars" fill={NES.primary} radius={0} />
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
        <YAxis allowDecimals={false} {...AXIS} width={36} />
        <Tooltip contentStyle={TOOLTIP} />
        <Legend />
        <Line type="linear" dataKey="views" stroke={NES.primary} dot={false} strokeWidth={3} strokeLinecap="square" />
        <Line type="linear" dataKey="uniques" name="unique visitors" stroke={NES.success} dot={false} strokeWidth={3} strokeLinecap="square" />
      </LineChart>
    </ResponsiveContainer>
  )
}

const SERIES_COLORS = [NES.primary, NES.success, NES.warning, NES.error, NES.black, '#006bb3', '#4aa52e', NES.gray]

export function CumulativeChart({ data }: { data: { week: string; total: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="week" {...AXIS} tickFormatter={(value: string) => value.slice(5)} />
        <YAxis allowDecimals={false} {...AXIS} width={36} />
        <Tooltip contentStyle={TOOLTIP} />
        <Line type="linear" dataKey="total" name="stars earned" stroke={NES.warning} dot={false} strokeWidth={3} strokeLinecap="square" />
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
        <YAxis allowDecimals={false} {...AXIS} width={36} />
        <Tooltip contentStyle={TOOLTIP} />
        <Legend />
        {data.map((repo, index) => (
          <Line
            key={repo.name}
            type="linear"
            dataKey={repo.name}
            stroke={SERIES_COLORS[index % SERIES_COLORS.length]}
            dot={false}
            strokeWidth={3}
            strokeLinecap="square"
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
        <YAxis type="category" dataKey="name" {...AXIS} width={100} />
        <Tooltip contentStyle={TOOLTIP} formatter={(value) => `${String(value)}%`} cursor={{ fill: 'rgba(146, 204, 65, 0.12)' }} />
        <Bar dataKey="percent" fill={NES.success} radius={0} />
      </BarChart>
    </ResponsiveContainer>
  )
}
