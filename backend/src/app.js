import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import api from './routes/api.js'

const app = express()
app.disable('x-powered-by')
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
app.use(cors({ origin: (process.env.CORS_ORIGIN || 'http://localhost:3000').split(',').map((value) => value.trim()), methods: ['GET', 'POST'], allowedHeaders: ['Content-Type'] }))
app.use(express.json({ limit: '7mb' }))
app.get('/health', (_req, res) => res.json({ success: true, data: { status: 'ok', mode: process.env.USE_MOCK_AWS === 'false' ? 'aws' : 'mock' } }))
app.use('/api', api)
app.use((error, _req, res, _next) => {
  if (error?.type === 'entity.too.large') return res.status(413).json({ success: false, error: 'Request payload is too large' })
  return res.status(500).json({ success: false, error: 'Unexpected server error' })
})

export default app
