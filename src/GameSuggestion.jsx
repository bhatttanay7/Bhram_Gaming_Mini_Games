import { useState } from 'react'
import './features/suggestions/suggestion-form.css'

export function GameSuggestion(){
  const [title,setTitle]=useState(''),[description,setDescription]=useState(''),[state,setState]=useState({busy:false,error:'',success:''})
  const submit=async(event)=>{
    event.preventDefault();setState({busy:true,error:'',success:''})
    try{
      const response=await fetch('/api/social/suggestions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${localStorage.getItem('sq_token')||''}`},body:JSON.stringify({title,description})})
      const data=await response.json().catch(()=>({}))
      if(!response.ok)throw new Error(data.message||'Your idea could not be sent.')
      setTitle('');setDescription('');setState({busy:false,error:'',success:'Your suggestion is under review right now. Wait for admin approval. If approved, an admin will contact you for further information.'})
    }catch(error){setState({busy:false,error:error.message,success:''})}
  }
  return <section className="idea-panel"><div className="idea-panel-copy"><span className="idea-stamp">✳</span><div><span className="eyebrow dark-eyebrow">YOUR NEXT BIG IDEA</span><h3>Have a game idea?</h3><p>Tell us what players do, how a round works, and what makes it fun.</p></div></div><form className="idea-form" onSubmit={submit}><label>Game name<input value={title} onChange={(event)=>setTitle(event.target.value)} placeholder="A name for your game" minLength={3} maxLength={100} required/></label><label>How would it play?<textarea value={description} onChange={(event)=>setDescription(event.target.value)} placeholder="Describe the goal, rules, number of players, and how someone wins…" minLength={20} maxLength={3000} rows={4} required/></label><div className="idea-form-footer"><small>{description.length}/3000 · At least 20 characters</small><button className="button button-dark" disabled={state.busy}>{state.busy?'Sending…':'Send your idea ↗'}</button></div>{state.error&&<p className="idea-feedback idea-error" role="alert">{state.error}</p>}{state.success&&<p className="idea-feedback" role="status">{state.success}</p>}</form></section>
}
