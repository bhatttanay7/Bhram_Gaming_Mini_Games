import { useCallback, useEffect, useState } from 'react'
import './game-reviews.css'

async function reviewRequest(path,options={}){
  const response=await fetch(`/api/social/reviews${path}`,{...options,headers:{'Content-Type':'application/json',Authorization:`Bearer ${localStorage.getItem('sq_token')||''}`,...options.headers}})
  const data=await response.json().catch(()=>({}))
  if(!response.ok)throw new Error(data.message||'Review request failed.')
  return data
}

export function GameReviews({slug,title}){
  const [reviews,setReviews]=useState([]),[rating,setRating]=useState(5),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState('')
  const load=useCallback(()=>reviewRequest(`?game=${encodeURIComponent(slug)}`).then(data=>setReviews(data.reviews)),[slug])
  useEffect(()=>{load().catch(reason=>setError(reason.message))},[load])
  const submit=async(event)=>{event.preventDefault();setBusy(true);setError('');setNotice('');try{await reviewRequest('',{method:'POST',body:JSON.stringify({gameSlug:slug,rating,message})});setMessage('');setRating(5);setNotice('Thanks for sharing your review.');await load()}catch(reason){setError(reason.message)}finally{setBusy(false)}}
  return <section className="game-reviews"><header className="game-reviews-heading"><div><span className="eyebrow dark-eyebrow">PLAYER FEEDBACK</span><h2>Reviews for {title}</h2></div><span>{reviews.length} {reviews.length===1?'REVIEW':'REVIEWS'}</span></header>
    <form className="game-review-form" onSubmit={submit}><label>Your rating<div className="review-stars" role="radiogroup" aria-label="Your rating">{[1,2,3,4,5].map(value=><button type="button" key={value} role="radio" aria-checked={rating===value} className={value<=rating?'star-active':''} onClick={()=>setRating(value)} aria-label={`${value} ${value===1?'star':'stars'}`}>★</button>)}</div></label><label>Your review<textarea value={message} onChange={event=>setMessage(event.target.value)} minLength={3} maxLength={2000} rows={3} placeholder={`What did you think of ${title}?`} required/></label><button className="game-action" disabled={busy}>{busy?'Sending…':'Post review'}</button>{error&&<p className="review-feedback review-error" role="alert">{error}</p>}{notice&&<p className="review-feedback" role="status">{notice}</p>}</form>
    <div className="game-review-list">{reviews.map(review=><article className="game-review" key={review.id}><header><b>{review.author}</b><span className="review-rating">{'★'.repeat(review.rating||0)}</span><time>{new Date(review.created_at).toLocaleDateString()}</time></header><p>{review.message}</p></article>)}{!reviews.length&&<p className="review-empty">No reviews yet. Share the first one.</p>}</div>
  </section>
}
