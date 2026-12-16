import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import './notifications.css'

export function NotificationsPage(){
  const [items,setItems]=useState([]),[selected,setSelected]=useState(null),[error,setError]=useState('')
  const auth={Authorization:`Bearer ${localStorage.getItem('sq_token')||''}`}
  const load=useCallback(async()=>{try{const response=await fetch('/api/social/notifications?all=true',{headers:auth});const data=await response.json();if(!response.ok)throw new Error(data.message||'Could not load notifications.');setItems(data.notifications||[]);setError('')}catch(reason){setError(reason.message)}},[])
  useEffect(()=>{load()},[load])
  const open=async(item)=>{setSelected(item);setItems(current=>current.map(entry=>entry.id===item.id?{...entry,read_at:entry.read_at||new Date().toISOString()}:entry));if(item.read_at)return
    const response=await fetch('/api/social/notifications/read',{method:'POST',headers:{...auth,'Content-Type':'application/json'},body:JSON.stringify({ids:[item.id]})});if(!response.ok)setError('Could not mark notification as read.')
  }
  const remove=async(item)=>{const response=await fetch(`/api/social/notifications/${encodeURIComponent(item.id)}`,{method:'DELETE',headers:auth});if(!response.ok){setError('Could not delete notification.');return}setItems(current=>current.filter(entry=>entry.id!==item.id));if(selected?.id===item.id)setSelected(null)}
  const clear=async()=>{const response=await fetch('/api/social/notifications',{method:'DELETE',headers:auth});if(!response.ok){setError('Could not clear notifications.');return}setItems([]);setSelected(null)}
  return <main className="notifications-page"><header className="notifications-heading"><div><span className="eyebrow dark-eyebrow">YOUR INBOX</span><h1>Notifications</h1><p>Updates from friends, new games, and your ideas.</p></div><button className="game-action" onClick={clear} disabled={!items.length}>Clear all</button></header>
    {error&&<p className="notifications-error" role="alert">{error}</p>}
    <div className="notifications-layout"><section className="notifications-list" aria-label="All notifications">{items.map(item=><button key={item.id} className={`notifications-row ${selected?.id===item.id?'is-selected':''} ${item.read_at?'is-read':''}`} onClick={()=>open(item)}><span className="notifications-icon" aria-hidden="true">{item.kind==='message'?'✉':item.kind.includes('challenge')?'⚑':item.kind==='friend_request'?'☺':item.kind==='game_arrival'?'✳':'•'}</span><span className="notifications-title">{item.title}</span>{!item.read_at&&<i className="notifications-unread" aria-label="Unread"/>}<time>{new Date(item.created_at).toLocaleString()}</time></button>)}{!items.length&&!error&&<p className="notifications-empty">You’re all caught up. Nothing here just yet.</p>}</section>
      <aside className="notifications-detail" aria-live="polite">{selected?<><div className="notifications-detail-top"><span className="eyebrow dark-eyebrow">{selected.kind.replaceAll('_',' ')}</span><button className="notification-delete" onClick={()=>remove(selected)} aria-label="Delete notification">×</button></div><h2>{selected.title}</h2><time>{new Date(selected.created_at).toLocaleString()}</time><p>{selected.body||'There are no additional details for this notification.'}</p><div className="notifications-detail-actions">{selected.kind==='game_suggestion'&&<Link className="game-action" to="/admin">View suggestion queue ↗</Link>}{selected.kind==='game_arrival'&&<Link className="game-action" to="/games">Browse games ↗</Link>}{selected.kind==='message'&&<Link className="game-action" to="/friends">Open friends ↗</Link>}</div></>:<div className="notifications-detail-empty"><span>✳</span><h2>Choose a notification</h2><p>Select an item to see its full details.</p></div>}</aside></div>
  </main>
}
