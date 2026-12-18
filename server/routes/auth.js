import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import pool from '../db/pool.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()
const normalizeMobile = (value) => String(value || '').trim().replace(/[\s().-]/g, '')
const validAvatar = (value) => value == null || value === '' || (typeof value === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value) && value.length <= 260000)
const createToken = (user) => jwt.sign({ id: user.id, username: user.username, email: user.email }, process.env.JWT_SECRET, { expiresIn: '7d' })
const publicUser = (row) => ({
  id: row.id,
  username: row.username,
  email: row.email,
  mobile: row.mobile,
  full_name: row.full_name,
  avatar_url: row.avatar_url,
  date_of_birth: row.date_of_birth,
  created_at: row.created_at,
  is_admin: row.is_admin === true,
})
const userQuery = `SELECT u.id, u.username, u.email, u.mobile, u.created_at, u.is_admin,
  p.full_name, p.avatar_url, p.date_of_birth
  FROM users u LEFT JOIN player_profiles p ON p.user_id = u.id WHERE u.id = $1`

router.post('/register', async (req, res, next) => {
  const fullName = String(req.body.fullName || '').trim()
  const username = String(req.body.username || '').trim() || null
  const email = String(req.body.email || '').trim().toLowerCase() || null
  const mobile = normalizeMobile(req.body.mobile) || null
  const dateOfBirth = String(req.body.dateOfBirth || '').trim() || null
  const password = String(req.body.password || '')
  const confirmPassword = String(req.body.confirmPassword || '')
  const avatar = req.body.avatar || null
  const themeSide = req.body.themeSide === 'red' ? 'red' : 'blue'
  const primaryColor = themeSide === 'red' ? '#ff315b' : '#00d9ff'
  if (fullName.length < 2 || fullName.length > 80) return res.status(400).json({ message: 'Full name must be between 2 and 80 characters.' })
  if (!dateOfBirth) return res.status(400).json({ message: 'Date of birth is required.' })
  if (!username && !email && !mobile) return res.status(400).json({ message: 'Add at least one: username, email, or mobile number.' })
  if (username && !/^[A-Za-z0-9_.-]{3,24}$/.test(username)) return res.status(400).json({ message: 'Username must be 3–24 letters, numbers, dots, dashes, or underscores.' })
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ message: 'Enter a valid email address.' })
  if (mobile && !/^\+?[0-9]{7,15}$/.test(mobile)) return res.status(400).json({ message: 'Enter a valid mobile number with 7–15 digits.' })
  if (dateOfBirth) {
    const [year, month, day] = dateOfBirth.split('-').map(Number)
    const date = new Date(Date.UTC(year, month - 1, day))
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth) || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day || date > new Date()) return res.status(400).json({ message: 'Enter a valid date of birth.' })
  }
  if (password.length < 8 || password.length > 128) return res.status(400).json({ message: 'Password must be 8–128 characters.' })
  if (password !== confirmPassword) return res.status(400).json({ message: 'Passwords do not match.' })
  if (!validAvatar(avatar)) return res.status(400).json({ message: 'Choose a PNG, JPEG, or WebP profile picture smaller than 200 KB.' })
  let client
  try {
    client = await pool.connect()
    const passwordHash = await bcrypt.hash(password, 12)
    await client.query('BEGIN')
    const { rows } = await client.query(
      'INSERT INTO users (username, email, mobile, password_hash) VALUES ($1, $2, $3, $4) RETURNING id, username, email, mobile, created_at',
      [username, email, mobile, passwordHash],
    )
    const user = rows[0]
    await client.query('INSERT INTO player_profiles (user_id, full_name, display_name, avatar_url, date_of_birth) VALUES ($1, $2, $3, $4, $5)', [user.id, fullName, username || fullName.slice(0, 40), avatar, dateOfBirth])
    await client.query('INSERT INTO user_settings (user_id) VALUES ($1)', [user.id])
    await client.query('COMMIT')
    const responseUser = { ...user, full_name: fullName, avatar_url: avatar, date_of_birth: dateOfBirth, primary_color: primaryColor }
    res.status(201).json({ user: responseUser, token: createToken(responseUser) })
  } catch (error) {
    if (client) await client.query('ROLLBACK').catch(() => {})
    if (error.code === '23505') {
      const identifier = String(error.constraint || '').includes('username') ? 'username'
        : String(error.constraint || '').includes('email') ? 'email'
          : String(error.constraint || '').includes('mobile') ? 'mobile number' : 'sign-in detail'
      return res.status(409).json({ message: `That ${identifier} is already in use. Try logging in or choose a different one.` })
    }
    next(error)
  } finally { client?.release() }
})

router.post('/login', async (req, res, next) => {
  const identity = String(req.body.identity || req.body.email || '').trim()
  if (!identity) return res.status(400).json({ message: 'Enter your username, email, or mobile number.' })
  const mobile = normalizeMobile(identity)
  const password = String(req.body.password || '')
  try {
    const { rows } = await pool.query(`SELECT u.id, u.username, u.email, u.mobile, u.password_hash, u.created_at, u.is_admin,
      p.full_name, p.avatar_url, p.date_of_birth
      FROM users u LEFT JOIN player_profiles p ON p.user_id = u.id
      WHERE LOWER(COALESCE(u.username, '')) = LOWER($1)
        OR LOWER(COALESCE(u.email, '')) = LOWER($1)
        OR COALESCE(u.mobile, '') = $2 LIMIT 1`, [identity, mobile])
    if (!rows[0] || !(await bcrypt.compare(password, rows[0].password_hash))) return res.status(401).json({ message: 'Username, email, mobile number, or password is incorrect.' })
    const { password_hash, ...row } = rows[0]
    const user = publicUser(row)
    res.json({ user, token: createToken(user) })
  } catch (error) { next(error) }
})

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(userQuery, [req.user.id])
    if (!rows[0]) return res.status(404).json({ message: 'Player not found.' })
    res.json({ user: publicUser(rows[0]) })
  } catch (error) { next(error) }
})

router.put('/me', requireAuth, async (req, res, next) => {
  const username = String(req.body.username || '').trim() || null
  const avatar = req.body.avatar || null
  const fullName = String(req.body.fullName || '').trim() || null
  const email = String(req.body.email || '').trim().toLowerCase() || null
  const mobile = normalizeMobile(req.body.mobile) || null
  const dateOfBirth = String(req.body.dateOfBirth || '').trim() || null
  if (username && !/^[A-Za-z0-9_.-]{3,24}$/.test(username)) return res.status(400).json({ message: 'Username must be 3–24 letters, numbers, dots, dashes, or underscores.' })
  if (!validAvatar(avatar)) return res.status(400).json({ message: 'Choose a PNG, JPEG, or WebP profile picture smaller than 200 KB.' })
  if (fullName && (fullName.length < 2 || fullName.length > 80)) return res.status(400).json({ message: 'Full name must be between 2 and 80 characters.' })
  if (email && (email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return res.status(400).json({ message: 'Enter a valid email address.' })
  if (mobile && !/^\+?[0-9]{7,15}$/.test(mobile)) return res.status(400).json({ message: 'Enter a valid mobile number with 7–15 digits.' })
  if (dateOfBirth) {
    const [year, month, day] = dateOfBirth.split('-').map(Number)
    const date = new Date(Date.UTC(year, month - 1, day))
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth) || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day || date > new Date()) return res.status(400).json({ message: 'Enter a valid date of birth.' })
  }
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const { rows: currentRows } = await client.query('SELECT email,mobile FROM users WHERE id=$1 FOR UPDATE', [req.user.id])
    if (!currentRows[0]) { await client.query('ROLLBACK'); return res.status(404).json({ message: 'Player not found.' }) }
    if (!username && !(currentRows[0].email || email) && !(currentRows[0].mobile || mobile)) {
      await client.query('ROLLBACK')
      return res.status(400).json({ message: 'Keep at least one sign-in detail: username, email, or mobile number.' })
    }
    await client.query('UPDATE users SET username=$2,email=COALESCE(email,$3),mobile=COALESCE(mobile,$4),updated_at=NOW() WHERE id=$1', [req.user.id, username, email, mobile])
    await client.query(`INSERT INTO player_profiles (user_id, avatar_url, display_name, full_name, date_of_birth)
      VALUES ($1,$2,COALESCE($3,$4,'Player'),$4,$5)
      ON CONFLICT (user_id) DO UPDATE SET avatar_url=$2,display_name=COALESCE($3,player_profiles.display_name),
      full_name=COALESCE(player_profiles.full_name,$4),date_of_birth=COALESCE(player_profiles.date_of_birth,$5),updated_at=NOW()`, [req.user.id, avatar, username, fullName, dateOfBirth])
    const { rows } = await client.query(userQuery, [req.user.id])
    await client.query('COMMIT')
    res.json({ user: publicUser(rows[0]) })
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    if (error.code === '23505') {
      if (String(error.constraint || '').includes('email')) return res.status(409).json({ message: 'That email address is already connected to another account.' })
      if (String(error.constraint || '').includes('mobile')) return res.status(409).json({ message: 'That mobile number is already connected to another account.' })
      return res.status(409).json({ message: 'That username is already in use.' })
    }
    next(error)
  } finally { client.release() }
})

router.put('/change-password', requireAuth, async (req, res, next) => {
  const currentPassword = String(req.body.currentPassword || '')
  const newPassword = String(req.body.newPassword || '')
  const confirmPassword = String(req.body.confirmPassword || '')
  if (newPassword.length < 8 || newPassword.length > 128) return res.status(400).json({ message: 'New password must be 8–128 characters.' })
  if (newPassword !== confirmPassword) return res.status(400).json({ message: 'New passwords do not match.' })
  if (currentPassword === newPassword) return res.status(400).json({ message: 'Choose a new password different from your current one.' })
  try {
    const { rows } = await pool.query('SELECT password_hash FROM users WHERE id = $1', [req.user.id])
    if (!rows[0] || !(await bcrypt.compare(currentPassword, rows[0].password_hash))) return res.status(401).json({ message: 'Current password is incorrect.' })
    const passwordHash = await bcrypt.hash(newPassword, 12)
    await pool.query('UPDATE users SET password_hash = $2, updated_at = NOW() WHERE id = $1', [req.user.id, passwordHash])
    res.json({ changed: true })
  } catch (error) { next(error) }
})

export default router
