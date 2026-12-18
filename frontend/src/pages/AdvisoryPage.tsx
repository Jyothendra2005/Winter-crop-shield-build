import { useState } from 'react'
import useSWR from 'swr'
import { AudioLines, Check, CircleHelp, Leaf, LoaderCircle, RefreshCw, ShieldCheck, Sun } from 'lucide-react'
import type { Navigate } from '../App'
import { StepEmpty } from '../components/StepEmpty'
import { useFarmFlow } from '../context/FarmFlowContext'
import { api } from '../services/api'

const safeSteps = {
  English: [
    { title: 'Before sunset', text: 'If frost is forecast, consider light irrigation before sunset. Avoid leaving standing water in the field.' },
    { title: 'At first light', text: 'Check a few plants in different parts of the field. Note any leaves that look dry, dark, or water-soaked.' },
    { title: 'Before treating', text: 'Ask a local agriculture expert to confirm what you see. Do not choose a treatment from weather risk alone.' },
  ],
  Hindi: [
    { title: 'सूर्यास्त से पहले', text: 'पाला आने का अनुमान हो तो हल्की सिंचाई पर विचार करें। खेत में पानी जमा न होने दें।' },
    { title: 'सुबह जल्दी', text: 'खेत के अलग-अलग हिस्सों में कुछ पौधों को देखें। सूखी, गहरी या पानी जैसी दिखने वाली पत्तियों पर ध्यान दें।' },
    { title: 'उपचार से पहले', text: 'फसल विशेषज्ञ से जांच करवाएं। केवल मौसम के जोखिम के आधार पर उपचार न चुनें।' },
  ],
  Telugu: [
    { title: 'సూర్యాస్తమయానికి ముందు', text: 'మంచు అంచనా ఉంటే తేలికపాటి నీటిపారుదల చేయండి. పొలంలో నీరు నిల్వ ఉండనివ్వకండి.' },
    { title: 'తెల్లవారుజామున', text: 'పొలంలోని వేర్వేరు ప్రాంతాల్లో కొన్ని మొక్కలను పరిశీలించండి. ఎండిన, ముదురు లేదా తడి మచ్చలున్న ఆకులను గమనించండి.' },
    { title: 'చికిత్సకు ముందు', text: 'మీరు గమనించిన వాటిని వ్యవసాయ నిపుణుడితో నిర్ధారించండి. వాతావరణ ప్రమాదం మాత్రమే ఆధారంగా చికిత్స ఎంచుకోవద్దు.' },
  ],
}

export function AdvisoryPage({ navigate }: { navigate: Navigate }) {
  const { farmer, farm, language } = useFarmFlow()
  const [voiceLoading, setVoiceLoading] = useState(false)
  const [voiceNotice, setVoiceNotice] = useState('')
  const [audioElement, setAudioElement] = useState<HTMLAudioElement | null>(null)
  const { data: riskData } = useSWR(farm ? ['risk', farm.id] : null, ([, id]) => api.getRisk(id), { revalidateOnFocus: false })
  const level = riskData?.frostRisk?.level ?? 'MEDIUM'
  const advisoryQuery = useSWR(farm && farmer ? ['advisory', farm.id, language, level] : null, ([, , preferredLanguage, riskLevel]) => api.createAdvisory({ crop: farm!.crop, language: preferredLanguage, riskLevel }), { revalidateOnFocus: false, revalidateOnReconnect: false, shouldRetryOnError: false })

  if (!farm || !farmer) return <StepEmpty navigate={navigate}/>

  const playAdvice = async () => {
    if (audioElement) { audioElement.pause(); setAudioElement(null) }
    setVoiceNotice('')
    setVoiceLoading(true)
    try {
      const response = await api.createAdvisory({ crop: farm.crop, language, riskLevel: level, includeAudio: true })
      if (!response.audioAvailable || !response.audioBase64) {
        setVoiceNotice(response.audioUnavailableReason || 'Voice audio is not available in demo mode.')
        return
      }
      const bytes = Uint8Array.from(atob(response.audioBase64), (character) => character.charCodeAt(0))
      const audioUrl = URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' }))
      const player = new Audio(audioUrl)
      player.onended = () => { URL.revokeObjectURL(audioUrl); setAudioElement(null) }
      setAudioElement(player)
      await player.play()
    } catch (error) {
      setVoiceNotice(error instanceof Error ? error.message : 'Audio could not be played. Please try again.')
    } finally {
      setVoiceLoading(false)
    }
  }

  const content = advisoryQuery.data
  const steps = Array.isArray(content?.steps) && content.steps.length >= 3 ? content.steps.slice(0, 3) : safeSteps[language]

  return <div className="step-page advisory-page">
    <div className="step-intro"><span className="step-kicker">STEP 4 · A SIMPLE ACTION PLAN</span><h1>Small steps for a safer field</h1><p>For {farm.crop} in the {farm.growthStage} stage · {farmer.name}</p></div>
    {advisoryQuery.isLoading && <div className="advisory-loading" role="status"><LoaderCircle size={20} className="spinning"/>Preparing simple guidance…</div>}
    {advisoryQuery.error && <div className="inline-error" role="alert"><CircleHelp size={19}/><div><strong>Could not reach the advisory service.</strong><span>Showing safe general guidance. You can try again.</span></div><button onClick={() => void advisoryQuery.mutate()}><RefreshCw size={16}/> Retry</button></div>}
    {content?.text && <div className="advisory-summary"><ShieldCheck size={20}/><p>{content.text}</p><span>{language} · {content.generatedBy === 'deterministic-safe-guidance' ? 'Safe general guidance' : 'Weather-aware guidance'}</span></div>}
    <section className="action-plan-cards" aria-label="Three steps for your field">{steps.map((step: { title: string; text: string }, index: number) => <article className="action-plan-card" key={`${language}-${index}`}><span className="action-plan-number">{index + 1}</span><span className="action-plan-icon">{index === 0 ? <Sun size={22}/> : index === 1 ? <Leaf size={22}/> : <ShieldCheck size={22}/>}</span><span className="action-plan-label">STEP {index + 1}</span><h2>{step.title}</h2><p>{step.text}</p>{index === 2 && <span className="no-chemical-note"><Check size={14}/> No pesticide or dosage guesswork</span>}</article>)}</section>
    <section className="listen-card"><div><span className="step-kicker">LISTEN IN {language.toUpperCase()}</span><h2>Prefer to listen?</h2><p>Hear your action plan in a clear voice.</p></div><button className="listen-button" onClick={() => void playAdvice()} disabled={voiceLoading}>{voiceLoading ? <LoaderCircle size={20} className="spinning"/> : <AudioLines size={21}/>}<span>{voiceLoading ? 'Preparing voice…' : 'Listen to advice'}</span></button></section>
    {voiceNotice && <p className="voice-note" role="status">{voiceNotice}</p>}
    <div className="step-next-row"><span>Keep an eye on your farm alerts.</span><button className="primary-cta" onClick={() => navigate('/alerts')}>Go to alerts <span aria-hidden="true">→</span></button></div>
  </div>
}
