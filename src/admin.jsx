import { useCallback, useEffect, useState } from 'react'
import './admin.css'

async function adminRequest(path,options={}){
  const response=await fetch(`/api/admin${path}`,{...options,headers:{'Content-Type':'application/json',Authorization:`Bearer ${localStorage.getItem('sq_token')||''}`,...options.headers}})
  const data=await response.json().catch(()=>({}))
  if(!response.ok)throw new Error(data.message||'Admin request failed.')
  return data
}

export function AdminPage(){
  const [tab,setTab]=useState('pending'),[suggestions,setSuggestions]=useState([]),[reviews,setReviews]=useState([]),[error,setError]=useState(''),[busy,setBusy]=useState('')
  const load=useCallback(async()=>{
    try{
      if(tab==='reviews'||tab==='website-reviews'){const data=await adminRequest(tab==='reviews'?'/reviews':'/website-reviews');setReviews(data.reviews)}
      else {const data=await adminRequest(`/suggestions?status=${tab==='pending'?'pending':tab}`);setSuggestions(data.suggestions)}
      setError('')
    }catch(reason){setError(reason.message)}
  },[tab])
  useEffect(()=>{load()},[load])
  const update=async(item,status)=>{
    let createdGameSlug=''
    if(status==='converted'){createdGameSlug=window.prompt('Enter the game slug this suggestion became:')||'';if(!createdGameSlug)return}
    setBusy(`${item.id}-${status}`);setError('')
    try{await adminRequest(`/suggestions/${item.id}`,{method:'PATCH',body:JSON.stringify({status,adminNotes:item.admin_notes||'',createdGameSlug})});await load()}
    catch(reason){setError(reason.message)}finally{setBusy('')}
  }
  return <main className="admin-page"><header className="admin-heading"><span className="eyebrow dark-eyebrow">BHRAM GAMING · STAFF</span><h1>Admin panel</h1><p>Review player ideas, follow their progress, and read game feedback.</p></header>
    <nav className="admin-tabs" aria-label="Admin sections">{[['pending','Pending ideas'],['approved','Approved ideas'],['converted','Made into games'],['reviews','Game reviews'],['website-reviews','Website reviews']].map(([key,label])=><button key={key} className={tab===key?'active':''} onClick={()=>setTab(key)}>{label}</button>)}</nav>
    {error&&<p className="admin-error" role="alert">{error}</p>}
    {tab==='reviews'||tab==='website-reviews'?<section className="admin-list">{reviews.map(review=><article className="admin-card" key={review.id}><div className="admin-card-top"><div><span className="admin-kicker">{tab==='reviews'?review.game_title:'Website review'}</span><h2>{review.author}</h2></div><span className="admin-rating">{'★'.repeat(review.rating||0)}<small> {review.rating}/5</small></span></div><p>{review.message}</p><footer><span>{review.email||'No email'}</span><time>{new Date(review.created_at).toLocaleString()}</time></footer></article>)}{!reviews.length&&<p className="admin-empty">No {tab==='reviews'?'game':'website'} reviews yet.</p>}</section>:<section className="admin-list">{suggestions.map(item=><article className="admin-card" key={item.id}><div className="admin-card-top"><div><span className={`admin-status status-${item.status}`}>{item.status}</span><h2>{item.title}</h2></div><time>{new Date(item.created_at).toLocaleString()}</time></div><p className="admin-idea-details">{item.description}</p><div className="admin-contact"><b>{item.author}</b><a href={`mailto:${item.email}`}>{item.email||'No email on file'}</a>{item.mobile&&<span>{item.mobile}</span>}</div>{item.status==='converted'&&item.created_game_slug&&<p className="admin-converted">Game slug: {item.created_game_slug}</p>}<label className="admin-notes">Admin notes<textarea value={item.admin_notes||''} placeholder="Optional internal notes" onChange={(event)=>setSuggestions(current=>current.map(entry=>entry.id===item.id?{...entry,admin_notes:event.target.value}:entry))}/></label><div className="admin-actions">{item.status!=='approved'&&<button disabled={busy===`${item.id}-approved`} onClick={()=>update(item,'approved')}>Approve idea</button>}{item.status!=='reviewing'&&<button className="quiet" disabled={busy===`${item.id}-reviewing`} onClick={()=>update(item,'reviewing')}>Mark reviewing</button>}{item.status!=='converted'&&<button className="quiet" disabled={busy===`${item.id}-converted`} onClick={()=>update(item,'converted')}>Mark made into game</button>}{item.status!=='rejected'&&<button className="danger" disabled={busy===`${item.id}-rejected`} onClick={()=>update(item,'rejected')}>Decline</button>}</div></article>)}{!suggestions.length&&<p className="admin-empty">No ideas in this section.</p>}</section>}
  </main>
}
