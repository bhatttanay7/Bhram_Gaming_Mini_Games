import { Link } from 'react-router-dom'

export function OnlineModeCard() {
  return <Link className="mode-online-link mode-online-option" to="/friends"><span>↗</span><b>VS Friend (Online)</b><small>Invite a friend from your Friends page</small></Link>
}

export function GameModeCards({ mode, onChange, computerNote = 'Choose a difficulty', localNote = 'Two players, one device', ariaLabel = 'Choose how to play' }) {
  return <div className="mode-picker game-mode-cards" role="group" aria-label={ariaLabel}>
    <button className={`mode-computer ${mode === 'computer' ? 'mode-selected' : ''}`} onClick={() => onChange('computer')}><span>✳</span><b>VS Computer</b><small>{computerNote}</small></button>
    <button className={`mode-local ${mode === 'friends' ? 'mode-selected' : ''}`} onClick={() => onChange('friends')}><span>☺</span><b>VS Friend (Local)</b><small>{localNote}</small></button>
    <OnlineModeCard />
  </div>
}
