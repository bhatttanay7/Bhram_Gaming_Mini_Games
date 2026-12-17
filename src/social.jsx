import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useSearchParams } from 'react-router-dom'
import './social.css'

async function socialRequest(path, options = {}) {
  const token = localStorage.getItem('sq_token')
  const response = await fetch(`/api/social${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(options.headers || {}) },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.message || 'That request could not be completed.')
  return data
}

export function FriendsPage({ user, games, confirmAction }) {
  const [friends, setFriends] = useState([])
  const [incoming, setIncoming] = useState([])
  const [outgoing, setOutgoing] = useState([])
  const [challenges, setChallenges] = useState([])
  const [search, setSearch] = useState('')
  const [results, setResults] = useState([])
  const [showProfile, setShowProfile] = useState(false)
  const [selectedFriend, setSelectedFriend] = useState(null)
  const [challengeFriend, setChallengeFriend] = useState(null)
  const [selectedChallengeGame, setSelectedChallengeGame] = useState(null)
  const [challengeDifficulty, setChallengeDifficulty] = useState('medium')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const refresh = useCallback(async () => {
    const [friendData, challengeData, profileData] = await Promise.all([
      socialRequest('/friends'), socialRequest('/challenges'), socialRequest('/profile'),
    ])
    setFriends(friendData.friends)
    setIncoming(friendData.incoming)
    setOutgoing(friendData.outgoing)
    setChallenges(challengeData.challenges)
    setShowProfile(profileData.profile?.show_profile === 'public')
  }, [])

  useEffect(() => {
    if (!user) return
    refresh().catch((reason) => setError(reason.message))
    const timer = setInterval(() => refresh().catch(() => {}), 10000)
    return () => clearInterval(timer)
  }, [user, refresh])

  useEffect(() => { const friendId=searchParams.get('withUser'); if(!friendId)return; const friend=friends.find(item=>String(item.id)===friendId); if(friend)setSelectedFriend(friend) }, [friends,searchParams])

  useEffect(() => {
    if (!user) { setResults([]); return }
    if (search.trim().length === 1) { setResults([]); return }
    let cancelled = false
    const timer = setTimeout(() => socialRequest(`/users/search?q=${encodeURIComponent(search.trim())}`)
      .then((data) => { if (!cancelled) setResults(data.users) })
      .catch((reason) => { if (!cancelled) setError(reason.message) }), 250)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [search, user])

  const run = async (action, success) => {
    setError(''); setNotice('')
    try { await action(); await refresh(); if (success) setNotice(success) }
    catch (reason) { setError(reason.message) }
  }

  const toggleProfile = () => run(async () => {
    const data = await socialRequest('/profile/visibility', { method: 'PUT', body: JSON.stringify({ showProfile: !showProfile }) })
    setShowProfile(data.showProfile)
  }, showProfile ? 'Your profile is hidden from search.' : 'Your profile is visible to other players.')

  const playerName = (player) => player.full_name || player.player_name || player.display_name || player.username || 'Player'
  const sendRequest = (player) => run(() => socialRequest(`/friends/${player.id}/request`, { method: 'POST' }), `Friend request sent to ${playerName(player)}.`)
  const acceptRequest = (player) => run(() => socialRequest(`/friends/requests/${player.id}/accept`, { method: 'POST' }), `You and ${playerName(player)} are friends now.`)
  const removeFriend = async (player) => {
    if (confirmAction && !await confirmAction({ title: 'Remove this friend?', text: `${playerName(player)} will be removed from your friends.`, confirmText: 'Remove friend' })) return
    run(() => socialRequest(`/friends/${player.id}`, { method: 'DELETE' }), `${playerName(player)} was removed.`)
  }
  const sendChallenge = () => run(async () => {
    await socialRequest('/challenges', { method: 'POST', body: JSON.stringify({ friendId: challengeFriend.id, gameSlug: selectedChallengeGame.slug, difficulty: challengeDifficulty }) })
    setChallengeFriend(null); setSelectedChallengeGame(null)
  }, 'Challenge sent. We’ll let you know when they respond.')

  const respondChallenge = (challenge, accept) => run(async () => {
    const data = await socialRequest(`/challenges/${challenge.id}/respond`, { method: 'POST', body: JSON.stringify({ accept }) })
    if (accept && data.sessionId) navigate(`/games/${data.gameSlug}?session=${data.sessionId}`)
  }, accept ? 'Challenge accepted. Opening the game room.' : 'Challenge declined.')
  const removeChallenge = (challenge) => run(() => socialRequest(`/challenges/${challenge.id}`, { method: 'DELETE' }), 'Challenge removed.')
  const clearChallenges = () => run(() => socialRequest('/challenges', { method: 'DELETE' }), 'Recent challenges cleared.')

  if (!user) return <main className="subpage social-page"><section className="page-intro"><div className="eyebrow dark-eyebrow">THE SOCIAL ARCADE</div><h1>Find your<br/><span className="serif-italic">people.</span></h1><p>Sign in to search players, accept friend requests, and challenge friends.</p><Link className="button button-dark" to="/login">Log in to continue ↗</Link></section></main>

  return <main className="subpage social-page">
    <section className="page-intro"><div className="eyebrow dark-eyebrow">THE SOCIAL ARCADE</div><h1>Good games are<br/><span className="serif-italic">better together.</span></h1><p>Find players, keep in touch, and invite friends into a game.</p></section>
    <div className="social-privacy panel-card"><div><span className="eyebrow dark-eyebrow">PROFILE DISCOVERY</span><h2>{showProfile ? 'Players can find you' : 'Your profile is private'}</h2><p>{showProfile ? 'Your username and active status appear in player search.' : 'Only friends can see your profile. Turn this on to appear in search.'}</p></div><button className={`privacy-switch ${showProfile ? 'switch-on' : ''}`} role="switch" aria-checked={showProfile} onClick={toggleProfile}><i/>{showProfile ? 'Visible' : 'Hidden'}</button></div>
    {(notice || error) && <p className={`social-notice ${error ? 'notice-error' : ''}`} role={error ? 'alert' : 'status'}>{error || notice}</p>}
    <section className="social-section panel-card"><div className="social-section-heading"><div><span className="eyebrow dark-eyebrow">PLAYER DIRECTORY</span><h2>Find a friend</h2></div><span className="social-count">{results.length} FOUND</span></div><div className="player-search"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search public profiles by username…" aria-label="Search public profiles"/></div><div className="social-player-list">{results.map((player) => <PlayerRow key={player.id} player={player} action={<button className="social-button" onClick={() => sendRequest(player)}>Add friend +</button>}/>)}{search.trim().length >= 2 && !results.length && <p className="social-empty">No visible players match that search.</p>}{search.trim().length === 1 && <p className="social-empty">Type one more character to search by username.</p>}{search.trim().length === 0 && !results.length && <p className="social-empty">Public profiles appear here. Search by username to find someone specific.</p>}</div></section>
    <div className="social-columns">
      <section className="social-section panel-card"><div className="social-section-heading"><div><span className="eyebrow dark-eyebrow">YOUR PEOPLE</span><h2>Friends <small>{friends.length}</small></h2></div></div><div className="social-player-list">{friends.map((friend) => <PlayerRow key={friend.id} player={friend} action={<div className="social-row-actions"><button className="social-button" onClick={() => setSelectedFriend(friend)}>Message</button><button className="social-button social-button-quiet" onClick={() => setChallengeFriend(friend)}>Challenge</button><button className="social-icon-button" aria-label={`Remove ${friend.username}`} title="Remove friend" onClick={() => removeFriend(friend)}>×</button></div>}/>)}{!friends.length && <p className="social-empty">Accepted friends will show up here.</p>}</div></section>
      <section className="social-section panel-card"><div className="social-section-heading"><div><span className="eyebrow dark-eyebrow">REQUESTS</span><h2>Friend requests <small>{incoming.length}</small></h2></div></div><div className="social-player-list">{incoming.map((player) => <PlayerRow key={player.id} player={player} action={<div className="social-row-actions"><button className="social-button" onClick={() => acceptRequest(player)}>Accept</button><button className="social-button social-button-quiet" onClick={() => removeFriend(player)}>Decline</button></div>}/>)}{outgoing.map((player) => <PlayerRow key={`out-${player.id}`} player={player} action={<span className="pending-label">Request sent</span>}/>)}{!incoming.length && !outgoing.length && <p className="social-empty">No pending requests.</p>}</div></section>
    </div>
    <section className="social-section panel-card"><div className="social-section-heading"><div><span className="eyebrow dark-eyebrow">GAME INVITES</span><h2>Challenges <small>{challenges.filter((item) => item.status === 'pending' && Number(item.challenged_id) === Number(user.id)).length}</small></h2></div><button className="social-button social-button-quiet" disabled={!challenges.length} onClick={clearChallenges}>Clear recent</button></div><div className="challenge-list">{challenges.slice(0,12).map((challenge) => {const incomingChallenge=Number(challenge.challenged_id)===Number(user.id);const otherName=incomingChallenge?challenge.challenger:challenge.challenged;const finished=challenge.session_status==='completed'||challenge.session_status==='cancelled';return <div className="challenge-row" key={challenge.id}><span className="challenge-game-icon">✳</span><div><b>{otherName}</b><small>{incomingChallenge?'invited you to':'you invited them to'} {games.find((game)=>game.slug===challenge.game_slug)?.title||challenge.game_slug} · {(challenge.difficulty||'medium')} difficulty</small></div>{challenge.status==='pending'&&incomingChallenge?<div className="social-row-actions"><button className="social-button" onClick={()=>respondChallenge(challenge,true)}>Accept</button><button className="social-button social-button-quiet" onClick={()=>respondChallenge(challenge,false)}>Decline</button></div>:challenge.status==='accepted'&&!finished?<button className="social-button" onClick={()=>navigate(`/games/${challenge.game_slug}?session=${challenge.session_id}`)}>Open game ↗</button>:<span className="pending-label">{finished?'Completed':challenge.status==='pending'?'Challenge sent':challenge.status}</span>}<button className="social-icon-button" aria-label={`Delete challenge with ${otherName}`} title="Delete challenge" onClick={()=>removeChallenge(challenge)}>×</button></div>})}{!challenges.length&&<p className="social-empty">Challenges with friends will appear here.</p>}</div></section>
    {selectedFriend && <div className="social-modal-backdrop" role="presentation" onMouseDown={(event)=>{if(event.target===event.currentTarget)setSelectedFriend(null)}}><section className="social-chat-modal" role="dialog" aria-modal="true" aria-label={`Chat with ${selectedFriend.username}`}><header><div><span className="eyebrow dark-eyebrow">DIRECT MESSAGE</span><h2>{selectedFriend.username}</h2></div><button className="social-icon-button" onClick={()=>setSelectedFriend(null)} aria-label="Close chat">×</button></header><ChatBox withUser={selectedFriend.id} label={`Message ${selectedFriend.username}`} /></section></div>}
    {challengeFriend && <div className="social-modal-backdrop" role="presentation" onMouseDown={(event)=>{if(event.target===event.currentTarget){setChallengeFriend(null);setSelectedChallengeGame(null)}}}><section className="challenge-modal" role="dialog" aria-modal="true" aria-label={`Challenge ${playerName(challengeFriend)}`}><button className="social-icon-button modal-close" onClick={()=>{setChallengeFriend(null);setSelectedChallengeGame(null)}} aria-label="Close challenge picker">×</button><span className="eyebrow dark-eyebrow">SEND A CHALLENGE</span><h2>{selectedChallengeGame?`Choose difficulty for ${selectedChallengeGame.title}`:`Pick a game for ${playerName(challengeFriend)}`}</h2>{!selectedChallengeGame?<><p>All 12 games support online friend matches.</p><div className="challenge-game-grid">{games.map((game)=><button key={game.slug} onClick={()=>setSelectedChallengeGame(game)}><img src={game.image} alt=""/><b>{game.title}</b><span>Choose difficulty ↗</span></button>)}</div></>:<><p>{playerName(challengeFriend)} will play at this difficulty.</p><label className="challenge-difficulty">Difficulty<select value={challengeDifficulty} onChange={event=>setChallengeDifficulty(event.target.value)}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option><option value="extreme">Extreme Hard</option></select></label><div className="social-row-actions"><button className="social-button social-button-quiet" onClick={()=>setSelectedChallengeGame(null)}>Back</button><button className="social-button" onClick={sendChallenge}>Send challenge</button></div></>}</section></div>}
  </main>
}

function PlayerRow({ player, action }) {
  const online = player.online === true || player.online === 't'
  const name=player.full_name || player.player_name || player.display_name || player.username || 'Player'
  return <div className="social-player-row"><div className="social-avatar">{player.avatar_url ? <img src={player.avatar_url} alt=""/> : name.slice(0,1).toUpperCase()}</div><div className="social-player-copy"><b>{name}</b><small><i className={online?'presence-online':'presence-offline'}/>{online?'Online now':'Offline'}</small></div>{action}</div>
}

export function ChatBox({ room, withUser, sessionId, label = 'Game chat' }) {
  const [messages, setMessages] = useState([])
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const query = withUser ? `withUser=${withUser}` : sessionId ? `sessionId=${sessionId}` : `room=${encodeURIComponent(room || '')}`
  const load = useCallback(async () => {
    const data = await socialRequest(`/chat?${query}`)
    setMessages(data.messages)
  }, [query])
  useEffect(() => {
    load().catch((reason) => setError(reason.message))
    const timer = setInterval(() => load().catch(() => {}), 3000)
    return () => clearInterval(timer)
  }, [load])
  const send = async (event) => {
    event.preventDefault()
    const body = message.trim()
    if (!body) return
    setError('')
    try {
      const payload = withUser ? { withUser, body } : sessionId ? { sessionId, body } : { room, body }
      await socialRequest('/chat', { method: 'POST', body: JSON.stringify(payload) })
      setMessage('')
      await load()
    } catch (reason) { setError(reason.message) }
  }
  return <div className="chat-box"><div className="chat-message-list" aria-live="polite">{messages.map((item)=><div className={`chat-message ${item.sender_id===(JSON.parse(localStorage.getItem('sq_user')||'{}').id)?'chat-message-own':''}`} key={item.id}><b>{item.sender}</b><span>{item.body}</span><time>{new Date(item.created_at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</time></div>)}{!messages.length&&<p className="social-empty">Be the first to say hello.</p>}</div>{error&&<span className="chat-error" role="alert">{error}</span>}<form className="chat-compose" onSubmit={send}><input value={message} onChange={(event)=>setMessage(event.target.value)} maxLength={1000} placeholder={`Write to ${label.toLowerCase()}…`} aria-label={`Write to ${label}`} /><button className="social-button" disabled={!message.trim()}>Send ↗</button></form></div>
}




