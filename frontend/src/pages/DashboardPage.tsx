import useSWR from 'swr'
import { AlertTriangle, CloudFog, Droplets, RefreshCw, Thermometer, Wind } from 'lucide-react'
import type { Navigate } from '../App'
import { StepEmpty } from '../components/StepEmpty'
import { RiskTimeline } from '../components/RiskTimeline'
import { useFarmFlow } from '../context/FarmFlowContext'
import { api } from '../services/api'

function reasonInPlainLanguage(factors: string[] = [], kind: 'frost' | 'disease') {
  if (kind === 'frost') {
    if (factors.some((factor) => factor.includes('temperature'))) return 'Cold overnight air and a clear, calm sky can increase frost risk.'
    if (factors.length) return 'Some overnight weather conditions may put this crop at risk of frost.'
    return 'The current forecast does not show strong frost warning signs.'
  }
  if (factors.length) return 'Cool, damp weather may favor fungal growth, but weather alone does not confirm disease.'
  return 'The current forecast does not show many conditions that favor fungal growth.'
}

function MetricCard({ icon: Icon, label, value, note }: { icon: typeof Thermometer; label: string; value: string; note: string }) {
  return <article className="weather-metric"><span className="weather-metric-icon"><Icon size={21}/></span><span className="weather-metric-label">{label}</span><strong>{value}</strong><small>{note}</small></article>
}

function LoadingDashboard() {
  return <div className="dashboard-skeleton" aria-label="Loading your farm forecast" aria-busy="true"><span/><span/><span/><span/><span/><small>Checking your local forecast…</small></div>
}

export function DashboardPage({ navigate }: { navigate: Navigate }) {
  const { farm } = useFarmFlow()
  const farmKey = farm ? farm.id : null
  const weatherQuery = useSWR(farm ? ['weather', farm.latitude, farm.longitude] : null, ([, lat, lon]) => api.getWeather(lat, lon), { revalidateOnFocus: false })
  const riskQuery = useSWR(farmKey ? ['risk', farmKey] : null, ([, id]) => api.getRisk(id), { revalidateOnFocus: false })

  if (!farm) return <StepEmpty navigate={navigate}/>
  if (weatherQuery.isLoading || riskQuery.isLoading) return <div className="step-page"><div className="step-intro"><span className="step-kicker">STEP 2 · LOCAL WEATHER</span><h1>Checking your field</h1><p>We&apos;re looking at the next 48 hours for {farm.name}.</p></div><LoadingDashboard/></div>

  const weather = weatherQuery.data
  const risk = riskQuery.data
  const hourly = weather?.hourly ?? []
  const now = new Date()
  const current = hourly.find((hour: { time: string }) => new Date(hour.time) >= now) ?? hourly[0]
  const frost = risk?.frostRisk
  const disease = risk?.diseaseConduciveRisk
  const frostHigh = frost?.level === 'HIGH'
  const frostMedium = frost?.level === 'MEDIUM'
  const errorMessage = weatherQuery.error || riskQuery.error

  return <div className="step-page dashboard-page">
    <div className="step-intro dashboard-intro"><span className="step-kicker">STEP 2 · YOUR FIELD OUTLOOK</span><h1>Here&apos;s your winter forecast</h1><p>{farm.name} · {farm.crop} · {farm.acreage} acres</p></div>
    {errorMessage && <div className="inline-error" role="alert"><AlertTriangle size={19}/><div><strong>We couldn&apos;t refresh part of your forecast.</strong><span>Your saved risk view remains separate from AI diagnosis. Please try again.</span></div><button onClick={() => { void weatherQuery.mutate(); void riskQuery.mutate() }}><RefreshCw size={16}/> Retry</button></div>}
    <section className={`risk-status-banner ${frostHigh ? 'urgent' : frostMedium ? 'watch' : 'clear'}`} aria-live="polite">
      <span className="status-icon">{frostHigh ? <AlertTriangle size={25}/> : <CloudFog size={25}/>}</span>
      <div><span className="status-eyebrow">TONIGHT&apos;S FIELD STATUS</span><h2>{frostHigh ? 'Frost risk tonight: HIGH' : frostMedium ? 'Frost risk tonight: MEDIUM' : risk ? 'All clear tonight' : 'Risk forecast unavailable'}</h2><p>{frostHigh ? 'Action needed before temperatures drop overnight.' : frostMedium ? 'Stay alert and review your field before sunrise.' : 'No strong frost warning signs in the current forecast.'}</p></div>
      <span className="status-level">{frost?.level ?? '—'}</span>
    </section>

    <section className="weather-section" aria-labelledby="weather-heading"><div className="section-title-row"><div><span className="step-kicker">LOCAL FORECAST</span><h2 id="weather-heading">Weather where your crop grows</h2></div><span className="weather-source">{weather?.source ?? 'Weather forecast'}</span></div>
      {weatherQuery.isLoading ? <div className="metric-skeleton" aria-hidden="true"><span/><span/><span/><span/></div> : current ? <div className="weather-metrics-grid">
        <MetricCard icon={Thermometer} label="Temperature" value={`${Math.round(current.temperature_2m)}°C`} note="Air temperature"/>
        <MetricCard icon={Droplets} label="Humidity" value={`${current.relative_humidity_2m}%`} note="Moisture in the air"/>
        <MetricCard icon={CloudFog} label="Dew point" value={`${Math.round(current.dew_point_2m)}°C`} note="When moisture forms"/>
        <MetricCard icon={Wind} label="Wind" value={`${Math.round(current.wind_speed_10m)} km/h`} note="Near the field"/>
      </div> : <div className="empty-inline">Weather readings are not available right now.</div>}
    </section>

    <section className="risk-summary-section" aria-labelledby="risk-heading"><div className="section-title-row"><div><span className="step-kicker">TWO SEPARATE CROP RISKS</span><h2 id="risk-heading">What the forecast may mean</h2></div></div>
      {riskQuery.isLoading ? <div className="risk-skeletons"><span/><span/></div> : risk ? <div className="separate-risk-grid">
        <RiskCard title="Frost risk" kind="frost" level={frost?.level ?? 'LOW'} score={frost?.score ?? 0} text={reasonInPlainLanguage(frost?.factors, 'frost')}/>
        <RiskCard title="Fungal disease-conducive risk" kind="disease" level={disease?.level ?? 'LOW'} score={disease?.score ?? 0} text={reasonInPlainLanguage(disease?.factors, 'disease')}/>
      </div> : <div className="inline-error" role="alert"><AlertTriangle size={19}/><div><strong>Risk could not be calculated.</strong><span>The weather service may be unavailable.</span></div><button onClick={() => void riskQuery.mutate()}><RefreshCw size={16}/> Retry</button></div>}
    </section>

    {risk?.timeline?.length > 0 && <section className="timeline-panel" aria-labelledby="timeline-heading"><div className="section-title-row timeline-heading-row"><div><span className="step-kicker">LOOK AHEAD</span><h2 id="timeline-heading">Risk over the next 48 hours</h2><p>Higher lines mean more forecast conditions to watch.</p></div><div className="timeline-legend"><span><i className="legend-frost"/> Frost</span><span><i className="legend-disease"/> Fungal conditions</span></div></div><RiskTimeline data={risk.timeline}/></section>}

    <p className="forecast-disclaimer">Forecast-based estimate, not physical field measurement. Weather conditions alone do not diagnose disease.</p>
    <div className="step-next-row"><span>Next: check a leaf if you see anything unusual.</span><button className="primary-cta" onClick={() => navigate('/diagnose')}>Continue to leaf check <span aria-hidden="true">→</span></button></div>
  </div>
}

function RiskCard({ title, kind, level, score, text }: { title: string; kind: 'frost' | 'disease'; level: string; score: number; text: string }) {
  return <article className={`separate-risk-card ${kind}`}>
    <div className="risk-card-topline"><span className="risk-card-eyebrow">{kind === 'frost' ? 'COLD & FROST' : 'LEAF-WETNESS CONDITIONS'}</span><span className={`risk-badge ${level.toLowerCase()}`}>{level}</span></div>
    <h3>{title}</h3><p>{text}</p>
    <div className="risk-score-line"><strong>{score}<small> / 100</small></strong><span>forecast risk</span></div>
    <div className="risk-progress" aria-label={`${title} estimate: ${score} percent`}><span style={{ width: `${score}%` }}/></div>
  </article>
}
