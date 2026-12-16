import { readFile } from 'node:fs/promises'
import { Router } from 'express'
import pool from '../db/pool.js'
import { requireAuth } from '../middleware/auth.js'

const dictionaryText = await readFile(new URL('../../public/words-5-6.txt', import.meta.url), 'utf8')
const validWords = new Set(dictionaryText.split(/\r?\n/).filter(Boolean))
const router = Router()

router.use(requireAuth)

router.get('/library', async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT word, first_used_at FROM word_library WHERE user_id = $1 ORDER BY first_used_at DESC', [req.user.id])
    res.json({ words: rows })
  } catch (error) { next(error) }
})

router.get('/targets', async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT word, first_used_at FROM word_targets WHERE user_id = $1 ORDER BY first_used_at DESC', [req.user.id])
    res.json({ words: rows })
  } catch (error) { next(error) }
})

router.post('/targets', async (req, res, next) => {
  const word = String(req.body.word || '').trim().toLowerCase()
  if (!/^[a-z]{5,6}$/.test(word) || !validWords.has(word)) return res.status(400).json({ message: 'Enter a valid five- or six-letter English word.' })
  try {
    await pool.query('INSERT INTO word_targets (user_id, word) VALUES ($1, $2) ON CONFLICT (user_id, word) DO NOTHING', [req.user.id, word])
    res.status(204).end()
  } catch (error) { next(error) }
})

router.post('/library', async (req, res, next) => {
  const word = String(req.body.word || '').trim().toLowerCase()
  if (!/^[a-z]{5,6}$/.test(word) || !validWords.has(word)) return res.status(400).json({ message: 'Enter a valid five- or six-letter English word.' })
  try {
    const { rows } = await pool.query(
      'INSERT INTO word_library (user_id, word) VALUES ($1, $2) ON CONFLICT (user_id, word) DO NOTHING RETURNING word, first_used_at',
      [req.user.id, word],
    )
    res.status(rows[0] ? 201 : 200).json({ word: rows[0]?.word || word })
  } catch (error) { next(error) }
})

export default router
