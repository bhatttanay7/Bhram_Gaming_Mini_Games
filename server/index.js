import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import authRoutes from './routes/auth.js'
import wordRoutes from './routes/words.js'
import socialRoutes from './routes/social.js'
import adminRoutes from './routes/admin.js'
import pool from './db/pool.js'

if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required. Copy .env.example to .env and set it.')
const app = express()
const port = Number(process.env.PORT) || 5000
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }))
app.use(express.json({ limit: '512kb' }))
app.get('/api/health', async (_req, res) => {
  try { await pool.query('SELECT 1'); res.json({ status: 'ok', database: 'connected' }) }
  catch { res.status(503).json({ status: 'error', database: 'unavailable' }) }
})
app.use('/api/auth', authRoutes)
app.use('/api/words', wordRoutes)
app.use('/api/social', socialRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/*', (_req, res) => res.status(404).json({ message: 'API route not found.' }))

if (process.env.NODE_ENV === 'production') {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist')
  app.use(express.static(root))
  app.get('*', (_req, res) => res.sendFile(path.join(root, 'index.html')))
}

app.use((error, _req, res, _next) => {
  console.error(error)
  res.status(500).json({ message: 'Something went wrong. Please try again.' })
})

app.listen(port, () => console.log(`Bhram Gaming server listening on http://localhost:${port}`))
