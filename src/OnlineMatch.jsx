import { useCallback, useEffect, useState } from 'react'
import { gameSwal, gameToast } from './gameNotifications.js'
import './online-match.css'

const freshMatch = (slug) => ({ board: Array(slug === 'connect-four' ? 42 : 9).fill(null), turn: 1, winner: null, revision: 0 })

export function OnlineMatch({ slug, sessionId, user }) {
  const [room, setRoom] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const seat = Number(room?.seat)
  const match = room?.session_data?.match || null
  const nameFor = (number) => room?.players?.find((player) => Number(player.seat) === number)?.full_name || 'Opponent'
  const myName = user?.full_name || nameFor(seat)
  const auth = { Authorization: `Bearer ${localStorage.getItem('sq_token') || ''}` }
  const refresh = useCallback(async () => {
    const response = await fetch(`/api/social/sessions/${sessionId}`, { headers: auth })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.message || 'Could not join this game room.')
    setRoom(data.session)
  }, [sessionId])
  useEffect(() => { refresh().catch((reason) => setError(reason.message)); const timer=setInterval(()=>refresh().catch(()=>{}),900); return()=>clearInterval(timer) }, [refresh])
  useEffect(() => { if (match?.winner) gameSwal({ title: match.winner === seat ? `${myName} wins!` : `${nameFor(match.winner)} wins!`, text: 'The online match is complete.' }) }, [match?.winner, seat, myName])

  const play = async (index) => {
    if (!match || match.turn !== seat || match.winner || busy) return
    setError('')
    const board = [...match.board]
    if (slug === 'connect-four') {
      const col=index
      for(let row=5;row>=0;row--){const pos=row*7+col;if(board[pos]===null){board[pos]=seat;break}}
      if(board.every((value,i)=>value===match.board[i]))return
    } else {
      if(board[index]!==null)return
      board[index]=seat
    }
    setBusy(true)
    try {
      const response=await fetch(`/api/social/sessions/${sessionId}/state`,{method:'PUT',headers:{...auth,'Content-Type':'application/json'},body:JSON.stringify({revision:match.revision,board})})
      const data=await response.json().catch(()=>({}))
      if(!response.ok){if(data.match)setRoom((current)=>({...current,session_data:{...current.session_data,match:data.match}}));throw new Error(data.message||'Move could not be saved.')}
      setRoom((current)=>({...current,status:data.status,session_data:{...current.session_data,match:data.match}}))
      gameToast(`Player ${seat} made a move.`)
    }catch(reason){setError(reason.message);refresh().catch(()=>{})}finally{setBusy(false)}
  }
  const winner = match?.winner
  return <section className="online-match" aria-label="Online game"><div className="online-match-head"><div><span className="eyebrow dark-eyebrow">ONLINE FRIEND MATCH</span><h2>{slug==='connect-four'?'Connect Four':'Tic-Tac-Toe'}</h2></div><span className={`online-seat seat-${seat}`}>{myName} · {seat===1?'Blue':'Red'}</span></div>
    {error&&<div className="online-error" role="alert"><span>{error}</span><button type="button" onClick={()=>setError('')} aria-label="Dismiss error">Dismiss</button></div>}
    {!match?<p className="online-waiting">Connecting you to the shared board…</p>:<><p className="online-turn" aria-live="polite">{winner?`${nameFor(winner)} wins!`:room.status==='completed'?'The match is a draw.':match.turn===seat?`${myName}, your turn`: `Waiting for ${nameFor(match.turn)}…`}</p>
      {slug==='neon-tic-tac-toe'?<div className="online-ttt-board">{match.board.map((mark,index)=><button key={index} className={mark?`online-mark-${mark}`:''} disabled={Boolean(mark)||match.turn!==seat||Boolean(winner)||room.status==='completed'||busy} onClick={()=>play(index)} aria-label={`Square ${index+1}${mark?`, Player ${mark}`:''}`}>{mark===1?'×':mark===2?'○':''}</button>)}</div>:<div className="online-connect-board">{Array.from({length:6},(_,row)=><div key={row}>{Array.from({length:7},(_,col)=>{const mark=match.board[row*7+col];return <button key={col} className={mark?`online-mark-${mark}`:''} disabled={match.turn!==seat||Boolean(winner)||room.status==='completed'||busy||Boolean(mark)} onClick={()=>play(col)} aria-label={`Column ${col+1}, row ${row+1}${mark?`, Player ${mark}`:''}`}>{mark?'●':''}</button>})}</div>)}</div>}
      <div className="online-match-score"><span className="seat-1">{nameFor(1)} · Blue {seat===1?'(you)':''}</span><span className="seat-2">{nameFor(2)} · Red {seat===2?'(you)':''}</span></div><button className="game-action" onClick={()=>refresh().catch((reason)=>setError(reason.message))}>Refresh board ↻</button>
    </>}
    <small className="online-player-note">Signed in as {user?.username || user?.full_name || 'Player'} · This board syncs between both accounts.</small>
  </section>
}
