import { useCallback, useEffect, useState } from 'react'
import './admin.css'
import './admin-workflow.css'

async function adminRequest(path,options={}){
  const response=await fetch(`/api/admin${path}`,{...options,headers:{'Content-Type':'application/json',Authorization:`Bearer ${localStorage.getItem('sq_token')||''}`,...options.headers}})
  const data=await response.json().catch(()=>({}))
  if(!response.ok)throw new Error(data.message||'Admin request failed.')
  return data
}

const stages=[['pending','Inbox'],['reviewing','In progress'],['approved','Approved'],['converted','Made into game'],['rejected','Declined']]

export function AdminPage(){
  const [tab,setTab]=useState('process'),[suggestions,setSuggestions]=useState([]),[reviews,setReviews]=useState([]),[error,setError]=useState(''),[busy,setBusy]=useState(''),[dragged,setDragged]=useState(null)
  const load=useCallback(async()=>{try{
    if(tab==='reviews'){const data=await adminRequest('/reviews');setReviews(data.reviews||[])}
    else {const data=await adminRequest('/suggestions?status=all');setSuggestions(data.suggestions||[])}
    setError('')
  }catch(reason){setError(reason.message)}},[tab])
  useEffect(()=>{load()},[load])
  const update=async(item,status)=>{
    let createdGameSlug=''
    if(status==='converted'){createdGameSlug=window.prompt('Enter the game slug this suggestion became:')||'';if(!createdGameSlug)return}
    setBusy(String(item.id));setError('')
    try{await adminRequest(`/suggestions/${item.id}`,{method:'PATCH',body:JSON.stringify({status,adminNotes:item.admin_notes||'',createdGameSlug})});await load()}
    catch(reason){setError(reason.message)}finally{setBusy('')}
  }
  const toggleRead=async(type,item)=>{setBusy(`${type}-${item.id}`);try{await adminRequest(`/${type}/read`,{method:'PATCH',body:JSON.stringify({id:item.id,read:!item.admin_read})});if(type==='reviews')setReviews(items=>items.map(row=>row.id===item.id?{...row,admin_read:!item.admin_read}:row));else setSuggestions(items=>items.map(row=>row.id===item.id?{...row,admin_read:!item.admin_read}:row))}catch(reason){setError(reason.message)}finally{setBusy('')}}
  const markAll=async(type)=>{setBusy(`all-${type}`);try{await adminRequest(`/${type}/read`,{method:'PATCH',body:JSON.stringify({all:true})});if(type==='reviews')setReviews(items=>items.map(row=>({...row,admin_read:true})));else setSuggestions(items=>items.map(row=>({...row,admin_read:true})))}catch(reason){setError(reason.message)}finally{setBusy('')}}
  const deleteOne=async(type,item)=>{if(!window.confirm('Delete this item permanently?'))return;setBusy(`${type}-${item.id}`);try{await adminRequest(`/${type}/${item.id}`,{method:'DELETE'});if(type==='reviews')setReviews(items=>items.filter(row=>row.id!==item.id));else setSuggestions(items=>items.filter(row=>row.id!==item.id))}catch(reason){setError(reason.message)}finally{setBusy('')}}
  const deleteAll=async(type)=>{if(!window.confirm('Delete every item in this tab permanently?'))return;setBusy(`delete-${type}`);try{await adminRequest(`/${type}`,{method:'DELETE'});if(type==='reviews')setReviews([]);else setSuggestions([])}catch(reason){setError(reason.message)}finally{setBusy('')}}
  const actions=(type,item)=><div className="admin-item-actions"><button disabled={busy===`${type}-${item.id}`} onClick={()=>toggleRead(type,item)}>{item.admin_read?'Mark as unread':'Mark as read'}</button><button className="danger" disabled={busy===`${type}-${item.id}`} onClick={()=>deleteOne(type,item)}>Delete</button></div>
  const ideaCard=(item,compact=false)=><article className={`admin-card ${item.admin_read?'admin-read':'admin-unread'}`} key={item.id} draggable={tab==='process'} onDragStart={()=>setDragged(item)} onDragEnd={()=>setDragged(null)}><div className="admin-card-top"><div><span className={`admin-status status-${item.status}`}>{item.status}</span><h2>{item.title}</h2></div><time>{new Date(item.created_at).toLocaleString()}</time></div><p className="admin-idea-details">{item.description}</p><div className="admin-contact"><b>{item.author}</b><a href={`mailto:${item.email}`}>{item.email||'No email on file'}</a>{item.mobile&&<span>{item.mobile}</span>}</div>{item.status==='converted'&&item.created_game_slug&&<p className="admin-converted">Game slug: {item.created_game_slug}</p>}{!compact&&<label className="admin-notes">Admin notes<textarea value={item.admin_notes||''} placeholder="Optional internal notes" onChange={event=>setSuggestions(current=>current.map(entry=>entry.id===item.id?{...entry,admin_notes:event.target.value}:entry))} onBlur={event=>adminRequest(`/suggestions/${item.id}`,{method:'PATCH',body:JSON.stringify({status:item.status,adminNotes:event.target.value,createdGameSlug:item.created_game_slug||''})}).catch(reason=>setError(reason.message))}/></label>}{tab!=='process'&&actions('suggestions',item)}</article>
  return <main className="admin-page"><header className="admin-heading"><span className="eyebrow dark-eyebrow">BHRAM GAMING · STAFF</span><h1>Admin panel</h1><p>Move ideas through the pipeline, then review community feedback.</p></header>
    <nav className="admin-tabs" aria-label="Admin sections">{[['process','Process'],['suggestions','Suggestions'],['reviews','Reviews']].map(([key,label])=><button key={key} className={tab===key?'active':''} onClick={()=>setTab(key)}>{label}{key==='suggestions'&&suggestions.length>0&&<small>{suggestions.length}</small>}</button>)}</nav>
    {error&&<p className="admin-error" role="alert">{error}</p>}
    {tab==='process'&&<section className="admin-kanban" aria-label="Suggestion workflow">{stages.map(([status,label])=><div className={`admin-kanban-column ${dragged?'is-drop-target':''}`} key={status} onDragOver={event=>event.preventDefault()} onDrop={event=>{event.preventDefault();if(dragged&&dragged.status!==status)update(dragged,status);setDragged(null)}}><header><h2>{label}</h2><span>{suggestions.filter(item=>item.status===status).length}</span></header><div className="admin-kanban-stack">{suggestions.filter(item=>item.status===status).map(item=>ideaCard(item,true))}</div></div>)}</section>}
    {tab==='suggestions'&&<><div className="admin-bulk-actions"><button onClick={()=>markAll('suggestions')} disabled={!suggestions.length||busy==='all-suggestions'}>Mark all as read</button><button className="danger" onClick={()=>deleteAll('suggestions')} disabled={!suggestions.length||busy==='delete-suggestions'}>Delete all</button></div><section className="admin-list">{suggestions.map(item=>ideaCard(item))}{!suggestions.length&&<p className="admin-empty">No suggestions yet.</p>}</section></>}
    {tab==='reviews'&&<><div className="admin-bulk-actions"><button onClick={()=>markAll('reviews')} disabled={!reviews.length||busy==='all-reviews'}>Mark all as read</button><button className="danger" onClick={()=>deleteAll('reviews')} disabled={!reviews.length||busy==='delete-reviews'}>Delete all</button></div><section className="admin-list">{reviews.map(review=><article className={`admin-card ${review.admin_read?'admin-read':'admin-unread'}`} key={review.id}><div className="admin-card-top"><div><span className="admin-kicker">{review.game_title||'Website review'}</span><h2>{review.author}</h2></div><span className="admin-rating">{'★'.repeat(review.rating||0)}<small> {review.rating}/5</small></span></div><p>{review.message}</p><footer><span>{review.email||'No email'}</span><time>{new Date(review.created_at).toLocaleString()}</time></footer>{actions('reviews',review)}</article>)}{!reviews.length&&<p className="admin-empty">No reviews yet.</p>}</section></>}
  </main>
}
