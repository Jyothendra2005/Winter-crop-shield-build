import { Bell, Check, ClipboardList, CloudSun, Leaf, Sprout } from 'lucide-react'
import type { Navigate } from '../App'
import { useFarmFlow, type Language } from '../context/FarmFlowContext'

const steps = [
  { path: '/register', label: 'Profile', full: 'Farm setup', icon: Sprout },
  { path: '/dashboard', label: 'Risk', full: 'Weather & risk', icon: CloudSun },
  { path: '/diagnose', label: 'Leaf check', full: 'Leaf photo', icon: Leaf },
  { path: '/advisory', label: 'Action plan', full: 'Action plan', icon: ClipboardList },
  { path: '/alerts', label: 'Alerts', full: 'Alerts & history', icon: Bell },
]

export function WorkflowShell({ currentPath, navigate, children }: { currentPath: string; navigate: Navigate; children: React.ReactNode }) {
  const { farmer, language, setLanguage } = useFarmFlow()
  const activeIndex = Math.max(0, steps.findIndex((step) => step.path === currentPath))
  const languages: Language[] = ['English', 'Hindi', 'Telugu']

  const go = (path: string) => navigate(path)
  const chooseLanguage = (next: Language) => {
    setLanguage(next)
    document.documentElement.lang = next === 'English' ? 'en' : next === 'Hindi' ? 'hi' : 'te'
  }

  return <div className="flow-app">
    <header className="flow-header">
      <button className="flow-brand" onClick={() => go('/register')} aria-label="Winter Crop Shield home">
        <span className="flow-brand-icon"><Sprout size={21}/></span>
        <span><strong>Winter Crop Shield</strong><small>YOUR FARM, STEP BY STEP</small></span>
      </button>
      <nav className="desktop-steps" aria-label="Farmer journey steps">
        {steps.map((step, index) => {
          const Icon = step.icon
          const isActive = index === activeIndex
          const isComplete = index < activeIndex
          return <button key={step.path} className={`desktop-step ${isActive ? 'active' : ''} ${isComplete ? 'complete' : ''}`} onClick={() => go(step.path)} aria-current={isActive ? 'step' : undefined}>
            <span className="step-number">{isComplete ? <Check size={14}/> : index + 1}</span>
            <span className="desktop-step-copy"><small>STEP {index + 1}</small><strong>{step.full}</strong></span>
            <Icon className="desktop-step-icon" size={17}/>
          </button>
        })}
      </nav>
      <div className="header-farmer">
        {farmer && <span className="farmer-greeting">Hello, <strong>{farmer.name.split(' ')[0]}</strong></span>}
        <label className="workflow-language"><span className="sr-only">Preferred language</span><select value={language} onChange={(event) => chooseLanguage(event.target.value as Language)} aria-label="Preferred language">
          {languages.map((item) => <option key={item} value={item}>{item === 'Hindi' ? 'हिंदी' : item === 'Telugu' ? 'తెలుగు' : 'English'}</option>)}
        </select></label>
      </div>
    </header>
    <div className="mobile-progress" aria-live="polite"><span>STEP {activeIndex + 1} OF 5</span><strong>{steps[activeIndex].full}</strong><div className="mobile-progress-track"><span style={{ width: `${((activeIndex + 1) / steps.length) * 100}%` }}/></div></div>
    <main className="flow-main" id="main-content">{children}</main>
    <nav className="mobile-step-nav" aria-label="Farmer journey steps">
      {steps.map((step, index) => {
        const Icon = step.icon
        const isActive = index === activeIndex
        return <button key={step.path} onClick={() => go(step.path)} className={isActive ? 'active' : ''} aria-current={isActive ? 'step' : undefined}>
          <Icon size={19}/><span>{step.label}</span>
        </button>
      })}
    </nav>
  </div>
}
