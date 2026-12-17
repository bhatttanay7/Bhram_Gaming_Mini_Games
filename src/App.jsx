import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { GameRoom } from './games.jsx'
import { FriendsPage } from './social.jsx'
import { AuthPage, MePage } from './account.jsx'
import { GameSuggestion } from './GameSuggestion.jsx'
import { AdminPage } from './admin.jsx'
import { NotificationsPage } from './features/notifications/NotificationsPage.jsx'
import { WebsiteReviews } from './features/reviews/WebsiteReviews.jsx'
import './games-enhancements.css'
import './game-feedback.css'
import './notification.css'
import './notification-actions.css'
import './features/notifications/notification-theme.css'

export const games = [
  { slug: 'neon-tic-tac-toe', title: 'Neon Tic-Tac-Toe', category: 'Quick play', players: '2 players', icon: '✳', color: 'coral', tag: 'CLASSIC', image: '/games/tic-tac-toe.svg', description: 'A familiar face-off, with a little more glow.' },
  { slug: 'connect-four', title: 'Connect Four', category: 'Quick play', players: '2 players', icon: '●', color: 'yellow', tag: 'HEAD TO HEAD', image: '/games/connect-four.svg', description: 'Drop your counters. Connect four before your friend does.' },
  { slug: 'word-sprint', title: 'Word Duel', category: 'Brain break', players: '2 players', icon: 'Aa', color: 'blue', tag: 'WORD DUEL', image: '/games/word-sprint.svg', description: 'Race a friend or the computer to solve your secret word.' },
  { slug: 'memory-match', title: 'Memory Match', category: 'Brain break', players: '2 players', icon: '▧', color: 'purple', tag: 'FOCUS', image: '/games/memory-match.svg', description: 'Flip, remember, and find your perfect pairs.' },
  { slug: 'rock-paper-scissors', title: 'Rock Paper Scissors', category: 'Quick play', players: '2 players', icon: '✌', color: 'coral', tag: 'PASS & PLAY', image: '/games/rock-paper-scissors.svg', description: 'A best-of-five showdown with a friend beside you.' },
  { slug: 'dots-and-boxes', title: 'Dots & Boxes', category: 'Quick play', players: '2 players', icon: '▦', color: 'blue', tag: 'STRATEGY', image: '/games/dots-and-boxes.svg', description: 'Draw the lines, close a box, and claim the point.' },
  { slug: 'sea-battle', title: 'Sea Battle', category: 'Quick play', players: '2 players', icon: '▤', color: 'blue', tag: 'FLEET DUEL', image: '/games/sea-battle.svg', description: 'Hide a fleet, search the grid, and take another shot on a hit.' },
  { slug: 'racing-duel', title: 'Racing Duel', category: 'Arcade', players: '2 players', icon: '↗', color: 'yellow', tag: 'ARCADE', image: '/games/racing-duel.svg', description: 'Two drivers, two lanes. Race with WASD and arrow controls.' },
  { slug: 'take-away', title: 'Take Away', category: 'Quick play', players: '2 players', icon: '✳', color: 'purple', tag: 'HEAD TO HEAD', image: '/games/take-away.svg', description: 'Take one, two, or three tokens. Avoid taking the last one.' },
  { slug: 'five-lines', title: 'Five Lines', category: 'Brain break', players: '2 players', icon: '▦', color: 'blue', tag: 'LOCAL DUEL', image: '/games/five-lines.svg', description: 'Build your own 5×5 board, then race to complete five lines.' },
  { slug: 'math-sprint', title: 'Math Sprint', category: 'Brain break', players: '2 players', icon: '±', color: 'blue', tag: 'QUICK THINKING', image: '/games/math-sprint.svg', description: 'Solve quick number puzzles and race to five points.' },
  { slug: 'penalty-shootout', title: 'Penalty Shootout', category: 'Arcade', players: '2 players', icon: '⚽', color: 'coral', tag: 'ARCADE DUEL', image: '/games/penalty-shootout.svg', description: 'Pick your corner, read the keeper, and score five goals.' }]

const DEFAULT_ACCENT = '#d7fa65'

function Brand({ light = false }) {
  return <Link className={`brand ${light ? 'brand-light' : ''}`} to="/" aria-label="Bhram Gaming home">
    <svg className="brand-mark" viewBox="0 0 40 40" role="img" aria-label="BG controller logo">
      <path d="M12 13.5h16a7 7 0 0 1 6.7 9l-1.2 4.1a3.8 3.8 0 0 1-6.3 1.6L23.8 25h-7.6l-3.4 3.2a3.8 3.8 0 0 1-6.3-1.6L5.3 22.5a7 7 0 0 1 6.7-9Z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round"/>
      <path d="M13 17v6m-3-3h6m10-1h.1m4 3h.1" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"/>
    </svg>
    <span className="brand-wordmark"><b>BHRAM</b><small>GAMING</small></span>
  </Link>
}

function App() {
  const [user, setUser] = useState(() => { try { return JSON.parse(localStorage.getItem('sq_user')) } catch { return null } })
  const [authReady, setAuthReady] = useState(() => !localStorage.getItem('sq_token'))
  const [toast, setToast] = useState('')
  const [swal, setSwal] = useState(null)
  const [confirmState, setConfirmState] = useState(null)
  const confirmResolver = useRef(null)
  const navigate = useNavigate()
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('sq_theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') }
    catch { return 'light' }
  })
  const [accent, setAccent] = useState(() => {
    try { return localStorage.getItem('bhram_accent') || DEFAULT_ACCENT }
    catch { return DEFAULT_ACCENT }
  })
  const location = useLocation()
  useEffect(() => {
    const token = localStorage.getItem('sq_token')
    if (!token) { setUser(null); setAuthReady(true); return }
    let cancelled = false
    fetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => { const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.message || 'Session expired.'); return data.user })
      .then((fresh) => { if (!cancelled) { setUser(fresh); localStorage.setItem('sq_user', JSON.stringify(fresh)); setAuthReady(true) } })
      .catch(() => { if (!cancelled) { localStorage.removeItem('sq_token'); localStorage.removeItem('sq_user'); setUser(null); setAuthReady(true) } })
    return () => { cancelled = true }
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.setProperty('--accent', accent)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#151815' : '#f5f2e9')
    try { localStorage.setItem('sq_theme', theme) } catch { /* Theme still works for this visit. */ }
    try { localStorage.setItem('bhram_accent', accent) } catch { /* Accent still works for this visit. */ }
  }, [theme, accent])
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
    navigator.serviceWorker.register('/sw.js').catch((error) => console.warn('PWA worker registration failed:', error))
  }, [])
  useEffect(() => {
    if (!user) return
    const heartbeat = () => fetch('/api/social/presence', { method: 'POST', headers: { Authorization: `Bearer ${localStorage.getItem('sq_token') || ''}` } }).catch(() => {})
    heartbeat()
    const timer = setInterval(heartbeat, 30000)
    return () => clearInterval(timer)
  }, [user])
  useEffect(() => { window.scrollTo(0, 0) }, [location.pathname])
  useEffect(() => { if (toast) { const id = setTimeout(() => setToast(''), 3200); return () => clearTimeout(id) } }, [toast])
  useEffect(() => {
    const onToast = (event) => setToast(event.detail?.message || '')
    const onSwal = (event) => setSwal(event.detail || null)
    window.addEventListener('bhram:game-toast', onToast)
    window.addEventListener('bhram:game-swal', onSwal)
    return () => { window.removeEventListener('bhram:game-toast', onToast); window.removeEventListener('bhram:game-swal', onSwal) }
  }, [])
  const onAuth = (data) => { localStorage.setItem('sq_token', data.token); localStorage.setItem('sq_user', JSON.stringify(data.user)); setUser(data.user); setAuthReady(true) }
  const updateUser = (next) => { localStorage.setItem('sq_user', JSON.stringify(next)); setUser(next) }
  const askConfirm = (options) => new Promise((resolve) => { confirmResolver.current = resolve; setConfirmState(options) })
  const settleConfirm = (answer) => { confirmResolver.current?.(answer); confirmResolver.current = null; setConfirmState(null) }
  const logout = async () => {
    if (!await askConfirm({ title: 'Sign out?', text: 'You can sign back in whenever you want.', confirmText: 'Sign out' })) return
    localStorage.removeItem('sq_token'); localStorage.removeItem('sq_user'); setUser(null); setToast('You’re signed out. See you soon!'); navigate('/login', { replace: true })
  }
  if (!authReady) return <main className="account-loading"><span className="spinner"/> Checking your account…</main>
  return <>{user && <Header user={user} logout={logout} theme={theme} accent={accent} setAccent={setAccent} onToggleTheme={() => setTheme((value) => value === 'dark' ? 'light' : 'dark')} />}<Routes>
    <Route path="/login" element={user ? <Navigate to="/games" replace/> : <AuthPage mode="login" onAuth={onAuth} notify={setToast}/>} />
    <Route path="/register" element={user ? <Navigate to="/games" replace/> : <AuthPage mode="register" onAuth={onAuth} notify={setToast}/>} />
    <Route path="/" element={user ? <Navigate to="/games" replace/> : <Navigate to="/login" replace/>} />
    <Route path="/games" element={user ? <Games/> : <Navigate to="/login" replace/>} />
    <Route path="/games/:slug" element={user ? <GameRoom games={games} user={user}/> : <Navigate to="/login" replace/>} />
    <Route path="/friends" element={user ? <FriendsPage user={user} games={games} confirmAction={askConfirm}/> : <Navigate to="/login" replace/>} />
    <Route path="/notifications" element={user ? <NotificationsPage/> : <Navigate to="/login" replace/>} />
    <Route path="/reviews" element={user ? <WebsiteReviews/> : <Navigate to="/login" replace/>} />
    <Route path="/me" element={user ? <MePage user={user} onUserUpdate={updateUser} confirmAction={askConfirm} notify={setToast}/> : <Navigate to="/login" replace/>} />
    <Route path="/admin" element={user?.is_admin ? <AdminPage/> : user ? <Navigate to="/games" replace/> : <Navigate to="/login" replace/>} />
    <Route path="/about" element={user ? <About/> : <Navigate to="/login" replace/>} />
    <Route path="*" element={user ? <NotFound/> : <Navigate to="/login" replace/>} />
  </Routes>{user && <Footer/>}{toast && <div className="toast" role="status"><span className="toast-check">✓</span>{toast}<button onClick={() => setToast('')} aria-label="Dismiss notification">×</button></div>}{swal&&<div className="swal-backdrop"><section className="swal-modal" role="alertdialog" aria-modal="true" aria-labelledby="swal-title"><span className={`swal-icon swal-${swal.icon||'success'}`}>{swal.icon==='error'?'!':'✓'}</span><h2 id="swal-title">{swal.title}</h2><p>{swal.text}</p><button className="game-action" autoFocus onClick={()=>setSwal(null)}>{swal.confirmText||'Continue'}</button></section></div>}{confirmState&&<div className="swal-backdrop"><section className="swal-modal confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title"><span className="swal-icon swal-warning">?</span><h2 id="confirm-title">{confirmState.title}</h2><p>{confirmState.text}</p><div className="confirm-actions"><button className="game-action confirm-cancel" onClick={()=>settleConfirm(false)}>Cancel</button><button className="game-action" autoFocus onClick={()=>settleConfirm(true)}>{confirmState.confirmText||'Confirm'}</button></div></section></div>}</>
}
function Header({ user, logout, theme, accent, setAccent, onToggleTheme }) {
  const [menuOpen, setMenuOpen] = useState(false)
  return <header className="topbar"><div className="nav-wrap"><Brand /><button className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation">{menuOpen ? '×' : '☰'}</button><nav className={menuOpen ? 'nav-links open' : 'nav-links'}><NavLink to="/games" onClick={() => setMenuOpen(false)}>Games</NavLink><NavLink to="/friends" onClick={() => setMenuOpen(false)}>Friends</NavLink><NavLink to="/me" onClick={() => setMenuOpen(false)}>Me</NavLink>{user?.is_admin && <NavLink to="/admin" onClick={() => setMenuOpen(false)}>Admin</NavLink>}<NavLink to="/about" onClick={() => setMenuOpen(false)}>About</NavLink><div className="nav-actions"><NotificationBell/><button className="theme-toggle" type="button" onClick={onToggleTheme} aria-pressed={theme === 'dark'} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}><span aria-hidden="true">{theme === 'dark' ? '☼' : '◐'}</span><span>{theme === 'dark' ? 'Light' : 'Dark'}</span></button><ThemeSection accent={accent} setAccent={setAccent} /><InstallAppButton />{user ? <><span className="nav-player"><span className="online-dot" /> Hey, {user.full_name || user.username || 'Player'}</span><button className="text-button" onClick={logout}>Log out</button></> : <><Link className="text-button" to="/login" onClick={() => setMenuOpen(false)}>Log in</Link><Link className="button button-dark button-small" to="/register" onClick={() => setMenuOpen(false)}>Join <span>↗</span></Link></>}</div></nav></div></header>
}

function NotificationBell(){
  const [items,setItems]=useState([]),[open,setOpen]=useState(false),[error,setError]=useState(''),[challengePrompt,setChallengePrompt]=useState(null),[challengeBusy,setChallengeBusy]=useState(false)
  const seenChallenges=useRef(new Set())
  const navigate=useNavigate()
  const load=async()=>{try{const response=await fetch('/api/social/notifications',{headers:{Authorization:'Bearer '+(localStorage.getItem('sq_token')||'')}});const data=await response.json();if(!response.ok)throw new Error(data.message||'Could not load notifications.');const next=data.notifications||[];setItems(next);setError('');setChallengePrompt(current=>current&&!next.some(item=>String(item.payload?.challengeId)===String(current.payload.challengeId))?null:current);const invite=next.find(item=>item.kind==='game_challenge'&&item.payload?.challengeId&&!seenChallenges.current.has(String(item.payload.challengeId)));if(invite){seenChallenges.current.add(String(invite.payload.challengeId));setChallengeBusy(false);setChallengePrompt(invite)}}catch(reason){setError(reason.message)}}
  useEffect(()=>{load();const timer=setInterval(load,15000);return()=>clearInterval(timer)},[])
  const request=async(path,options={})=>{const response=await fetch('/api/social/notifications'+path,{...options,headers:{Authorization:'Bearer '+(localStorage.getItem('sq_token')||''),...(options.headers||{})}});if(!response.ok)throw new Error('Could not update notifications.');return response}
  const openItem=async(item)=>{await request('/read',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ids:[item.id]})}).catch(()=>{});setItems(current=>current.filter(note=>note.id!==item.id));setOpen(false);if(item.kind==='game_arrival')navigate('/games');else if(item.kind==='game_suggestion')navigate('/admin');else if(item.kind==='game_challenge_accepted'&&item.payload?.sessionId&&item.payload?.gameSlug)navigate('/games/'+item.payload.gameSlug+'?session='+item.payload.sessionId);else navigate('/notifications')}
  const removeItem=async(event,item)=>{event.stopPropagation();try{await request('/'+encodeURIComponent(item.id),{method:'DELETE'});setItems(current=>current.filter(note=>note.id!==item.id))}catch(reason){setError(reason.message)}}
  const clearAll=async()=>{try{await request('',{method:'DELETE'});setItems([])}catch(reason){setError(reason.message)}}
  const respondPrompt=async(accept)=>{if(!challengePrompt||challengeBusy)return;setChallengeBusy(true);try{const response=await fetch('/api/social/challenges/'+challengePrompt.payload.challengeId+'/respond',{method:'POST',headers:{Authorization:'Bearer '+(localStorage.getItem('sq_token')||''),'Content-Type':'application/json'},body:JSON.stringify({accept})});const data=await response.json().catch(()=>({}));if(response.status===404){setChallengePrompt(null);await load();return}if(!response.ok)throw new Error(data.message||'Could not respond to the challenge.');setChallengePrompt(null);if(accept&&data.sessionId)navigate('/games/'+data.gameSlug+'?session='+data.sessionId);else load()}catch(reason){setError(reason.message)}finally{setChallengeBusy(false)}}
  return <div className="notification-wrap"><button className="notification-trigger" type="button" aria-label={'Notifications'+(items.length?', '+items.length+' unread':'')} aria-expanded={open} onClick={()=>{setOpen(value=>!value);if(!open)load()}}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>{items.length>0&&<i>{items.length>9?'9+':items.length}</i>}</button>{open&&<><button className="notification-dismiss-layer" aria-label="Close notifications" onClick={()=>setOpen(false)}/><section className="notification-popover" aria-label="Notifications"><header><b>Notifications</b><div><button onClick={()=>{setOpen(false);navigate('/notifications')}}>View full screen</button><button disabled={!items.length} onClick={clearAll}>Clear all</button></div></header>{error&&<p className="notification-error">{error}</p>}{items.length?items.map(item=><div className="notification-item" key={item.id}><button className="notification-open" onClick={()=>openItem(item)}><span className={'notification-kind kind-'+item.kind}>{item.kind.includes('challenge')?'!':item.kind==='message'?'@':'*'}</span><span><b>{item.title}</b><small>{item.body}</small><time>{new Date(item.created_at).toLocaleString()}</time></span><i/></button><button className="notification-delete" aria-label={'Delete '+item.title+' notification'} title="Delete notification" onClick={event=>removeItem(event,item)}>x</button></div>):!error&&<p className="notification-empty">You are all caught up.</p>}</section></>}{challengePrompt&&<div className="swal-backdrop"><section className="swal-modal confirm-modal" role="alertdialog" aria-modal="true"><span className="swal-icon">!</span><h2>Game challenge</h2><p>{challengePrompt.body}</p><div className="confirm-actions"><button className="game-action confirm-cancel" disabled={challengeBusy} onClick={()=>respondPrompt(false)}>Decline</button><button className="game-action" disabled={challengeBusy} autoFocus onClick={()=>respondPrompt(true)}>{challengeBusy?'Responding...':'Accept'}</button></div></section></div>}</div>
}
function ThemeSection({ accent, setAccent }) {
  const [open, setOpen] = useState(false)
  return <div className="theme-section">
    <button className="theme-section-trigger" type="button" aria-expanded={open} aria-controls="theme-options" onClick={() => setOpen((value) => !value)}><span className="theme-current-dot" style={{ backgroundColor: accent }} />Theme<span className="theme-chevron">{open ? '⌃' : '⌄'}</span></button>
    {open && <div className="theme-popover" id="theme-options" role="group" aria-label="Choose primary theme color"><b>Theme color</b><span>Choose any color for your game accent.</span><label className="custom-color-control"><input type="color" value={accent} onChange={(event) => setAccent(event.target.value)} aria-label="Choose a custom primary color"/><span className="custom-color-value">{accent.toUpperCase()}</span><span className="custom-color-hint">Open color picker</span></label></div>}
  </div>
}

function InstallAppButton() {
  const [installPrompt, setInstallPrompt] = useState(null)
  useEffect(() => {
    const onPrompt = (event) => { event.preventDefault(); setInstallPrompt(event) }
    window.addEventListener('beforeinstallprompt', onPrompt)
    return () => window.removeEventListener('beforeinstallprompt', onPrompt)
  }, [])
  if (!installPrompt) return null
  const install = async () => {
    await installPrompt.prompt()
    setInstallPrompt(null)
  }
  return <button className="install-button" type="button" onClick={install}>Install app <span>↓</span></button>
}

function Home({ user, notify }) {
  return <main>
    <section className="hero"><div className="hero-noise" /><div className="hero-inner"><div className="hero-copy"><div className="eyebrow"><span className="spark">✳</span> YOUR FIVE-MINUTE HAPPY PLACE</div><h1>A little play<br />goes a <span className="underlined">long way.</span></h1><p className="hero-text">Tiny games. Big main-character energy. A cozy corner of the internet to take a break, challenge a friend, and just have a little fun.</p><div className="hero-actions"><Link className="button button-lime" to="/games">Find your next game <span>↗</span></Link><span className="hero-aside"><span className="avatar-stack"><i>☺</i><i>✿</i><i>☻</i></span> good vibes, currently loading</span></div><div className="hero-note"><span className="note-line" /> NO DOWNLOADS. NO PRESSURE. JUST PLAY.</div></div><div className="hero-art" aria-label="Illustration of a colorful arcade machine"><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="art-spark spark-a">✳</div><div className="art-spark spark-b">✴</div><div className="arcade"><div className="arcade-top"><span>Bhram Gaming</span><span>✳</span></div><div className="arcade-screen"><div className="screen-label">INSERT<br />GOOD VIBES</div><div className="screen-stars">✦　·　✳</div></div><div className="arcade-controls"><span className="control-joystick"><i /></span><span className="control-button"/><span className="control-button pink"/></div><div className="arcade-slot"/><div className="arcade-feet"><i/><i/></div></div><div className="art-caption"><span>01 / THE ARCADE</span><span>OPEN ALL DAY, EVERY DAY</span></div></div><div className="hero-index">SQ—001</div></div></section>
    <section className="ticker"><div className="ticker-track">{['A BREAK FROM THE SCROLL','A LITTLE FRIENDLY COMPETITION','YOUR NEW HAPPY PLACE','A BREAK FROM THE SCROLL','A LITTLE FRIENDLY COMPETITION','YOUR NEW HAPPY PLACE'].map((x,i)=><span key={i}>{x}<b>✳</b></span>)}</div></section>
    <section className="section games-section"><div className="section-heading"><div><div className="eyebrow dark-eyebrow"><span className="spark">✳</span> THE PLAYGROUND</div><h2>Pick your kind<br />of <span className="serif-italic">fun.</span></h2></div><Link className="arrow-link" to="/games">All the games <span>↗</span></Link></div><div className="game-grid">{games.slice(0,3).map((g,i)=><GameCard game={g} key={g.title} index={i} onPlay={() => notify('This little game is coming soon. Stay tuned!')} />)}</div><div className="game-more"><span>NEW GAMES ARE ALWAYS IN THE WORKS</span><Link to="/games">See what else is cooking <span>→</span></Link></div></section>
    <section className="manifesto"><div className="manifesto-stamp">A SMALL<br/>REMINDER<br/><span>✳</span></div><div className="manifesto-content"><div className="eyebrow"><span className="spark">✳</span> A NOTE FROM US TO YOU</div><p>Life’s a lot. Your break can be <span>light.</span></p><div className="manifesto-bottom"><span>Consider this your permission slip to do something just because it’s fun.</span><Link className="button button-outline" to="/about">Get to know us <span>↗</span></Link></div></div><div className="manifesto-doodle">✿</div></section>
    <section className="join-band"><span className="join-star">✳</span><div><div className="eyebrow">YOUR SEAT’S SAVED</div><h2>{user ? `Hey ${user.username}, ready for a round?` : 'Good games are better together.'}</h2><p>{user ? 'Your next little break is one click away.' : 'Make an account to keep your name, track your wins, and bring your people along.'}</p></div><Link className="button button-lime" to={user ? '/games' : '/register'}>{user ? 'Let’s play' : 'Make yourself at home'} <span>↗</span></Link></section>
  </main>
}

function GameCard({ game, index }) { return <article className={`game-card game-${game.color}`}><Link to={`/games/${game.slug}`} aria-label={`Play ${game.title}`}><div className="card-top"><span className="game-tag">{game.tag}</span><span className="card-number">0{index + 1}</span></div><div className="game-illustration"><img className="game-art-image" src={game.image} alt=""/><span className="game-orbit"/><span className="game-deco">✳</span></div><div className="game-info"><h3>{game.title}</h3><p>{game.description}</p><div className="card-footer"><span>{game.players} <b>·</b> {game.category}</span><span className="play-arrow">↗</span></div></div></Link></article> }

function Games() {
  const [filter, setFilter] = useState('Everything')
  const filters = ['Everything', 'Quick play', 'Brain break', 'Arcade']
  const shown = games.filter((g) => filter === 'Everything' || g.category === filter)
  return <main className="subpage"><section className="page-intro"><div className="eyebrow dark-eyebrow"><span className="spark">✳</span> THE PLAYGROUND</div><h1>Small games.<br /><span className="serif-italic">Big break energy.</span></h1><p>Pick a vibe, grab a friend (or don’t), and take the next five minutes for yourself.</p></section><section className="games-list"><div className="filter-row"><span>{shown.length} LITTLE DISTRACTIONS</span><div>{filters.map((f)=><button className={filter===f?'filter-active':''} onClick={()=>setFilter(f)} key={f}>{f}</button>)}</div></div><div className="game-grid">{shown.map((g,i)=><GameCard game={g} key={g.title} index={i} />)}</div></section><GameSuggestion /></main>
}

function About() { return <main className="subpage about-page"><section className="page-intro"><div className="eyebrow dark-eyebrow"><span className="spark">✳</span> OUR LITTLE CORNER</div><h1>The internet<br />could use more <span className="serif-italic">play.</span></h1><p>Bhram Gaming is a small, happy place for the in-between moments. A tiny team making tiny games for the very big job of being a person.</p></section><section className="about-note"><span className="about-mark">✳</span><div><div className="eyebrow">OUR VERY SERIOUS MISSION</div><h2>Make taking a break<br />feel like the main event.</h2><p>No streaks to keep. No pressure to optimize your fun. Just thoughtfully made games, a little joy, and a reminder that you’re allowed to log off the hustle for a minute.</p></div></section><div className="values-row"><div><span>01</span><h3>Easy to jump into</h3><p>Short rounds and simple rules. You’ve got better things to do than read a manual.</p></div><div><span>02</span><h3>Made for humans</h3><p>A little goofy, a little nostalgic, and always made with care.</p></div><div><span>03</span><h3>Good together</h3><p>Solo break or friendly showdown. There’s room for everyone in the arcade.</p></div></div></main> }

function NotFound() { return <main className="not-found"><div className="eyebrow dark-eyebrow"><span className="spark">✳</span> WRONG TURN, PLAYER ONE</div><div className="not-found-code">404</div><h1>Looks like this page<br />went on a <span className="serif-italic">side quest.</span></h1><p>We can’t find what you’re looking for, but we can find you a game.</p><Link className="button button-dark" to="/games">Back to the games <span>↗</span></Link></main> }

function Footer() { return <footer className="footer"><div className="footer-main"><Brand light /><span className="footer-note">A little play goes a long way.</span><div className="footer-links"><Link to="/games">The games</Link><Link to="/friends">Friends</Link><Link to="/reviews">Website reviews</Link><Link to="/about">About</Link><a href="mailto:hello@bhramgaming.com">Say hello ↗</a></div></div><div className="footer-bottom"><span>© 2026 BHRAM GAMING. MADE WITH A LITTLE EXTRA JOY.</span><span>TAKE A BREAK. YOU’VE EARNED IT. <b>✳</b></span></div></footer> }

export default App
