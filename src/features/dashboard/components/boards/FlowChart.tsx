import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatShortDate } from '../../../../lib/utils/format';
import type { DashboardChart } from '../../../../types/dashboard';

/** "Nov 25", "26", "Dec 1", "Today": the month shows where it starts. */
function tick(day: string, index: number, count: number) {
  if (index === count - 1) return 'Today';
  const date = Number(day.slice(8));
  return index === 0 || date === 1 ? formatShortDate(`${day}T12:00:00+08:00`) : String(date);
}

export function FlowLegend() {
  return (
    <ul aria-hidden="true" className="flex gap-4 text-caption text-muted-strong">
      <li className="flex items-center gap-1.5">
        <span className="size-3 rounded-sm bg-chart-1" />
        Came in
      </li>
      <li className="flex items-center gap-1.5">
        <span className="size-3 rounded-sm bg-chart-2" />
        Finished
      </li>
    </ul>
  );
}

/** AC-17: trucks in and finished, the last 14 Manila days. */
export function FlowChart({ chart }: { chart: DashboardChart }) {
  const rows = chart.days.map((d, i) => ({ ...d, tick: tick(d.day, i, chart.days.length) }));
  return (
    <>
      <div aria-hidden="true" className="h-36 min-h-24 w-full min-w-0 flex-1 overflow-hidden md:h-auto">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} barGap={2} margin={{ top: 6, right: 0, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--divider)" />
            <XAxis dataKey="tick" tickLine={false} axisLine={{ stroke: 'var(--border)' }} tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }} />
            <YAxis allowDecimals={false} width={24} tickCount={3} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }} />
            <Tooltip cursor={{ fill: 'var(--accent)' }} />
            <Bar dataKey="cameIn" name="Came in" fill="var(--chart-1)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
            <Bar dataKey="finished" name="Finished" fill="var(--chart-2)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      {/* The wrapper hides it: a table ignores the 1px size and would stretch the page */}
      <div className="sr-only">
        <table>
          <caption>Trucks in and finished by day</caption>
          <thead>
            <tr>
              <th>Day</th>
              <th>Came in</th>
              <th>Finished</th>
            </tr>
          </thead>
          <tbody>
            {chart.days.map((d) => (
              <tr key={d.day}>
                <td>{formatShortDate(`${d.day}T12:00:00+08:00`)}</td>
                <td>{d.cameIn}</td>
                <td>{d.finished}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
