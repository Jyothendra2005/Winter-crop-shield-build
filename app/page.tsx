'use client'

import { useMemo, useState } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Bell, ChevronDown, ChevronRight, CloudFog, Copy, Download, Droplets, Leaf, MapPin, Menu, Moon, Plus, Search, ShieldCheck, ShieldAlert, Snowflake, Sprout, Sun, Thermometer, Upload, Wind, X, Languages, CircleHelp, ArrowUpRight, Check, Volume2 } from 'lucide-react'

const forecast = [
  { time: '6 PM', temp: 12, humidity: 78, frost: 22 },
  { time: '9 PM', temp: 9, humidity: 84, frost: 39 },
  { time: '12 AM', temp: 6, humidity: 91, frost: 67 },
  { time: '3 AM', temp: 4, humidity: 94, frost: 82 },
  { time: '6 AM', temp: 5, humidity: 92, frost: 76 },
  { time: '9 AM', temp: 10, humidity: 79, frost: 34 },
  { time: '12 PM', temp: 15, humidity: 61, frost: 12 },
  { time: '3 PM', temp: 17, humidity: 54, frost: 8 },
]
const crops = ['Potato', 'Wheat', 'Tomato', 'Mustard', 'Chickpea']
const flowSteps = [
  'Farmer Profile & Farm Setup',
  'Hourly Weather Data Collection (Open-Meteo)',
  'Deterministic Risk Engine (Frost vs. Fungal Disease)',
  'Interactive Dashboard & 24–48 Hr Risk Timeline',
  'Leaf Photo Upload → S3 → Amazon Bedrock Diagnosis (Optional)',
  'Multilingual Advisory (EN / HI / TE) + Optional Polly Audio',
  'Automated Background Checks (EventBridge + Lambda) → SNS Alerts',
]
const flowText = flowSteps.map((step, index) => `${index + 1}. ${step}${index < flowSteps.length - 1 ? '\n   ↓' : ''}`).join('\n')
const copy = {
  English: { greeting: 'Good morning', subtitle: 'Here’s what your fields need today.', field: 'Your field', risk: 'Winter risk outlook', frost: 'Frost risk', disease: 'Disease-conducive risk', timeline: 'Next 24 hours', alert: 'Cold night ahead', alertText: 'Temperatures may reach 4°C around 3 AM. Consider a light irrigation before sunset to help protect your potato crop.', action: 'View safe steps', advisory: 'Today’s field note', advice: 'Keep an eye on the lower leaves after the fog lifts. Check for water-soaked patches before taking action.', diagnosis: 'Check a leaf', diagnosisText: 'Add a clear photo for an assistive assessment informed by local weather.', upload: 'Choose a leaf photo', alerts: 'Recent alerts', demo: 'DEMO FORECAST · NOT LIVE FIELD MEASUREMENTS' },
  Hindi: { greeting: 'सुप्रभात', subtitle: 'आज आपके खेतों के लिए जरूरी जानकारी।', field: 'आपका खेत', risk: 'सर्दी का जोखिम', frost: 'पाले का जोखिम', disease: 'रोग अनुकूल जोखिम', timeline: 'अगले 24 घंटे', alert: 'ठंडी रात आने वाली है', alertText: 'रात 3 बजे तापमान 4°C तक जा सकता है। आलू की फसल बचाने के लिए सूर्यास्त से पहले हल्की सिंचाई पर विचार करें।', action: 'सुरक्षित उपाय देखें', advisory: 'आज की खेत सलाह', advice: 'कोहरा छंटने के बाद निचली पत्तियों को देखें। कदम उठाने से पहले पानी जैसे धब्बों की जांच करें।', diagnosis: 'पत्ती की जांच करें', diagnosisText: 'मौसम के आधार पर सहायक आकलन के लिए साफ फोटो जोड़ें।', upload: 'पत्ती की फोटो चुनें', alerts: 'हाल की चेतावनियां', demo: 'डेमो पूर्वानुमान · खेत का माप नहीं' },
  Telugu: { greeting: 'శుభోదయం', subtitle: 'ఈరోజు మీ పొలాలకు అవసరమైన సమాచారం.', field: 'మీ పొలం', risk: 'శీతాకాల ప్రమాద అంచనా', frost: 'మంచు ప్రమాదం', disease: 'వ్యాధికి అనుకూల ప్రమాదం', timeline: 'తదుపరి 24 గంటలు', alert: 'చల్లని రాత్రి ముందుంది', alertText: 'తెల్లవారుజామున 3 గంటలకు ఉష్ణోగ్రత 4°Cకి చేరవచ్చు. బంగాళాదుంప పంట రక్షణకు సూర్యాస్తమయానికి ముందు తేలికపాటి నీటిపారుదల చేయండి.', action: 'సురక్షిత చర్యలు చూడండి', advisory: 'ఈరోజు పొల సమాచారం', advice: 'మంచు తొలగిన తర్వాత దిగువ ఆకులను గమనించండి. చర్య తీసుకునే ముందు తడి మచ్చలు ఉన్నాయో చూడండి.', diagnosis: 'ఆకును పరిశీలించండి', diagnosisText: 'స్థానిక వాతావరణంతో సహాయక అంచనా కోసం స్పష్టమైన ఫోటో జోడించండి.', upload: 'ఆకు ఫోటో ఎంచుకోండి', alerts: 'ఇటీవలి హెచ్చరికలు', demo: 'డెమో అంచనా · పొలం కొలత కాదు' },
}
type Language = keyof typeof copy

function RiskPill({ level }: { level: 'HIGH' | 'MEDIUM' | 'LOW' }) {
  return <span className={`risk-pill ${level.toLowerCase()}`}><span className="risk-dot" />{level}</span>
}

export default function Page() {
  const [language, setLanguage] = useState<Language>('English')
  const [crop, setCrop] = useState('Potato')
  const [photo, setPhoto] = useState<string | null>(null)
  const [diagnosis, setDiagnosis] = useState(false)
  const [alertSent, setAlertSent] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [showFarmForm, setShowFarmForm] = useState(false)
  const [farmerName, setFarmerName] = useState('Ravi Kumar')
  const [farmName, setFarmName] = useState('Rampur North')
  const [farmLocation, setFarmLocation] = useState('Rampur, Uttar Pradesh')
  const [farmContact, setFarmContact] = useState('+91 98765 43210')
  const [farmLatitude, setFarmLatitude] = useState('25.45')
  const [farmLongitude, setFarmLongitude] = useState('81.85')
  const [farmAcreage, setFarmAcreage] = useState('2.4')
  const [growthStage, setGrowthStage] = useState('flowering')
  const [flowNotice, setFlowNotice] = useState('')
  const t = copy[language]
  const disease = useMemo(() => crop === 'Potato' || crop === 'Tomato' ? 'HIGH' : 'MEDIUM', [crop])

  const copyFlow = async () => {
    try {
      await navigator.clipboard.writeText(flowText)
      setFlowNotice('Flow copied to clipboard')
    } catch {
      setFlowNotice('Clipboard access is unavailable in this browser')
    }
  }

  const downloadFlow = () => {
    const url = URL.createObjectURL(new Blob([flowText], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'winter-crop-shield-flow.txt'
    link.click()
    URL.revokeObjectURL(url)
    setFlowNotice('Flow diagram downloaded as a text file')
  }

  const selectPhoto = (file?: File) => {
    if (!file) return
    if (!file.type.startsWith('image/')) { window.alert('Please choose an image file.'); return }
    if (file.size > 5 * 1024 * 1024) { window.alert('Photo must be smaller than 5 MB.'); return }
    setPhoto(URL.createObjectURL(file))
    setDiagnosis(false)
  }

  return (
    <main className="app-shell">
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="brand"><div className="brand-mark"><Sprout size={21} strokeWidth={2.2} /></div><div><strong>fieldnote</strong><span>WINTER CROP SHIELD</span></div><button className="mobile-close" aria-label="Close menu" onClick={() => setMenuOpen(false)}><X size={18}/></button></div>
        <div className="season-chip"><span className="season-dot"/> RABI SEASON <span>2026–27</span></div>
        <nav className="side-nav" aria-label="Main navigation">
          <a className="nav-item active" href="#overview"><span className="nav-icon"><Leaf size={18}/></span>Field overview</a>
          <a className="nav-item" href="#risks"><span className="nav-icon"><ShieldCheck size={18}/></span>Risk outlook<span className="nav-count">2</span></a>
          <a className="nav-item" href="#diagnosis"><span className="nav-icon"><Search size={18}/></span>Leaf check</a>
          <a className="nav-item" href="#alerts"><span className="nav-icon"><Bell size={18}/></span>Alert history</a>
        </nav>
        <div className="sidebar-spacer"/>
        <div className="field-mini"><div className="mini-label">ACTIVE FIELD</div><div className="mini-farm"><div className="mini-icon"><MapPin size={17}/></div><div><strong>{farmName}</strong><span>{farmAcreage} acres · {farmLocation}</span></div><ChevronDown size={15}/></div><div className="mini-crop"><span className="crop-leaf"><Sprout size={16}/></span><span>{crop} <i>·</i> {growthStage}</span><button aria-label="Change crop" onClick={() => setCrop(crops[(crops.indexOf(crop) + 1) % crops.length])}>Change</button></div></div>
        <div className="sidebar-footer"><div className="avatar">RK</div><div className="user-data"><strong>{farmerName}</strong><span>Farmer account</span></div><button className="icon-btn" aria-label="Help"><CircleHelp size={18}/></button></div>
      </aside>

      {menuOpen && <button className="scrim" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
      <section className="main-area" id="overview">
        <header className="topbar"><button className="menu-trigger" aria-label="Open menu" onClick={() => setMenuOpen(true)}><Menu size={20}/></button><div className="breadcrumb">My farm <ChevronRight size={14}/> <strong>Field overview</strong></div><div className="top-actions"><div className="weather-chip"><CloudFog size={16}/><span>Dense fog</span><b>12°</b></div><span className="top-divider"/><label className="language-select"><Languages size={16}/><select aria-label="Select language" value={language} onChange={e => { const next = e.target.value as Language; setLanguage(next); document.documentElement.lang = next === 'English' ? 'en' : next === 'Hindi' ? 'hi' : 'te' }}><option>English</option><option>Hindi</option><option>Telugu</option></select><ChevronDown size={13}/></label><button className="notification-btn" aria-label="Notifications" onClick={() => document.getElementById('alerts')?.scrollIntoView({behavior:'smooth'})}><Bell size={19}/><i/></button><div className="top-avatar">RK</div></div></header>

        <div className="page-content">
          <div className="welcome-row"><div><div className="eyebrow"><span className="live-pulse"/> THURSDAY, 18 DECEMBER 2026 <span className="eyebrow-divider">/</span> {farmLocation.toUpperCase()}</div><h1>{t.greeting}, {farmerName.split(' ')[0]}<span className="title-period">.</span></h1><p className="welcome-subtitle">{t.subtitle}</p></div><button className="add-field-btn" onClick={() => setShowFarmForm(true)}><Plus size={16}/> Add field</button></div>

          <div className="forecast-banner"><div className="banner-image"/><div className="banner-copy"><div className="banner-kicker"><span className="banner-spark">✳</span> WINTER FIELD BRIEFING</div><h2>{t.alert}</h2><p>{t.alertText}</p><button className="banner-action" onClick={() => document.getElementById('advisory')?.scrollIntoView({behavior:'smooth'})}>{t.action}<ArrowUpRight size={15}/></button></div><div className="banner-weather"><div className="banner-weather-icon"><Moon size={20}/><span>FROST WATCH</span></div><strong>4°<small>C</small></strong><span>Lowest · 3:00 AM</span><div className="temp-track"><i/></div><div className="track-labels"><span>Now 12°</span><span>3 AM 4°</span></div></div></div>
          <div className="demo-notice"><span className="notice-dot"/>{t.demo}<span className="notice-separator">·</span> WEATHER DATA IS SIMULATED FOR THIS DEMO</div>

          <div className="section-heading" id="risks"><div><div className="section-overline">FIELD CONDITIONS</div><h2>{t.risk}</h2></div><button className="text-action" onClick={() => setCrop(crops[(crops.indexOf(crop) + 1) % crops.length])}>Assess {crop} <ChevronDown size={14}/></button></div>
          <div className="risk-grid">
            <article className="risk-card frost-card"><div className="risk-card-top"><div className="risk-icon frost-icon"><Snowflake size={19}/></div><div><span className="metric-label">{t.frost}</span><span className="metric-context">Overnight minimum 4°C</span></div><button className="more-btn" aria-label="Frost risk information"><CircleHelp size={17}/></button></div><div className="risk-value-row"><strong>HIGH</strong><span className="risk-score frost-score">78<span>/100</span></span></div><div className="risk-meter frost-meter"><span/></div><div className="risk-footer"><span><Moon size={14}/> Peak risk 2–5 AM</span><span className="factor-tag">Clear skies + calm wind</span></div></article>
            <article className="risk-card disease-card"><div className="risk-card-top"><div className="risk-icon disease-icon"><Droplets size={19}/></div><div><span className="metric-label">{t.disease}</span><span className="metric-context">{crop} · {growthStage} stage</span></div><button className="more-btn" aria-label="Disease risk information"><CircleHelp size={17}/></button></div><div className="risk-value-row"><strong className={disease.toLowerCase()}>{disease}</strong><span className="risk-score disease-score">{disease === 'HIGH' ? 68 : 46}<span>/100</span></span></div><div className="risk-meter disease-meter"><span style={{width: disease === 'HIGH' ? '68%' : '46%'}}/></div><div className="risk-footer"><span><Droplets size={14}/> Humidity 94% at dawn</span><span className="factor-tag">Conditions only, not diagnosis</span></div></article>
          </div>

          <div className="content-grid">
            <article className="panel chart-panel"><div className="panel-heading"><div><div className="section-overline">HOURLY FORECAST</div><h3>{t.timeline}</h3></div><div className="chart-legend"><span><i className="legend-temp"/> Temperature</span><span><i className="legend-risk"/> Frost risk</span></div></div><div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><AreaChart data={forecast} margin={{top:12,right:5,left:-22,bottom:0}}><defs><linearGradient id="tempFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3e826d" stopOpacity={0.18}/><stop offset="100%" stopColor="#3e826d" stopOpacity={0}/></linearGradient><linearGradient id="riskFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#d9954f" stopOpacity={0.18}/><stop offset="100%" stopColor="#d9954f" stopOpacity={0}/></linearGradient></defs><CartesianGrid vertical={false} stroke="#e8ece6" strokeDasharray="3 5"/><XAxis dataKey="time" axisLine={false} tickLine={false} tick={{fill:'#929a90',fontSize:11}} dy={8}/><YAxis yAxisId="temp" axisLine={false} tickLine={false} tick={{fill:'#929a90',fontSize:11}} ticks={[0,5,10,15,20]} unit="°"/><YAxis yAxisId="risk" orientation="right" hide domain={[0,100]}/><Tooltip contentStyle={{border:'1px solid #e3e8df',borderRadius:10,fontSize:12,boxShadow:'0 8px 24px #142d1712'}} formatter={(value, name) => [name === 'Temperature' ? `${value}°C` : `${value}%`, name]}/><Area yAxisId="temp" type="monotone" dataKey="temp" name="Temperature" stroke="#3e826d" strokeWidth={2.5} fill="url(#tempFill)"/><Area yAxisId="risk" type="monotone" dataKey="frost" name="Frost risk" stroke="#d9954f" strokeWidth={2} strokeDasharray="5 4" fill="url(#riskFill)"/></AreaChart></ResponsiveContainer></div><div className="chart-footnote"><span><Thermometer size={14}/> Temperature dips below 5°C before sunrise</span><span>Forecast-based estimates</span></div></article>

            <article className="panel advisory-panel" id="advisory"><div className="panel-heading"><div><div className="section-overline">FIELDNOTE ADVISORY</div><h3>{t.advisory}</h3></div><span className="advisory-badge"><Check size={12}/> READY</span></div><div className="advisory-main"><div className="advisory-symbol"><Sun size={20}/></div><p>{t.advice}</p><div className="advisory-rule"/><div className="advisory-steps"><div className="step-icon"><Wind size={15}/></div><div><strong>Before sunset</strong><span>Light irrigation can help moderate soil temperature. Avoid waterlogging.</span></div></div><div className="advisory-steps"><div className="step-icon"><Search size={15}/></div><div><strong>After fog clears</strong><span>Inspect leaves for visible damage. Weather risk alone does not confirm disease.</span></div></div></div><div className="advisory-bottom"><span><Languages size={14}/> {language} · Simple guidance</span><button aria-label="Voice playback is unavailable in this demo" title="Polly voice is not connected in this preview" disabled><Volume2 size={16}/></button></div></article>
          </div>

          <div className="lower-grid">
            <article className="panel diagnosis-panel" id="diagnosis"><div className="panel-heading"><div><div className="section-overline">WEATHER-AWARE CHECK</div><h3>{t.diagnosis}</h3></div><span className="assistive-chip">ASSISTIVE ONLY</span></div><p className="diagnosis-desc">{t.diagnosisText}</p><label className="upload-zone" htmlFor="leaf-file"><input id="leaf-file" type="file" accept="image/jpeg,image/png,image/webp" onChange={e => selectPhoto(e.target.files?.[0])}/>{photo ? <img src={photo} alt="Selected leaf for assessment"/> : <span className="upload-icon"><Upload size={18}/></span>}<span className="upload-copy"><strong>{photo ? 'Photo ready for assessment' : t.upload}</strong><small>JPG, PNG or WebP · up to 5 MB</small></span><span className="browse-btn">Browse</span></label>{photo && <button className="diagnose-btn" onClick={() => setDiagnosis(true)}>{diagnosis ? <><Check size={15}/> Safe steps shown</> : 'Show safe next steps'}<ArrowUpRight size={15}/></button>}{diagnosis && <div className="diagnosis-result"><strong>Safe next steps · not a diagnosis</strong><p>Photo selected. A live Bedrock assessment needs the AWS backend configured. Check whether leaf marks are dry and crisp (possible cold injury) or spreading and water-soaked. This demo cannot diagnose disease.</p></div>}<div className="disclaimer"><ShieldAlert size={14}/> Assessment may be uncertain; ask a local agriculture expert before treatment.</div></article>
            <article className="panel alerts-panel" id="alerts"><div className="panel-heading"><div><div className="section-overline">YOUR NOTIFICATIONS</div><h3>{t.alerts}</h3></div><button className="small-action" onClick={() => setAlertSent(true)}><Plus size={14}/> Test alert</button></div><div className="alert-row"><div className="alert-type-icon high-alert"><Snowflake size={16}/></div><div className="alert-body"><strong>Frost watch · Tonight</strong><span>Minimum temperature likely near 4°C</span><time>Today, 10:24 AM</time></div><span className="unread-dot"/></div><div className="alert-row"><div className="alert-type-icon fog-alert"><CloudFog size={16}/></div><div className="alert-body"><strong>Dense fog advisory</strong><span>High humidity through early morning</span><time>Yesterday, 6:10 PM</time></div></div>{alertSent && <div className="sent-alert"><Check size={14}/> Test alert recorded in demo history</div>}<div className="alert-footer"><span>In-app alerts are active</span><span className="status-online"><i/> Active</span></div></article>
          </div>
          <section className="flow-section" id="flow" aria-labelledby="flow-title"><h2 id="flow-title">High-Level Flow Diagram</h2><div className="flow-card"><div className="flow-toolbar"><strong>Plaintext</strong><div className="flow-actions"><button aria-label="Download flow diagram as text" title="Download as text" onClick={downloadFlow}><Download size={20}/></button><button aria-label="Copy flow diagram" title="Copy to clipboard" onClick={copyFlow}><Copy size={20}/></button></div></div><pre className="flow-plaintext">{flowText}</pre><span className="sr-only" aria-live="polite">{flowNotice}</span></div></section>
          <footer className="page-footer"><span>FIELDNOTE <i>·</i> WINTER CROP SHIELD</span><span>Forecast-based guidance, not field measurements. <a href="#flow">How this works <ChevronRight size={12}/></a></span></footer>
        </div>
      </section>
      {showFarmForm && <div className="modal-backdrop"><section className="farm-dialog" role="dialog" aria-modal="true" aria-labelledby="farm-dialog-title"><div className="farm-dialog-heading"><div><div className="section-overline">FARM PROFILE</div><h2 id="farm-dialog-title">Add or update your field</h2></div><button className="icon-btn" aria-label="Close farm form" onClick={() => setShowFarmForm(false)}><X size={18}/></button></div><p className="farm-dialog-note">Demo preview only: profile changes are held in this browser session and are not sent to AWS.</p><form onSubmit={e => { e.preventDefault(); const values = new FormData(e.currentTarget); setFarmerName(String(values.get('farmerName'))); setFarmContact(String(values.get('contact'))); setFarmName(String(values.get('farmName'))); setFarmLocation(String(values.get('location'))); setFarmLatitude(String(values.get('latitude'))); setFarmLongitude(String(values.get('longitude'))); setFarmAcreage(String(values.get('acreage'))); setCrop(String(values.get('crop'))); setGrowthStage(String(values.get('growthStage'))); setLanguage(String(values.get('language')) as Language); document.documentElement.lang = values.get('language') === 'Hindi' ? 'hi' : values.get('language') === 'Telugu' ? 'te' : 'en'; setShowFarmForm(false) }}><div className="farm-form-grid"><label className="farm-form-field">Farmer name<input name="farmerName" defaultValue={farmerName} required maxLength={100}/></label><label className="farm-form-field">Contact number<input name="contact" type="tel" defaultValue={farmContact} required maxLength={40}/></label><label className="farm-form-field">Farm name<input name="farmName" defaultValue={farmName} required maxLength={100}/></label><label className="farm-form-field">Preferred language<select name="language" defaultValue={language}><option>English</option><option>Hindi</option><option>Telugu</option></select></label><label className="farm-form-field">Location<input name="location" defaultValue={farmLocation} required maxLength={100}/></label><label className="farm-form-field">Farm acreage<input name="acreage" type="number" min="0.1" max="10000" step="0.1" defaultValue={farmAcreage} required/></label><label className="farm-form-field">Latitude<input name="latitude" type="number" min="-90" max="90" step="any" defaultValue={farmLatitude} required/></label><label className="farm-form-field">Longitude<input name="longitude" type="number" min="-180" max="180" step="any" defaultValue={farmLongitude} required/></label><label className="farm-form-field">Crop<select name="crop" defaultValue={crop}>{crops.map(item => <option key={item}>{item}</option>)}</select></label><label className="farm-form-field">Growth stage<select name="growthStage" defaultValue={growthStage}><option value="seedling">Seedling</option><option value="vegetative">Vegetative</option><option value="flowering">Flowering</option><option value="maturity">Maturity</option></select></label></div><div className="farm-form-footer"><button type="button" className="cancel-btn" onClick={() => setShowFarmForm(false)}>Cancel</button><button type="submit" className="save-farm-btn"><Check size={15}/> Save farm profile</button></div></form></section></div>}
    </main>
  )
}
