import { useState } from 'react'
import './rating-stars.css'

export function RatingStars({value,onChange,label='Your rating'}){
  const [hovered,setHovered]=useState(0)
  const shown=hovered||value
  return <div className="rating-stars" role="radiogroup" aria-label={label} onMouseLeave={()=>setHovered(0)} onBlur={(event)=>{if(!event.currentTarget.contains(event.relatedTarget))setHovered(0)}}>
    {[1,2,3,4,5].map(star=><button key={star} type="button" role="radio" aria-checked={value===star} aria-label={`${star} ${star===1?'star':'stars'}`} title={`${star} ${star===1?'star':'stars'}`} className={star<=shown?'rating-star-on':''} onMouseEnter={()=>setHovered(star)} onFocus={()=>setHovered(star)} onClick={()=>onChange(star)}>★</button>)}
    <span className="rating-stars-value" aria-live="polite">{shown} {shown===1?'star':'stars'}</span>
  </div>
}
