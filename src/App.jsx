import { useEffect, useRef, useState } from 'react'
import confetti from 'canvas-confetti'
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { GameRoom } from './games.jsx'
import { FriendsPage } from './social.jsx'
import { AuthPage, MePage } from './account.jsx'
import { AdminPage } from './admin.jsx'
import { NotificationsPage } from './features/notifications/NotificationsPage.jsx'
import { WebsiteReviews } from './features/reviews/WebsiteReviews.jsx'
import { Home } from './Home.jsx'
import './home-dashboard.css'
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
const accentText = (hex) => {
  const raw=String(hex||DEFAULT_ACCENT).replace('#','')
  if(!/^[0-9a-f]{6}$/i.test(raw))return '#111111'
  const channels=[0,2,4].map(index=>parseInt(raw.slice(index,index+2),16)/255).map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4)
  const luminance=.2126*channels[0]+.7152*channels[1]+.0722*channels[2]
  return luminance>.179?'#101010':'#ffffff'
}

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
    document.documentElement.style.setProperty('--accent-ink', accentText(accent))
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
    const onGameWin = () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const burst = (origin, angle) => confetti({ particleCount: 42, spread: 72, startVelocity: 36, gravity: 0.9, ticks: 115, scalar: 0.85, angle, origin, colors: [accent, '#ff3b30', '#ffd166', '#ffffff'], zIndex: 130001, disableForReducedMotion: true })
      burst({ x: 0.08, y: 0.72 }, 62)
      burst({ x: 0.92, y: 0.72 }, 118)
      window.setTimeout(() => { burst({ x: 0.18, y: 0.82 }, 72); burst({ x: 0.82, y: 0.82 }, 108) }, 180)
    }
    window.addEventListener('bhram:game-toast', onToast)
    window.addEventListener('bhram:game-swal', onSwal)
    window.addEventListener('bhram:game-win', onGameWin)
    return () => { window.removeEventListener('bhram:game-toast', onToast); window.removeEventListener('bhram:game-swal', onSwal); window.removeEventListener('bhram:game-win', onGameWin) }
  }, [accent])
  const onAuth = (data) => { localStorage.setItem('sq_token', data.token); localStorage.setItem('sq_user', JSON.stringify(data.user)); setUser(data.user); if(data.user?.primary_color){setAccent(data.user.primary_color);localStorage.setItem('bhram_accent',data.user.primary_color)} setAuthReady(true) }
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
    <Route path="/" element={<Home user={user} games={games}/>} />
    <Route path="/games" element={user ? <Games/> : <Navigate to="/login" replace/>} />
    <Route path="/games/:slug" element={user ? <GameRoom games={games} user={user}/> : <Navigate to="/login" replace/>} />
    <Route path="/friends" element={user ? <FriendsPage user={user} games={games} confirmAction={askConfirm}/> : <Navigate to="/login" replace/>} />
    <Route path="/notifications" element={user ? <NotificationsPage/> : <Navigate to="/login" replace/>} />
    <Route path="/reviews" element={user ? <WebsiteReviews/> : <Navigate to="/login" replace/>} />
    <Route path="/me" element={user ? <MePage user={user} onUserUpdate={updateUser} confirmAction={askConfirm} notify={setToast}/> : <Navigate to="/login" replace/>} />
    <Route path="/admin" element={user?.is_admin ? <AdminPage/> : user ? <Navigate to="/games" replace/> : <Navigate to="/login" replace/>} />

    <Route path="*" element={user ? <NotFound/> : <Navigate to="/login" replace/>} />
  </Routes>{user && <Footer/>}{toast && <div className="toast" role="status"><span className="toast-check">✓</span>{toast}<button onClick={() => setToast('')} aria-label="Dismiss notification">×</button></div>}{swal&&<div className="swal-backdrop"><section className="swal-modal" role="alertdialog" aria-modal="true" aria-labelledby="swal-title"><span className={`swal-icon swal-${swal.icon||'success'}`}>{swal.icon==='error'||swal.icon==='warning'?'!':'✓'}</span><h2 id="swal-title">{swal.title}</h2><p>{swal.text}</p><button className="game-action" autoFocus onClick={()=>{setSwal(null);swal.onConfirm?.()}}>{swal.confirmText||'Continue'}</button></section></div>}{confirmState&&<div className="swal-backdrop"><section className="swal-modal confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title"><span className="swal-icon swal-warning">?</span><h2 id="confirm-title">{confirmState.title}</h2><p>{confirmState.text}</p><div className="confirm-actions"><button className="game-action confirm-cancel" onClick={()=>settleConfirm(false)}>Cancel</button><button className="game-action" autoFocus onClick={()=>settleConfirm(true)}>{confirmState.confirmText||'Confirm'}</button></div></section></div>}</>
}
function Header({ user, logout, theme, accent, setAccent, onToggleTheme }) {
  const [menuOpen, setMenuOpen] = useState(false)
  return <header className="topbar"><div className="nav-wrap"><Brand /><button className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation">{menuOpen ? '×' : '☰'}</button><nav className={menuOpen ? 'nav-links open' : 'nav-links'}><NavLink to="/" onClick={() => setMenuOpen(false)}>Home</NavLink><NavLink to="/games" onClick={() => setMenuOpen(false)}>Games</NavLink><NavLink to="/friends" onClick={() => setMenuOpen(false)}>Friends</NavLink><NavLink to="/me" onClick={() => setMenuOpen(false)}>Me</NavLink>{user?.is_admin && <NavLink to="/admin" onClick={() => setMenuOpen(false)}>Admin</NavLink>}<NavLink to="/reviews" onClick={() => setMenuOpen(false)}>Reviews</NavLink><div className="nav-actions"><NotificationBell/><button className="theme-toggle" type="button" onClick={onToggleTheme} aria-pressed={theme === 'dark'} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}><span aria-hidden="true">{theme === 'dark' ? '☾' : '◐'}</span><span>{theme === 'dark' ? 'Light' : 'Dark'}</span></button><ThemeSection accent={accent} setAccent={setAccent} /><InstallAppButton />{user ? <><span className="nav-player"><span className="online-dot" /> Hey, {user.full_name || user.username || 'Player'}</span><button className="text-button logout-button" onClick={logout}>Log out</button></> : <><Link className="text-button" to="/login" onClick={() => setMenuOpen(false)}>Log in</Link><Link className="button button-dark button-small" to="/register" onClick={() => setMenuOpen(false)}>Join <span>↗</span></Link></>}</div></nav></div></header>
}

function NotificationBell(){
  const [items,setItems]=useState([]),[open,setOpen]=useState(false),[error,setError]=useState(''),[challengePrompt,setChallengePrompt]=useState(null),[challengeBusy,setChallengeBusy]=useState(false)
  const seenChallenges=useRef(new Set())
  const navigate=useNavigate()
  const load=async()=>{try{const response=await fetch('/api/social/notifications',{headers:{Authorization:'Bearer '+(localStorage.getItem('sq_token')||'')}});const data=await response.json();if(!response.ok)throw new Error(data.message||'Could not load notifications.');const next=data.notifications||[];setItems(next);setError('');setChallengePrompt(current=>current&&!next.some(item=>String(item.payload?.challengeId)===String(current.payload.challengeId))?null:current);const invite=next.find(item=>item.kind==='game_challenge'&&item.payload?.challengeId&&!seenChallenges.current.has(String(item.payload.challengeId)));if(invite){seenChallenges.current.add(String(invite.payload.challengeId));setChallengeBusy(false);setChallengePrompt(invite)}}catch(reason){setError(reason.message)}}
  useEffect(()=>{load();const timer=setInterval(load,15000);return()=>clearInterval(timer)},[])
  const request=async(path,options={})=>{const response=await fetch('/api/social/notifications'+path,{...options,headers:{Authorization:'Bearer '+(localStorage.getItem('sq_token')||''),...(options.headers||{})}});if(!response.ok)throw new Error('Could not update notifications.');return response}
  const openItem=async(item)=>{setOpen(false);navigate(`/notifications?notification=${encodeURIComponent(item.id)}`)}
  const removeItem=async(event,item)=>{event.stopPropagation();try{await request('/'+encodeURIComponent(item.id),{method:'DELETE'});setItems(current=>current.filter(note=>note.id!==item.id))}catch(reason){setError(reason.message)}}
  const clearAll=async()=>{try{await request('',{method:'DELETE'});setItems([])}catch(reason){setError(reason.message)}}
  const respondPrompt=async(accept)=>{if(!challengePrompt||challengeBusy)return;setChallengeBusy(true);try{const response=await fetch('/api/social/challenges/'+challengePrompt.payload.challengeId+'/respond',{method:'POST',headers:{Authorization:'Bearer '+(localStorage.getItem('sq_token')||''),'Content-Type':'application/json'},body:JSON.stringify({accept})});const data=await response.json().catch(()=>({}));if(response.status===404){setChallengePrompt(null);await load();return}if(!response.ok)throw new Error(data.message||'Could not respond to the challenge.');setChallengePrompt(null);if(accept&&data.sessionId)navigate('/games/'+data.gameSlug+'?session='+data.sessionId);else load()}catch(reason){setError(reason.message)}finally{setChallengeBusy(false)}}
  return <div className="notification-wrap"><button className="notification-trigger" type="button" aria-label={'Notifications'+(items.length?', '+items.length+' unread':'')} aria-expanded={open} onClick={()=>{setOpen(value=>!value);if(!open)load()}}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg>{items.length>0&&<i>{items.length>9?'9+':items.length}</i>}</button>{open&&<><button className="notification-dismiss-layer" aria-label="Close notifications" onClick={()=>setOpen(false)}/><section className="notification-popover" aria-label="Notifications"><header><b>Notifications</b><div><button onClick={()=>{setOpen(false);navigate('/notifications')}}>View full screen</button><button disabled={!items.length} onClick={clearAll}>Clear all</button></div></header>{error&&<p className="notification-error">{error}</p>}{items.length?items.map(item=><div className="notification-item" key={item.id}><button className="notification-open" onClick={()=>openItem(item)}><span className={'notification-kind kind-'+item.kind}>{item.kind.includes('challenge')?'!':item.kind==='message'?'@':'*'}</span><span><b>{item.title}</b><small>{item.body}</small><time>{new Date(item.created_at).toLocaleString()}</time></span><i/></button><button className="notification-delete" aria-label={'Delete '+item.title+' notification'} title="Delete notification" onClick={event=>removeItem(event,item)}>x</button></div>):!error&&<p className="notification-empty">You are all caught up.</p>}</section></>}{challengePrompt&&<div className="swal-backdrop"><section className="swal-modal confirm-modal" role="alertdialog" aria-modal="true"><span className="swal-icon">!</span><h2>Game challenge</h2><p>{challengePrompt.body}</p><div className="confirm-actions"><button className="game-action confirm-cancel" disabled={challengeBusy} onClick={()=>respondPrompt(false)}>Decline</button><button className="game-action" disabled={challengeBusy} autoFocus onClick={()=>respondPrompt(true)}>{challengeBusy?'Responding...':'Accept'}</button></div></section></div>}</div>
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

function GameCard({ game, index }) { return <article className={`game-card game-${game.color}`}><Link to={`/games/${game.slug}`} aria-label={`Play ${game.title}`}><div className="card-top"><span className="game-tag">{game.tag}</span><span className="card-number">0{index + 1}</span></div><div className="game-illustration"><img className="game-art-image" src={game.image} alt=""/><span className="game-orbit"/><span className="game-deco">✳</span></div><div className="game-info"><h3>{game.title}</h3><p>{game.description}</p><div className="card-footer"><span>{game.players} <b>·</b> {game.category}</span><span className="play-arrow">↗</span></div></div></Link></article> }

function Games() {
  const [filter, setFilter] = useState('Everything')
  const [search, setSearch] = useState('')
  const [pageInput, setPageInput] = useState('')
  const [page, setPage] = useState(1)
  const filters = ['Everything', 'Quick play', 'Brain break', 'Arcade']
  const filtered = games.filter(game => (filter === 'Everything' || game.category === filter) && `${game.title} ${game.description} ${game.category}`.toLowerCase().includes(search.trim().toLowerCase()))
  const pageCount = Math.max(1, Math.ceil(filtered.length / 6))
  const currentPage = Math.min(page, pageCount)
  const shown = filtered.slice((currentPage - 1) * 6, currentPage * 6)
  const setFilterAndReset = value => { setFilter(value); setPage(1) }
  const setSearchAndReset = value => { setSearch(value); setPage(1) }
  const jumpToPage = event => { event.preventDefault(); const requested = Number(pageInput); if (Number.isInteger(requested) && requested >= 1 && requested <= pageCount) setPage(requested); setPageInput('') }
  return <main className="subpage games-page"><section className="page-intro"><div className="eyebrow dark-eyebrow"><span className="spark">✳</span> THE PLAYGROUND</div><h1>Find your<br/><span className="serif-italic">next match.</span></h1><p>Search the arcade, choose a game, and jump in.</p></section><section className="games-list"><div className="games-discovery"><label className="games-search"><span>⌕</span><input value={search} onChange={event=>setSearchAndReset(event.target.value)} placeholder="Search games, modes, or styles…" aria-label="Search games"/>{search&&<button type="button" onClick={()=>setSearchAndReset('')} aria-label="Clear search">×</button>}</label><div className="filter-row"><span>{filtered.length} GAMES FOUND</span><div>{filters.map(item=><button className={filter===item?'filter-active':''} onClick={()=>setFilterAndReset(item)} key={item}>{item}</button>)}</div></div></div><div className="game-grid">{shown.map((game,index)=><GameCard game={game} key={game.slug} index={(currentPage-1)*6+index} />)}</div>{!shown.length&&<p className="games-empty">No games match that search. Try another name or category.</p>}<nav className="games-pagination" aria-label="Games pages"><button disabled={currentPage===1} onClick={()=>setPage(currentPage-1)}>← Previous</button><span>PAGE <b>{currentPage}</b> / {pageCount}</span><form onSubmit={jumpToPage}><label htmlFor="games-page-jump">Go to</label><input id="games-page-jump" inputMode="numeric" pattern="[0-9]*" value={pageInput} onChange={event=>setPageInput(event.target.value)} placeholder="#" aria-label="Page number"/><button type="submit">↗</button></form><button disabled={currentPage===pageCount} onClick={()=>setPage(currentPage+1)}>Next →</button></nav></section></main>
}function NotFound() { return <main className="not-found"><div className="eyebrow dark-eyebrow"><span className="spark">✳</span> WRONG TURN, PLAYER ONE</div><div className="not-found-code">404</div><h1>Looks like this page<br />went on a <span className="serif-italic">side quest.</span></h1><p>We can’t find what you’re looking for, but we can find you a game.</p><Link className="button button-dark" to="/games">Back to the games <span>↗</span></Link></main> }

function Footer() { return <footer className="footer"><div className="footer-main"><Brand light /><span className="footer-note">A little play goes a long way.</span><div className="footer-links"><Link to="/games">The games</Link><Link to="/friends">Friends</Link><Link to="/reviews">Website reviews</Link></div></div><div className="footer-bottom"><span>© 2026 BHRAM GAMING. MADE WITH A LITTLE EXTRA JOY.</span><span>TAKE A BREAK. YOU’VE EARNED IT. <b>✳</b></span></div></footer> }

export default App
