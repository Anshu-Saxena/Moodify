'use client'

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatLongDate } from '@/lib/dates'
import { nearestMood } from '@/lib/moods'
import type { DayStat } from '@/lib/stats'

interface ChartDatum {
  key: string
  label: string
  mood: number | null
  fill: string
}

function ChartTooltip({ active, payload }: { active?: boolean; payload?: { payload: ChartDatum }[] }) {
  if (!active || !payload?.length) return null
  const datum = payload[0].payload
  if (datum.mood === null) return null
  const mood = nearestMood(datum.mood)
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-sm shadow-sm">
      <p className="font-medium">{formatLongDate(datum.key)}</p>
      <p className="text-muted-foreground">
        {mood.label} ({datum.mood.toFixed(datum.mood % 1 ? 1 : 0)}/5)
      </p>
    </div>
  )
}

export function MoodChart({ days }: { days: DayStat[] }) {
  const long = days.length > 10
  const data: ChartDatum[] = days.map((day) => ({
    key: day.key,
    label: long ? String(Number(day.key.slice(8))) : day.label,
    mood: day.average,
    fill: day.average === null ? 'transparent' : nearestMood(day.average).color,
  }))

  return (
    <figure>
      <div className="h-64 w-full sm:h-72">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -20 }} barCategoryGap={long ? '15%' : '28%'}>
            <CartesianGrid vertical={false} stroke="#e4e7e0" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ fill: '#6b756d', fontSize: 14 }}
              interval={long ? 4 : 0}
            />
            <YAxis
              domain={[0, 5]}
              ticks={[1, 2, 3, 4, 5]}
              tickLine={false}
              axisLine={false}
              tick={{ fill: '#6b756d', fontSize: 14 }}
              width={44}
            />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: '#eef0e8' }} />
            <Bar dataKey="mood" radius={[6, 6, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <figcaption className="mt-2 text-sm text-muted-foreground">
        Daily average mood on a 1 to 5 scale. Days without a check-in are left empty.
      </figcaption>

      <div className="sr-only">
        <table>
          <caption>Daily average mood</caption>
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">Average mood out of 5</th>
            </tr>
          </thead>
          <tbody>
            {days.map((day) => (
              <tr key={day.key}>
                <th scope="row">{formatLongDate(day.key)}</th>
                <td>{day.average === null ? 'No check-in' : day.average.toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  )
}
