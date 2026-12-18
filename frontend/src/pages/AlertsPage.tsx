import { useState } from 'react'
import useSWR from 'swr'
import { Bell, Check, CircleHelp, LoaderCircle, RefreshCw, Send, ShieldAlert } from 'lucide-react'
import type { Navigate } from '../App'
import { StepEmpty } from '../components/StepEmpty'
import { useFarmFlow } from '../context/FarmFlowContext'
import { api } from '../services/api'

function deliveryLabel(channel: string) {
  if (channel === 'sns-topic') return { label: 'SNS', className: 'sns' }
  if (channel === 'email') return { label: 'Email', className: 'email' }
  return { label: 'In-app', className: 'in-app' }
}

export function AlertsPage({ navigate }: { navigate: Navigate }) {
  const { farmer, farm } = useFarmFlow()
  const [isSending, setIsSending] = useState(false)
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')
  const { data, error, isLoading, mutate } = useSWR(farmer ? ['alerts', farmer.id] : null, ([, id]) => api.getAlerts(id), { revalidateOnFocus: false })

  if (!farmer || !farm) return <StepEmpty navigate={navigate}/>

  const sendTest = async () => {
    setIsSending(true)
    setNotice('')
    setActionError('')
    try {
      await api.triggerTestAlert({ farmerId: farmer.id, message: `Winter Crop Shield test alert for ${farm.name}` })
      await mutate()
      setNotice('Test alert sent. Check this list for its delivery status.')
      window.setTimeout(() => setNotice(''), 5000)
    } catch (requestError) {
      setActionError(requestError instanceof Error ? requestError.message : 'The test alert could not be sent. Please try again.')
    } finally {
      setIsSending(false)
    }
  }

  const alerts = data?.alerts ?? []

  return <div className="step-page alerts-page">
    <div className="step-intro"><span className="step-kicker">STEP 5 · ALERTS & HISTORY</span><h1>Your farm alerts</h1><p>Updates for {farm.name} · {farmer.name}</p></div>
    <section className="test-alert-card"><span className="test-alert-icon"><Bell size={23}/></span><div><h2>Try an alert</h2><p>Send a test notification to check your farm alert setup.</p></div><button className="test-alert-button" onClick={() => void sendTest()} disabled={isSending}>{isSending ? <><LoaderCircle size={18} className="spinning"/>Sending…</> : <><Send size={18}/>Send Test Alert Now</>}</button></section>
    {farmer.receiveAlerts && farmer.alertSubscription === 'confirmation-required' && <div className="mode-note"><Bell size={18}/><span>Check {farmer.contact} and confirm your email subscription to receive external alerts.</span></div>}
    {farmer.receiveAlerts && farmer.alertSubscription === 'in-app-only' && <div className="mode-note"><Bell size={18}/><span>Mock mode is active. Alerts appear here only; no SMS or email was sent.</span></div>}
    {farmer.receiveAlerts && farmer.alertSubscription === 'subscription-unavailable' && <div className="inline-error" role="status"><Bell size={18}/><div><strong>External alerts could not be enabled.</strong><span>In-app alert history remains available.</span></div></div>}
    {notice && <div className="success-toast" role="status"><Check size={18}/>{notice}</div>}
    {actionError && <div className="inline-error" role="alert"><ShieldAlert size={19}/><div><strong>Could not send your test alert.</strong><span>{actionError}</span></div><button onClick={() => void sendTest()} disabled={isSending}>Try again</button></div>}
    <section className="alert-history-section" aria-labelledby="alerts-heading"><div className="section-title-row"><div><span className="step-kicker">YOUR NOTIFICATIONS</span><h2 id="alerts-heading">Recent history</h2></div><span className="history-count">{alerts.length} {alerts.length === 1 ? 'alert' : 'alerts'}</span></div>
      {isLoading ? <div className="page-loading" role="status"><LoaderCircle className="spinning" size={20}/><p>Loading alert history…</p></div> : error ? <div className="inline-error" role="alert"><ShieldAlert size={19}/><div><strong>Alert history is not available right now.</strong><span>Please check your connection and try again.</span></div><button onClick={() => void mutate()}><RefreshCw size={16}/> Retry</button></div> : alerts.length ? <ol className="alert-timeline">{alerts.map((alert: any) => { const delivery = deliveryLabel(alert.channel); return <li className="alert-history-row" key={alert.id}><span className={`alert-history-icon ${alert.title?.toLowerCase().includes('frost') ? 'frost' : 'general'}`}><Bell size={18}/></span><div className="alert-history-copy"><div className="alert-title-line"><h3>{alert.title || 'Farm update'}</h3><span className={`delivery-badge ${delivery.className}`}>{delivery.label}</span></div><p>{alert.message}</p><time dateTime={alert.createdAt}>{new Date(alert.createdAt).toLocaleString()}</time></div><span className="delivery-status"><Check size={15}/> {alert.status === 'sent' ? 'Sent' : alert.status === 'in-app' ? 'In-app' : 'Recorded'}</span></li> })}</ol> : <div className="alerts-empty"><span><Bell size={24}/></span><h3>No alerts yet</h3><p>Your forecast warnings and test notifications will appear here.</p><button className="secondary-cta" onClick={() => void sendTest()}>Send a test alert</button></div>}
    </section>
    <p className="forecast-disclaimer">A notification shares forecast guidance, not a field diagnosis. Ask a local agriculture expert if you are unsure.</p>
    <div className="step-next-row"><span>Your five-step farm check is complete.</span><button className="secondary-cta" onClick={() => navigate('/dashboard')}>Back to risk summary</button></div>
  </div>
}
