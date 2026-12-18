import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

type TimelinePoint = {
  time: string
  temperatureC: number
  frost: { score: number; level: string }
  diseaseConducive: { score: number; level: string }
}

function plainTime(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString(undefined, { timeZone: 'Asia/Kolkata', weekday: 'short', hour: 'numeric' })
}

function TimelineTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ dataKey: string; value: number; payload: TimelinePoint }>; label?: string }) {
  if (!active || !payload?.length) return null
  const point = payload[0].payload
  return <div className="timeline-tooltip"><strong>{plainTime(label || point.time)}</strong><span>Frost risk: {point.frost.level} ({point.frost.score}/100)</span><span>Fungal conditions: {point.diseaseConducive.level} ({point.diseaseConducive.score}/100)</span><small>Forecast estimate · air temperature {point.temperatureC}°C</small></div>
}

export function RiskTimeline({ data }: { data: TimelinePoint[] }) {
  return <div className="risk-chart" role="img" aria-label="48-hour chart comparing separate frost and fungal disease-conducive risk estimates">
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 14, right: 8, left: -16, bottom: 4 }}>
        <defs>
          <linearGradient id="frostRiskFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#bf5e4d" stopOpacity={0.18}/><stop offset="100%" stopColor="#bf5e4d" stopOpacity={0.01}/></linearGradient>
          <linearGradient id="diseaseRiskFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#d39a4e" stopOpacity={0.14}/><stop offset="100%" stopColor="#d39a4e" stopOpacity={0.01}/></linearGradient>
        </defs>
        <CartesianGrid stroke="#e9eee7" vertical={false} strokeDasharray="4 5"/>
        <XAxis dataKey="time" tickFormatter={(value) => new Date(value).toLocaleTimeString(undefined, { timeZone: 'Asia/Kolkata', hour: 'numeric' })} minTickGap={28} tick={{ fill: '#7d887c', fontSize: 12 }} tickLine={false} axisLine={false} dy={10}/>
        <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={{ fill: '#7d887c', fontSize: 12 }} tickLine={false} axisLine={false} unit="%"/>
        <Tooltip content={<TimelineTooltip/>}/>
        <Area type="monotone" dataKey="frost.score" name="Frost" stroke="#b95443" strokeWidth={2.5} fill="url(#frostRiskFill)" connectNulls/>
        <Area type="monotone" dataKey="diseaseConducive.score" name="Fungal conditions" stroke="#ca9143" strokeWidth={2.5} fill="url(#diseaseRiskFill)" connectNulls/>
      </AreaChart>
    </ResponsiveContainer>
  </div>
}
