import { useEffect, useState, type FormEvent, type DragEvent } from 'react'
import useSWR from 'swr'
import { AlertTriangle, Camera, Check, CloudSun, ImagePlus, LoaderCircle, ShieldAlert, Sprout, Upload } from 'lucide-react'
import type { Navigate } from '../App'
import { StepEmpty } from '../components/StepEmpty'
import { useFarmFlow } from '../context/FarmFlowContext'
import { api } from '../services/api'

const processSteps = ['Send leaf photo securely', 'Check local weather', 'Prepare assistive observations']

function fileToBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = String(reader.result || '')
      const base64 = result.split(',')[1]
      if (base64) resolve(base64)
      else reject(new Error('We could not read that photo. Please choose it again.'))
    }
    reader.onerror = () => reject(new Error('We could not read that photo. Please choose it again.'))
    reader.readAsDataURL(file)
  })
}

export function DiagnosePage({ navigate }: { navigate: Navigate }) {
  const { farmer, farm } = useFarmFlow()
  const [file, setFile] = useState<File | null>(null)
  const [photoUrl, setPhotoUrl] = useState('')
  const [fileError, setFileError] = useState('')
  const [requestError, setRequestError] = useState('')
  const [result, setResult] = useState<any>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const statusQuery = useSWR('service-status', api.getStatus, { revalidateOnFocus: false, shouldRetryOnError: false })
  const mockMode = !statusQuery.data || statusQuery.data.mode === 'mock'

  useEffect(() => {
    if (!file) { setPhotoUrl(''); return }
    const url = URL.createObjectURL(file)
    setPhotoUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  if (!farm || !farmer) return <StepEmpty navigate={navigate}/>

  const acceptFile = (nextFile?: File) => {
    setFileError('')
    setRequestError('')
    setResult(null)
    if (!nextFile) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(nextFile.type)) {
      setFileError('Choose a JPG, PNG, or WebP leaf photo.')
      return
    }
    if (nextFile.size > 5 * 1024 * 1024) {
      setFileError('That photo is over 5 MB. Choose a smaller image.')
      return
    }
    setFile(nextFile)
  }

  const dropPhoto = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault()
    acceptFile(event.dataTransfer.files[0])
  }

  const submit = async (event?: FormEvent) => {
    event?.preventDefault()
    if (!file) { setFileError('Take or choose a clear photo of one leaf first.'); return }
    setIsSubmitting(true)
    setRequestError('')
    try {
      const imageBase64 = await fileToBase64(file)
      const response = await api.createDiagnosis({ farmId: farm.id, imageBase64, mimeType: file.type })
      setResult(response.assessment)
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : 'We could not prepare an assessment. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const assessment = result
  const possibleConditions = Array.isArray(assessment?.possibleConditions) ? assessment.possibleConditions : []
  const coldConditions = possibleConditions.filter((item: any) => /frost|cold|chill/i.test(item.name || ''))
  const fungalConditions = possibleConditions.filter((item: any) => /fung|blight|rust|mildew|rot/i.test(item.name || ''))
  const otherConditions = possibleConditions.filter((item: any) => !coldConditions.includes(item) && !fungalConditions.includes(item))

  return <div className="step-page diagnose-page">
    <div className="step-intro"><span className="step-kicker">STEP 3 · LEAF PHOTO CHECK</span><h1>Notice something on a leaf?</h1><p>Take a clear photo. The weather around your farm helps put what we see in context.</p></div>
    {mockMode && <div className="mode-note"><CloudSun size={18}/><span><strong>Demo mode:</strong> your photo is sent to the local API only. S3 storage and Bedrock AI are not connected, so no AI diagnosis will be returned.</span></div>}
    <form className="diagnose-layout" onSubmit={submit}>
      <section className="photo-card" aria-labelledby="photo-title"><div className="section-title-row"><div><span className="step-kicker">YOUR {farm.crop.toUpperCase()} FIELD</span><h2 id="photo-title">Take or upload a leaf photo</h2></div><span className="photo-limit">MAX 5 MB</span></div>
        <label className={`photo-dropzone ${photoUrl ? 'has-photo' : ''}`} onDragOver={(event) => event.preventDefault()} onDrop={dropPhoto}>
          <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={(event) => acceptFile(event.target.files?.[0])} aria-label="Take or upload a leaf photo"/>
          {photoUrl ? <><img src={photoUrl} alt="Preview of selected crop leaf"/><span className="photo-change-hint"><ImagePlus size={18}/> Choose another photo</span></> : <span className="photo-prompt"><span className="photo-prompt-icon"><Camera size={27}/></span><strong>Take or upload leaf photo</strong><span>Tap to use your camera, browse files, or drop a photo here.</span><small>JPG, PNG or WebP · under 5 MB</small></span>}
        </label>
        {fileError && <p className="field-error" role="alert">{fileError}</p>}
        <div className="photo-context"><Sprout size={17}/><span><strong>{farm.crop}</strong> · {farm.growthStage} stage · {farm.name}</span></div>
        <button className="primary-cta diagnose-submit" type="submit" disabled={isSubmitting || !file}>{isSubmitting ? <><LoaderCircle className="spinning" size={19}/> Preparing assessment…</> : <>Check this leaf <span aria-hidden="true">→</span></>}</button>
      </section>
      <aside className="diagnosis-process-card"><span className="step-kicker">WHAT HAPPENS NEXT</span><h2>A careful, weather-aware check</h2><ol className={`diagnosis-process ${isSubmitting ? 'processing' : ''}`}>
        {processSteps.map((step, index) => <li key={step} className={isSubmitting && index === 0 ? 'current' : ''}><span className="process-index">{isSubmitting && index === 0 ? <LoaderCircle size={16} className="spinning"/> : index + 1}</span><span>{step}</span></li>)}
      </ol><p>Cold injury and fungal disease can look different. High humidity or low temperature alone cannot confirm infection.</p>
    </aside></form>
    {requestError && <div className="inline-error" role="alert"><AlertTriangle size={19}/><div><strong>We couldn&apos;t complete the leaf check.</strong><span>{requestError}</span></div><button onClick={() => void submit()} disabled={isSubmitting}>Try again</button></div>}
    {assessment && <section className="assessment-results" aria-labelledby="assessment-title"><div className="assessment-heading"><div><span className="step-kicker">LEAF CHECK RESULT</span><h2 id="assessment-title">What we can observe</h2></div><span className="uncertainty-badge"><ShieldAlert size={16}/> Assistive assessment — not a guaranteed diagnosis</span></div>
      {mockMode && <div className="mode-note"><AlertTriangle size={18}/><span>No Bedrock model is connected in demo mode. This response is safe fallback guidance, not AI analysis.</span></div>}
      <div className="result-card-grid"><article className="result-card"><span className="result-card-number">A</span><h3>What we see</h3>{assessment.visibleObservations?.length ? <ul>{assessment.visibleObservations.map((item: string, index: number) => <li key={index}>{item}</li>)}</ul> : <p>No visible observations were returned.</p>}</article>
      <article className="result-card"><span className="result-card-number">B</span><h3>Possible causes</h3><div className="cause-group frost-cause"><strong>Frost or cold injury</strong>{coldConditions.length ? coldConditions.map((item: any) => <p key={item.name}>{item.name}{item.evidence ? ` — ${item.evidence}` : ''}</p>) : <p>No cold-injury finding was returned.</p>}</div><div className="cause-group fungal-cause"><strong>Possible fungal condition</strong>{fungalConditions.length ? fungalConditions.map((item: any) => <p key={item.name}>{item.name}{item.evidence ? ` — ${item.evidence}` : ''}</p>) : <p>No fungal finding was returned. Weather alone cannot confirm one.</p>}</div>{otherConditions.map((item: any) => <p key={item.name}>{item.name}: {item.evidence}</p>)}</article>
      <article className="result-card weather-reasoning-card"><span className="result-card-number">C</span><h3>Why weather matters</h3><p>{assessment.weatherReasoning || 'The current weather context was not available for this assessment.'}</p></article>
      <article className="result-card safe-steps-card"><span className="result-card-number">D</span><h3>Safe next steps</h3>{assessment.safeNextSteps?.length ? <ol>{assessment.safeNextSteps.map((item: string, index: number) => <li key={index}><span>{index + 1}</span>{item}</li>)}</ol> : <p>Ask a local agriculture expert to inspect the crop before treatment.</p>}</article></div>
      <p className="forecast-disclaimer">{assessment.uncertaintyNote || 'This is an assistive assessment, not a guaranteed diagnosis. Ask a local agriculture expert before treatment.'}</p>
      <button className="secondary-cta" onClick={() => navigate('/advisory')}>Continue to action plan <span aria-hidden="true">→</span></button>
    </section>}
  </div>
}
