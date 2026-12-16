import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import './account.css'

async function readProfilePicture(file) {
  if (!file || !file.type.startsWith('image/')) throw new Error('Choose an image file for your profile picture.')
  if (file.size > 8 * 1024 * 1024) throw new Error('Choose an image smaller than 8 MB.')
  const source = await createImageBitmap(file)
  const scale = Math.min(1, 320 / Math.max(source.width, source.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(source.width * scale))
  canvas.height = Math.max(1, Math.round(source.height * scale))
  canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height)
  source.close()
  const data = canvas.toDataURL('image/jpeg', .76)
  if (data.length > 250000) throw new Error('That image is too large after resizing. Choose another picture.')
  return data
}

async function accountRequest(path, options = {}) {
  const response = await fetch(`/api/auth${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('sq_token') || ''}`, ...(options.headers || {}) },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.message || 'That request could not be completed.')
  return data
}

export function AuthPage({ mode, onAuth, notify }) {
  const register = mode === 'register'
  const [form, setForm] = useState({ fullName: '', username: '', email: '', mobile: '', dateOfBirth: '', password: '', confirmPassword: '', avatar: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  const picture = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    try { setForm((current) => ({ ...current, avatar: '' })); const avatar = await readProfilePicture(file); setForm((current) => ({ ...current, avatar })); setError('') }
    catch (reason) { setError(reason.message); event.target.value = '' }
  }
  const submit = async (event) => {
    event.preventDefault(); setError('')
    if (register && !form.username.trim() && !form.email.trim() && !form.mobile.trim()) { setError('Add at least one: username, email, or mobile number.'); return }
    if (register && form.password !== form.confirmPassword) { setError('Passwords do not match.'); return }
    setLoading(true)
    try {
      const payload = register ? form : { identity: form.identity, password: form.password }
      const response = await fetch(`/api/auth/${register ? 'register' : 'login'}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.message || 'That request could not be completed.')
      onAuth(data); notify(register ? 'Your account is ready.' : `Welcome back${data.user.full_name ? `, ${data.user.full_name}` : ''}!`); navigate('/games')
    } catch (reason) { setError(reason.message === 'Failed to fetch' ? 'Can’t reach the server. Check your connection and try again.' : reason.message) }
    finally { setLoading(false) }
  }
  return <main className="auth-page account-auth-page"><div className="auth-art"><div className="auth-art-copy"><div className="eyebrow">BHRAM GAMING · PLAYER ACCESS</div><h2>{register ? <>Your next<br/>favorite thing<br/><span>starts here.</span></> : <>A little play<br/>goes a <span>long way.</span></>}</h2><p>{register ? 'Create your player profile and bring your friends into the arcade.' : 'Log in to find your games, friends, and recent activity.'}</p><div className="auth-art-sticker">✳<span>PLAY<br/>A LITTLE</span></div><div className="auth-art-foot">YOUR FIVE-MINUTE HAPPY PLACE · OPEN ALL DAY</div></div><div className="auth-orb"/><div className="auth-squiggle">〰</div></div><div className="auth-form-side"><div className="auth-form-wrap account-form-wrap"><div className="eyebrow dark-eyebrow">{register ? 'CREATE YOUR ACCOUNT' : 'WELCOME BACK'}</div><h1>{register ? 'Make yourself at home.' : 'Ready for another round?'}</h1><p className="auth-subtitle">{register ? 'Your profile stays yours. Add at least one way to sign in.' : 'Use your username, email, or mobile number.'}</p>{error && <div className="inline-alert" role="alert"><span>!</span>{error}</div>}
    <form className="auth-form account-form" onSubmit={submit}>
      {register ? <>
        <label>Profile picture <span className="optional-label">Optional</span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={picture}/></label>
        {form.avatar && <img className="account-avatar-preview" src={form.avatar} alt="Profile picture preview"/>}
        <label>Full name<input autoComplete="name" name="fullName" value={form.fullName} onChange={update} placeholder="Your full name" minLength="2" maxLength="80" required/></label>
        <label>Username <span className="optional-label">Optional</span><input autoComplete="username" name="username" value={form.username} onChange={update} placeholder="Choose a username" minLength="3" maxLength="24"/></label>
        <label>Email <span className="optional-label">Optional</span><input autoComplete="email" name="email" type="email" value={form.email} onChange={update} placeholder="you@example.com"/></label>
        <label>Mobile number <span className="optional-label">Optional</span><input autoComplete="tel" name="mobile" type="tel" value={form.mobile} onChange={update} placeholder="+1 555 012 3456"/></label>
        <p className="account-field-hint">Add at least one username, email, or mobile number.</p>
        <label>Date of birth<input autoComplete="bday" name="dateOfBirth" type="date" value={form.dateOfBirth} onChange={update} max={new Date().toISOString().slice(0,10)} required/></label>
        <label>Password<input autoComplete="new-password" name="password" type="password" value={form.password} onChange={update} placeholder="At least 8 characters" minLength="8" maxLength="128" required/></label>
        <label>Confirm password<input autoComplete="new-password" name="confirmPassword" type="password" value={form.confirmPassword} onChange={update} placeholder="Enter your password again" minLength="8" maxLength="128" required/></label>
      </> : <>
        <label>Username / Email / Mobile number<input autoComplete="username" name="identity" value={form.identity || ''} onChange={update} placeholder="Enter any sign-in detail" required/></label>
        <label>Password<input autoComplete="current-password" name="password" type="password" value={form.password} onChange={update} placeholder="Your password" required/></label>
      </>}
      <button className="button button-dark auth-submit" disabled={loading}>{loading ? <><span className="spinner"/> One sec…</> : <>{register ? 'Create account' : 'Log in'} <span>↗</span></>}</button>
    </form>
    <p className="auth-switch">{register ? 'Already have an account?' : 'New around here?'} <Link to={register ? '/login' : '/register'}>{register ? 'Log in' : 'Register'}</Link></p>
  </div></div></main>
}

export function MePage({ user: initialUser, onUserUpdate, confirmAction, notify }) {
  const [user, setUser] = useState(initialUser || {})
  const [username, setUsername] = useState(initialUser?.username || '')
  const [avatar, setAvatar] = useState(initialUser?.avatar_url || '')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)
  useEffect(() => {
    accountRequest('/me').then(({ user: fresh }) => { setUser(fresh); setUsername(fresh.username || ''); setAvatar(fresh.avatar_url || ''); onUserUpdate(fresh) }).catch((reason) => setError(reason.message))
  }, [])
  const choosePicture = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    try { setAvatar(await readProfilePicture(file)); setError('') }
    catch (reason) { setError(reason.message); event.target.value = '' }
  }
  const saveProfile = async (event) => {
    event.preventDefault(); setSavingProfile(true); setError(''); setNotice('')
    try {
      const { user: saved } = await accountRequest('/me', { method: 'PUT', body: JSON.stringify({ username, avatar }) })
      setUser(saved); setUsername(saved.username || ''); setAvatar(saved.avatar_url || ''); onUserUpdate(saved); notify('Profile updated.'); setNotice('Your profile has been saved.')
    } catch (reason) { setError(reason.message) }
    finally { setSavingProfile(false) }
  }
  const changePassword = async (event) => {
    event.preventDefault(); setError(''); setNotice('')
    if (newPassword !== confirmPassword) { setError('New passwords do not match.'); return }
    const confirmed = await confirmAction({ title: 'Change your password?', text: 'You will use the new password the next time you sign in.', confirmText: 'Change password' })
    if (!confirmed) return
    setSavingPassword(true)
    try {
      await accountRequest('/change-password', { method: 'PUT', body: JSON.stringify({ currentPassword, newPassword, confirmPassword }) })
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword(''); setNotice('Your password has been changed.'); notify('Password changed successfully.')
    } catch (reason) { setError(reason.message) }
    finally { setSavingPassword(false) }
  }
  const detail = (label, value) => <div className="me-detail"><small>{label}</small><b>{value || 'Not provided'}</b></div>
  return <main className="me-page"><section className="me-heading"><span className="eyebrow dark-eyebrow">YOUR PLAYER CARD</span><h1>Me <span className="serif-italic">tab.</span></h1><p>Keep your account details up to date.</p></section>{(error||notice)&&<p className={`account-message ${error?'account-error':''}`} role={error?'alert':'status'}>{error||notice}</p>}
    <section className="me-card panel-card"><header className="me-card-header"><div className="me-avatar">{avatar?<img src={avatar} alt="Your profile"/>:<span>{(user.full_name||user.username||'P').slice(0,1).toUpperCase()}</span>}</div><div><span className="eyebrow dark-eyebrow">PLAYER PROFILE</span><h2>{user.full_name || user.username || 'Player'}</h2></div></header>
      <form className="account-form me-edit-form" onSubmit={saveProfile}><label>Profile picture<input type="file" accept="image/png,image/jpeg,image/webp" onChange={choosePicture}/></label><label>Username<input autoComplete="username" value={username} onChange={(event)=>setUsername(event.target.value)} minLength="3" maxLength="24" placeholder="Optional username"/></label><button className="game-action" disabled={savingProfile}>{savingProfile?'Saving…':'Save profile'}</button></form>
      <div className="me-details">{detail('Full name',user.full_name)}{detail('Username',user.username)}{detail('Email',user.email)}{detail('Mobile number',user.mobile)}{detail('Date of birth',user.date_of_birth?.slice(0,10))}</div>
    </section>
    <section className="me-card panel-card"><div className="me-card-title"><span className="eyebrow dark-eyebrow">ACCOUNT SECURITY</span><h2>Change password</h2></div><form className="account-form me-password-form" onSubmit={changePassword}><label>Current password<input type="password" autoComplete="current-password" value={currentPassword} onChange={(event)=>setCurrentPassword(event.target.value)} required/></label><label>New password<input type="password" autoComplete="new-password" value={newPassword} onChange={(event)=>setNewPassword(event.target.value)} minLength="8" maxLength="128" required/></label><label>Confirm new password<input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event)=>setConfirmPassword(event.target.value)} minLength="8" maxLength="128" required/></label><button className="game-action" disabled={savingPassword}>{savingPassword?'Changing…':'Change password'}</button></form></section>
  </main>
}
