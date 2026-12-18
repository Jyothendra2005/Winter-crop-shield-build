import { useState, type FormEvent } from 'react'
import { Check, CircleHelp, Flower2, Leaf, MapPin, Sprout, Wheat } from 'lucide-react'
import { api } from '../services/api'
import { useFarmFlow, type Language } from '../context/FarmFlowContext'
import type { Navigate } from '../App'

const crops = [
  { name: 'Potato', icon: Sprout, note: 'Aloo' },
  { name: 'Wheat', icon: Wheat, note: 'Gehun' },
  { name: 'Tomato', icon: Leaf, note: 'Tamatar' },
  { name: 'Mustard', icon: Flower2, note: 'Sarson' },
  { name: 'Chickpea', icon: Sprout, note: 'Chana' },
]
const languages: { id: Language; label: string; native: string }[] = [
  { id: 'English', label: 'English', native: 'English' },
  { id: 'Hindi', label: 'हिंदी', native: 'Hindi' },
  { id: 'Telugu', label: 'తెలుగు', native: 'Telugu' },
]
const locations = [
  { label: 'Choose a nearby place', name: '', latitude: '', longitude: '' },
  { label: 'Rampur, Uttar Pradesh', name: 'Rampur, Uttar Pradesh', latitude: '25.45', longitude: '81.85' },
  { label: 'Sitapur, Uttar Pradesh', name: 'Sitapur, Uttar Pradesh', latitude: '27.57', longitude: '80.68' },
  { label: 'Ludhiana, Punjab', name: 'Ludhiana, Punjab', latitude: '30.90', longitude: '75.85' },
  { label: 'Warangal, Telangana', name: 'Warangal, Telangana', latitude: '17.97', longitude: '79.60' },
]
const stages = [
  { id: 'seedling', label: 'Seedling', help: 'Just emerged' },
  { id: 'vegetative', label: 'Growing', help: 'Leaves & stems' },
  { id: 'flowering', label: 'Flowering', help: 'Flowers forming' },
  { id: 'maturity', label: 'Maturity', help: 'Ready to harvest' },
]

export function RegisterPage({ navigate }: { navigate: Navigate }) {
  const { setRegistration, language, setLanguage } = useFarmFlow()
  const [name, setName] = useState('')
  const [contact, setContact] = useState('')
  const [farmName, setFarmName] = useState('')
  const [location, setLocation] = useState('')
  const [latitude, setLatitude] = useState('')
  const [longitude, setLongitude] = useState('')
  const [crop, setCrop] = useState('')
  const [acreage, setAcreage] = useState('')
  const [growthStage, setGrowthStage] = useState('')
  const [receiveAlerts, setReceiveAlerts] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')

  const applyPreset = (value: string) => {
    const preset = locations.find((item) => item.label === value)
    if (!preset) return
    setLocation(preset.name)
    setLatitude(preset.latitude)
    setLongitude(preset.longitude)
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    if (!crop || !growthStage) {
      setError('Choose a crop and the stage it is at today.')
      return
    }
    setIsSaving(true)
    try {
      const farmer = await api.createFarmer({ name: name.trim(), contact: contact.trim(), language, receiveAlerts })
      const farm = await api.createFarm({
        farmerId: farmer.id,
        name: farmName.trim(),
        latitude: Number(latitude),
        longitude: Number(longitude),
        crop,
        acreage: Number(acreage),
        growthStage,
      })
      setRegistration(farmer, farm)
      document.documentElement.lang = language === 'English' ? 'en' : language === 'Hindi' ? 'hi' : 'te'
      navigate('/dashboard')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'We could not save your farm yet. Please try again.')
    } finally {
      setIsSaving(false)
    }
  }

  return <div className="step-page register-page">
    <div className="step-intro">
      <span className="step-kicker">LET&apos;S GET TO KNOW YOUR FARM</span>
      <h1>Start with your farm</h1>
      <p>Share a few details so we can check the winter forecast for your crop.</p>
    </div>
    <form className="registration-card" onSubmit={submit}>
      <section className="form-section" aria-labelledby="profile-heading">
        <div className="form-section-heading"><span className="form-section-icon"><Sprout size={19}/></span><div><h2 id="profile-heading">Your details</h2><p>So we can send helpful updates in your language.</p></div></div>
        <div className="form-grid">
          <label className="farm-field"><span>Your name</span><input autoComplete="name" placeholder="e.g. Sita Devi" value={name} onChange={(event) => setName(event.target.value)} maxLength={100} required/></label>
          <label className="farm-field"><span>Phone number or email</span><input autoComplete="email" inputMode="email" placeholder="e.g. 98765 43210" value={contact} onChange={(event) => setContact(event.target.value)} maxLength={100} required/><small>For important farm alerts</small></label>
        </div>
        <fieldset className="language-fieldset">
          <legend>Preferred language</legend>
          <div className="language-pills">{languages.map((item) => <button key={item.id} type="button" className={language === item.id ? 'selected' : ''} onClick={() => setLanguage(item.id)} aria-pressed={language === item.id}>{item.label}</button>)}</div>
        </fieldset>
        <label className="consent-row"><input type="checkbox" checked={receiveAlerts} onChange={(event) => setReceiveAlerts(event.target.checked)}/><span>Send me farm risk alerts at this contact (optional).</span></label>
      </section>

      <section className="form-section" aria-labelledby="farm-heading">
        <div className="form-section-heading"><span className="form-section-icon"><MapPin size={19}/></span><div><h2 id="farm-heading">Your field</h2><p>Choose a nearby place or enter your own coordinates.</p></div></div>
        <label className="farm-field location-preset"><span>Quick location</span><select defaultValue={locations[0].label} onChange={(event) => applyPreset(event.target.value)}>{locations.map((item) => <option key={item.label}>{item.label}</option>)}</select></label>
        <div className="form-grid location-grid">
          <label className="farm-field"><span>Village or city</span><input placeholder="e.g. Rampur, Uttar Pradesh" value={location} onChange={(event) => setLocation(event.target.value)} maxLength={100} required/></label>
          <label className="farm-field"><span>Field name</span><input placeholder="e.g. North field" value={farmName} onChange={(event) => setFarmName(event.target.value)} maxLength={100} required/></label>
        </div>
        <div className="form-grid coordinates-grid">
          <label className="farm-field"><span>Latitude</span><input inputMode="decimal" type="number" min="-90" max="90" step="any" placeholder="25.45" value={latitude} onChange={(event) => setLatitude(event.target.value)} required/><small>North / South position</small></label>
          <label className="farm-field"><span>Longitude</span><input inputMode="decimal" type="number" min="-180" max="180" step="any" placeholder="81.85" value={longitude} onChange={(event) => setLongitude(event.target.value)} required/><small>East / West position</small></label>
        </div>
      </section>

      <section className="form-section crop-section" aria-labelledby="crop-heading">
        <div className="form-section-heading"><span className="form-section-icon"><Leaf size={19}/></span><div><h2 id="crop-heading">What are you growing?</h2><p>Choose the crop in this field.</p></div></div>
        <div className="crop-picker">{crops.map((item) => { const Icon = item.icon; return <button type="button" key={item.name} className={`crop-choice ${crop === item.name ? 'selected' : ''}`} onClick={() => setCrop(item.name)} aria-pressed={crop === item.name}><Icon size={24}/><strong>{item.name}</strong><small>{item.note}</small>{crop === item.name && <Check className="crop-check" size={15}/>}</button> })}</div>
        <div className="crop-details-row">
          <label className="farm-field acreage-field"><span>Field size</span><div className="input-with-unit"><input inputMode="decimal" type="number" min="0.1" max="10000" step="0.1" placeholder="e.g. 2" value={acreage} onChange={(event) => setAcreage(event.target.value)} required/><span>acres</span></div></label>
          <fieldset className="growth-fieldset"><legend>What stage is it at?</legend><div className="growth-options">{stages.map((stage) => <button type="button" key={stage.id} className={growthStage === stage.id ? 'selected' : ''} onClick={() => setGrowthStage(stage.id)} aria-pressed={growthStage === stage.id}><strong>{stage.label}</strong><small>{stage.help}</small></button>)}</div></fieldset>
        </div>
      </section>
      {error && <div className="form-error" role="alert"><CircleHelp size={18}/><span>{error}</span><button type="button" onClick={() => setError('')}>Dismiss</button></div>}
      <div className="registration-submit"><p>Your details are sent to the farm API to create your profile and field.</p><button className="primary-cta" type="submit" disabled={isSaving}>{isSaving ? <><span className="button-spinner"/>Saving your farm…</> : <>Check My Farm Risk <span aria-hidden="true">→</span></>}</button><small>Forecasts are estimates, not field measurements.</small></div>
    </form>
    <p className="privacy-note"><CircleHelp size={15}/> Your contact is only used for farm updates if you choose to receive alerts.</p>
  </div>
}
