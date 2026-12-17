import { useEffect, useState } from 'react'
import { useGameSettings } from './GameSettings.jsx'
import { gameSwal, gameToast } from './gameNotifications.js'
import { GameModeCards } from './GameModeCards.jsx'
import './extra-games.css'

const shuffled = (items) => [...items].sort(() => Math.random() - 0.5)
function makeQuestion(difficulty) {
  let a, b, answer, operator
  if (difficulty === 'easy') { a = 1 + Math.floor(Math.random() * 10); b = 1 + Math.floor(Math.random() * 10); operator = '+'; answer = a + b }
  else if (difficulty === 'medium') { a = 8 + Math.floor(Math.random() * 23); b = 1 + Math.floor(Math.random() * 15); if (Math.random() < .5) { operator = '+'; answer = a + b } else { operator = '−'; answer = a - b } }
  else if (difficulty === 'hard') { a = 2 + Math.floor(Math.random() * 11); b = 2 + Math.floor(Math.random() * 11); operator = '×'; answer = a * b }
  else if (Math.random() < .5) { a = 3 + Math.floor(Math.random() * 18); b = 2 + Math.floor(Math.random() * 11); operator = '×'; answer = a * b }
  else { b = 2 + Math.floor(Math.random() * 12); answer = 2 + Math.floor(Math.random() * 12); a = b * answer; operator = '÷' }
  const choices = new Set([answer])
  while (choices.size < 4) choices.add(answer + Math.floor(Math.random() * 13) - 6 || answer + 7)
  return { text: `${a} ${operator} ${b}`, answer, choices: shuffled([...choices]) }
}

export function MathSprint() {
  const { settings } = useGameSettings()
  const targetScore={easy:3,medium:5,hard:7,extreme:10}[settings.difficulty]||5
  const [mode, setMode] = useState('computer')
  const [question, setQuestion] = useState(() => makeQuestion(settings.difficulty))
  const [scores, setScores] = useState([0, 0])
  const [turn, setTurn] = useState(1)
  const [phase, setPhase] = useState('playing')
  const [winner, setWinner] = useState(null)
  const [handoff, setHandoff] = useState(false)
  useEffect(() => { if (winner) gameSwal({ title: `${mode === 'computer' && winner === 2 ? 'Computer' : `Player ${winner}`} wins!`, text: `First to ${targetScore} points wins the math duel.` }) }, [winner, mode,targetScore])
  useEffect(() => {
    if (mode !== 'computer' || phase !== 'computer' || winner) return
    const timer = setTimeout(() => {
      const accuracy = { easy: .5, medium: .68, hard: .83, extreme: .94 }[settings.difficulty] || .68
      const next = [...scores]
      if (Math.random() < accuracy) next[1] += 1
      setScores(next)
      gameToast(next[1] > scores[1] ? 'Computer solved it. 1 point for the computer.' : 'The computer missed that one.')
      if (next[1] >= targetScore) setWinner(2)
      else { setQuestion(makeQuestion(settings.difficulty)); setPhase('playing') }
    }, 850)
    return () => clearTimeout(timer)
  }, [mode, phase, winner, settings.difficulty,targetScore])
  const reset = (nextMode = mode) => { setMode(nextMode); setScores([0, 0]); setTurn(1); setQuestion(makeQuestion(settings.difficulty)); setWinner(null); setHandoff(false); setPhase('playing') }
  const answer = (value) => {
    if (phase !== 'playing' || winner || handoff || (mode === 'computer' && turn === 2)) return
    const correct = value === question.answer
    const next = [...scores]
    if (correct) next[turn - 1] += 1
    setScores(next)
    gameToast(`${mode === 'computer' && turn === 2 ? 'Computer' : `Player ${turn}`} ${correct ? 'got it right' : 'missed'}${correct ? ` · ${next[turn - 1]} points` : ''}.`)
    if (next[turn - 1] >= targetScore) { setWinner(turn); return }
    if (mode === 'computer') setPhase('computer')
    else { setTurn(turn === 1 ? 2 : 1); setQuestion(makeQuestion(settings.difficulty)); setHandoff(true) }
  }
  return <div className="math-sprint">
    <GameModeCards mode={mode} onChange={reset} computerNote={`Race the computer to ${targetScore} points`} localNote={`First to ${targetScore} points`}/>
    <div className="extra-game-score"><span>PLAYER 1 <b>{scores[0]}</b></span><span>{mode === 'computer' ? 'COMPUTER' : 'PLAYER 2'} <b>{scores[1]}</b></span></div>
    <p className="extra-game-turn" aria-live="polite">{winner ? 'Duel complete' : phase === 'computer' ? 'Computer is solving…' : `Player ${turn}, solve this one`}</p>
    <section className="math-question"><span className="eyebrow dark-eyebrow">QUICK MATH</span><strong>{question.text} = ?</strong><div className="math-answers">{question.choices.map((choice) => <button className="game-action" key={choice} disabled={phase !== 'playing' || Boolean(winner) || handoff || (mode === 'computer' && turn === 2)} onClick={() => answer(choice)}>{choice}</button>)}</div></section>
    <p className="extra-game-hint">Reach {targetScore} points first to win. Difficulty follows this game's settings.</p>
    <button className="game-action" onClick={() => reset()}>{winner ? 'Play again' : 'Reset match'}</button>
    {handoff && <div className="local-handoff" role="dialog" aria-modal="true"><div><span>✳</span><h2>Pass the device</h2><p>Hand the screen to Player {turn}. Tap when they are ready for their question.</p><button className="game-action" onClick={() => setHandoff(false)}>Player {turn} is ready</button></div></div>}
  </div>
}

export function PenaltyShootout() {
  const { settings } = useGameSettings()
  const targetScore={easy:3,medium:5,hard:7,extreme:10}[settings.difficulty]||5
  const [mode, setMode] = useState('computer')
  const [scores, setScores] = useState([0, 0])
  const [turn, setTurn] = useState(1)
  const [phase, setPhase] = useState('kick')
  const [shot, setShot] = useState(null)
  const [shotBy, setShotBy] = useState(1)
  const [result, setResult] = useState(null)
  const [winner, setWinner] = useState(null)
  const [handoff, setHandoff] = useState(false)
  const [message, setMessage] = useState('Pick a corner to take your shot.')
  const directions = ['Left', 'Center', 'Right']
  useEffect(() => {
    if (!winner) return
    const timer = setTimeout(() => gameSwal({ title: `${mode === 'computer' && winner === 2 ? 'Computer' : `Player ${winner}`} wins!`, text: `${targetScore} penalty goals wins the shootout.` }), 1550)
    return () => clearTimeout(timer)
  }, [winner, mode,targetScore])
  useEffect(() => {
    if (mode !== 'computer' || phase !== 'kick' || turn !== 2 || winner) return
    const timer = setTimeout(() => {
      setShot(directions[Math.floor(Math.random() * directions.length)])
      setShotBy(2)
      setPhase('save')
      setTurn(1)
      setMessage('The computer is shooting. Pick a side to save.')
      gameToast('The computer is lining up a penalty.')
    }, 800)
    return () => clearTimeout(timer)
  }, [mode, phase, turn, winner])
  useEffect(() => {
    if (phase !== 'result' || winner || !result) return
    const timer = setTimeout(() => {
      setResult(null)
      setShot(null)
      setTurn(result.shooter === 1 ? 2 : 1)
      setPhase('kick')
      setMessage(result.shooter === 1 ? 'Computer is up next. Get ready to save.' : 'Your turn to take the next shot.')
    }, 1450)
    return () => clearTimeout(timer)
  }, [phase, winner, result])
  const reset = (nextMode = mode) => { setMode(nextMode); setScores([0, 0]); setTurn(1); setPhase('kick'); setShot(null); setShotBy(1); setResult(null); setWinner(null); setHandoff(false); setMessage('Pick a corner to take your shot.') }
  const resolve = (keeperPick, shooter, direction) => {
    const goal = keeperPick !== direction
    const scoreIndex = shooter === 1 ? 0 : 1
    const next = [...scores]
    if (goal) next[scoreIndex] += 1
    setScores(next)
    const shooterName = shooter === 1 ? 'Player 1' : mode === 'computer' ? 'Computer' : 'Player 2'
    setResult({ shooter, direction, keeperPick, goal })
    setPhase('result')
    setHandoff(false)
    setMessage(goal ? `Goal! ${shooterName} scores.` : `${shooterName}'s shot was saved.`)
    gameToast(goal ? `Goal for ${shooterName}!` : `Saved! ${shooterName} missed the goal.`)
    if (next[scoreIndex] >= targetScore) setWinner(shooter)
  }
  const chooseKick = (direction) => {
    if (phase !== 'kick' || winner || handoff || (mode === 'computer' && turn === 2)) return
    setShotBy(turn)
    if (mode === 'computer') {
      const saveChance = { easy: .18, medium: .32, hard: .48, extreme: .63 }[settings.difficulty] || .32
      const keeperPick = Math.random() < saveChance ? direction : directions.filter((item) => item !== direction)[Math.floor(Math.random() * 2)]
      resolve(keeperPick, 1, direction)
    } else {
      setShot(direction)
      setTurn(turn === 1 ? 2 : 1)
      setPhase('save')
      setHandoff(true)
      setMessage(`Player ${turn} took a shot. Pass the device to Player ${turn === 1 ? 2 : 1} to make the save.`)
    }
  }
  const chooseSave = (direction) => {
    if (phase !== 'save' || !shot || winner || handoff || (mode === 'computer' && turn !== 1)) return
    const shooter = mode === 'computer' ? 2 : shotBy
    resolve(direction, shooter, shot)
  }
  const shooterTone = (result?.shooter ?? shotBy) === 1 ? 'blue' : 'red'
  const keeperTone = shooterTone === 'blue' ? 'red' : 'blue'
  const lane = (direction) => directions.indexOf(direction)
  const resultLane = result && (result.goal ? lane(result.direction) : lane(result.keeperPick))
  return <div className="penalty-shootout">
    <GameModeCards mode={mode} onChange={reset} computerNote="Take turns against the keeper" localNote="Shoot and save, passing the device"/>
    <div className="extra-game-score"><span>PLAYER 1 <b>{scores[0]}</b></span><span>{mode === 'computer' ? 'COMPUTER' : 'PLAYER 2'} <b>{scores[1]}</b></span></div>
    <p className="extra-game-turn" aria-live="polite">{winner ? 'Shootout complete' : message}</p>
    <div className={`penalty-goal ${result ? `penalty-result penalty-${result.goal ? 'goal' : 'saved'}` : phase === 'save' ? 'penalty-awaiting-save' : ''}`} style={{'--keeper-color': keeperTone === 'blue' ? 'var(--player-one)' : 'var(--player-two)','--ball-color': shooterTone === 'blue' ? 'var(--player-one)' : 'var(--player-two)','--keeper-lane': `${result ? lane(result.keeperPick) * 33.333 + 16.666 : 50}%`,'--ball-lane': `${resultLane === null || resultLane === undefined ? 50 : resultLane * 33.333 + 16.666}%`}} role="img" aria-label={result ? result.goal ? `Goal: the ball went ${result.direction.toLowerCase()}, past the keeper diving ${result.keeperPick.toLowerCase()}.` : `Saved: the keeper caught the ball going ${result.direction.toLowerCase()}.` : phase === 'save' ? 'Penalty shot waiting for the keeper to choose a direction.' : 'Penalty goal with keeper ready.'}>
      <span className="penalty-net-line"/><span className="penalty-net-line"/>
      <div className={`penalty-keeper keeper-${result ? result.keeperPick.toLowerCase() : 'center'}`}><i className="keeper-head"/><b className="keeper-shirt"/><span className="keeper-arm keeper-arm-left"/><span className="keeper-arm keeper-arm-right"/><span className="keeper-leg keeper-leg-left"/><span className="keeper-leg keeper-leg-right"/></div>
      <span className={`penalty-ball ${result ? result.goal ? 'ball-in-net' : 'ball-caught' : phase === 'save' ? 'ball-hidden-flight' : 'ball-ready'}`}>⚽</span>
      {result && <span className="penalty-result-label">{result.goal ? 'GOAL!' : 'SAVED!'}</span>}
    </div>
    <h3>{phase === 'kick' ? `${mode === 'computer' && turn === 2 ? 'Computer' : `Player ${turn}`} — choose where to shoot` : phase === 'result' ? result?.goal ? 'The shot found the net!' : 'The keeper made the save!' : `${mode === 'computer' ? 'You' : `Player ${turn}`} — choose where to save`}</h3>
    <div className="penalty-options">{directions.map((direction) => <button className="game-action" key={direction} disabled={Boolean(winner)||handoff||phase==='result'||(mode==='computer'&&turn===2&&phase==='kick')} onClick={() => phase === 'kick' ? chooseKick(direction) : chooseSave(direction)}>{phase === 'kick' ? 'Shoot' : 'Save'} {direction}</button>)}</div>
    <p className="extra-game-hint">Five goals wins. The shooter’s direction stays hidden from the keeper until the shot.</p>
    <button className="game-action" onClick={() => reset()}>{winner ? 'Play again' : 'Reset shootout'}</button>
    {handoff && <div className="local-handoff" role="dialog" aria-modal="true"><div><span>✳</span><h2>Pass the device</h2><p>Hand the screen to Player {turn}. The shooter’s choice stays hidden.</p><button className="game-action" onClick={() => setHandoff(false)}>Player {turn} is ready to save</button></div></div>}
  </div>
}
