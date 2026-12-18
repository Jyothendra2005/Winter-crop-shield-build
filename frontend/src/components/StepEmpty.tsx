import { Sprout } from 'lucide-react'
import type { Navigate } from '../App'

export function StepEmpty({ navigate }: { navigate: Navigate }) {
  return <section className="empty-step-card" aria-labelledby="empty-step-title">
    <span className="empty-step-icon"><Sprout size={28}/></span>
    <h1 id="empty-step-title">Let&apos;s add your farm first</h1>
    <p>We need your crop and location before we can check weather, leaves, advice, or alerts.</p>
    <button className="primary-cta" onClick={() => navigate('/register')}>Register your first farm <span aria-hidden="true">→</span></button>
  </section>
}
