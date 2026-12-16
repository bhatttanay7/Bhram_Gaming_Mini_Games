import { useEffect, useRef, useState } from 'react'
import { useGameSettings } from '../../GameSettings.jsx'
import { gameSwal } from '../../gameNotifications.js'
import './racing-duel.css'
import { GameModeCards } from '../../GameModeCards.jsx'

const newObstacles = () => [[], []]
const newPressed = () => [{ accelerate: false, brake: false }, { accelerate: false, brake: false }]

export function RacingDuel() {
  const { settings } = useGameSettings()
  const raceLength = { easy: 500, medium: 1000, hard: 1500, extreme: 2000 }[settings.difficulty] || 1000
  const raceDistanceLabel = { easy: '500 m', medium: '1 km', hard: '1.5 km', extreme: '2 km' }[settings.difficulty] || '1 km'
  const [mode, setMode] = useState('computer')
  const [running, setRunning] = useState(false)
  const [lanes, setLanes] = useState([1, 1])
  const [distance, setDistance] = useState([0, 0])
  const [obstacles, setObstacles] = useState(newObstacles)
  const [winner, setWinner] = useState(-1)
  const [played, setPlayed] = useState(false)
  const [crashed, setCrashed] = useState([-1, -1])
  const laneRef = useRef([1, 1])
  const distanceRef = useRef([0, 0])
  const obstacleRef = useRef(newObstacles())
  const pressedRef = useRef(newPressed())
  const frameRef = useRef(0)

  const start = (nextMode = mode) => {
    setPlayed(true)
    setMode(nextMode)
    const startingLanes = [1, 1]
    laneRef.current = startingLanes
    distanceRef.current = [0, 0]
    obstacleRef.current = newObstacles()
    pressedRef.current = newPressed()
    frameRef.current = 0
    setLanes(startingLanes)
    setDistance([0, 0])
    setObstacles(newObstacles())
    setCrashed([-1, -1])
    setWinner(-1)
    setRunning(true)
  }

  useEffect(() => {
    if (!played || running) return
    gameSwal({ title: winner < 0 ? 'Photo finish!' : `${playerLabel(winner)} wins the race!`, text: winner < 0 ? 'Both drivers crossed together.' : 'Race another round to settle the score.' })
  }, [played, running, winner])

  const steer = (player, direction) => {
    const next = [...laneRef.current]
    next[player] = Math.max(0, Math.min(2, next[player] + direction))
    laneRef.current = next
    setLanes(next)
  }

  useEffect(() => {
    if (!running) return
    const keyDown = (event) => {
      if (event.target.matches('input, textarea, select, [contenteditable="true"]')) return
      const key = event.key.toLowerCase()
      const wasd = ['a', 'd', 'w', 's'].includes(key)
      const arrows = ['arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(key)
      if (!wasd && !arrows) return
      event.preventDefault()
      const player = mode === 'computer' ? 0 : wasd ? 0 : 1
      if (key === 'a' || key === 'arrowleft') steer(player, -1)
      if (key === 'd' || key === 'arrowright') steer(player, 1)
      if (key === 'w' || key === 'arrowup') pressedRef.current[player].accelerate = true
      if (key === 's' || key === 'arrowdown') pressedRef.current[player].brake = true
    }
    const keyUp = (event) => {
      const key = event.key.toLowerCase()
      const wasd = ['w', 's'].includes(key)
      const arrows = ['arrowup', 'arrowdown'].includes(key)
      if (!wasd && !arrows) return
      const player = mode === 'computer' ? 0 : wasd ? 0 : 1
      if (key === 'w' || key === 'arrowup') pressedRef.current[player].accelerate = false
      if (key === 's' || key === 'arrowdown') pressedRef.current[player].brake = false
    }
    window.addEventListener('keydown', keyDown)
    window.addEventListener('keyup', keyUp)
    return () => { window.removeEventListener('keydown', keyDown); window.removeEventListener('keyup', keyUp) }
  }, [running, mode])

  useEffect(() => {
    if (!running) return
    const interval = settings.difficulty === 'extreme' ? 70 : settings.difficulty === 'hard' ? 85 : settings.difficulty === 'easy' ? 130 : 105
    const spawnEvery = settings.difficulty === 'extreme' ? 6 : settings.difficulty === 'hard' ? 8 : settings.difficulty === 'easy' ? 12 : 10
    const timer = setInterval(() => {
      frameRef.current += 1
      let nextObstacles = obstacleRef.current.map((track) => track.map((obstacle) => ({ ...obstacle, y: obstacle.y + (settings.difficulty === 'extreme' ? 6 : settings.difficulty === 'hard' ? 5 : 4) })).filter((obstacle) => obstacle.y < 104))
      if (frameRef.current % spawnEvery === 0) {
        nextObstacles = nextObstacles.map((track, player) => [...track, { id: frameRef.current, lane: Math.floor(Math.random() * 3), y: -10, player }])
      }

      if (mode === 'computer') {
        const threat = nextObstacles[1].some((obstacle) => obstacle.lane === laneRef.current[1] && obstacle.y > 42 && obstacle.y < 94)
        if (threat) {
          const safeLanes = [0, 1, 2].filter((lane) => !nextObstacles[1].some((obstacle) => obstacle.lane === lane && obstacle.y > 42 && obstacle.y < 94))
          if (safeLanes.length) {
            const nextLanes = [...laneRef.current]
            nextLanes[1] = safeLanes[Math.floor(Math.random() * safeLanes.length)]
            laneRef.current = nextLanes
            setLanes(nextLanes)
          }
        }
      }

      const collision = nextObstacles.map((track, player) => track.some((obstacle) => obstacle.lane === laneRef.current[player] && obstacle.y >= 80 && obstacle.y <= 96))
      obstacleRef.current = nextObstacles
      setObstacles(nextObstacles)
      if (collision[0] || collision[1]) {
        setCrashed([collision[0] ? 0 : -1, collision[1] ? 1 : -1])
        setWinner(collision[0] && collision[1] ? -1 : collision[0] ? 1 : 0)
        setRunning(false)
        return
      }

      const nextDistance = distanceRef.current.map((value, player) => {
        const controls = pressedRef.current[player]
        if (player === 1 && mode === 'computer') return Math.min(raceLength, value + (settings.difficulty === 'easy' ? 3.4 : settings.difficulty === 'extreme' ? 5.8 : settings.difficulty === 'hard' ? 5.1 : 4.2))
        const pace = controls.brake ? 1.8 : controls.accelerate ? 6.5 : 4.1
        return Math.min(raceLength, value + pace)
      })
      distanceRef.current = nextDistance
      setDistance(nextDistance)
      if (nextDistance[0] >= raceLength || nextDistance[1] >= raceLength) {
        setWinner(nextDistance[0] === nextDistance[1] ? -1 : nextDistance[0] >= raceLength ? 0 : 1)
        setRunning(false)
      }
    }, interval)
    return () => clearInterval(timer)
  }, [running, mode, settings.difficulty])

  const playerLabel = (player) => player === 0 ? 'Player 1' : mode === 'computer' ? 'Computer' : 'Player 2'
  const winnerText = winner < 0 ? 'A photo finish — it’s a tie!' : `${playerLabel(winner)} wins the race!`
  const bindHold = (player, key) => ({
    onPointerDown: (event) => { event.preventDefault(); pressedRef.current[player][key] = true },
    onPointerUp: () => { pressedRef.current[player][key] = false },
    onPointerLeave: () => { pressedRef.current[player][key] = false },
  })

  return <div className="racing-duel">
    {!running && <GameModeCards mode={mode} onChange={setMode} computerNote="Race against the computer" localNote="Two players, one device" ariaLabel="Choose race mode"/>}
    <div className="racing-hud"><span><small>RACE TO</small><b>{raceDistanceLabel}</b></span><span><small>DIFFICULTY</small><b>{settings.difficulty.toUpperCase()}</b></span><span className="racing-instructions">{mode === 'computer' ? 'WASD or arrow keys · tap the controls below' : 'Player 1: WASD · Player 2: arrow keys'}</span></div>
    <div className="racing-tracks">{[0, 1].map((player) => <section className="racing-track-panel" key={player}><header><span className="racing-car-icon">{player === 0 ? '▲' : mode === 'computer' ? '◆' : '●'}</span><div><b>{playerLabel(player)}</b><small>{Math.floor(distance[player])} m</small></div><div className="racing-track-progress"><i style={{ width: `${Math.min(distance[player] / raceLength * 100, 100)}%` }}/></div></header><div className={`racing-road ${running ? 'racing-road-live' : ''}`} aria-label={`${playerLabel(player)} racing track`}><div className="racing-lane-lines"><i/><i/></div>{obstacles[player].map((obstacle) => <span className="racing-obstacle" key={obstacle.id} style={{ '--lane': obstacle.lane, '--obstacle-y': `${obstacle.y}%` }}>▪</span>)}<div className={`racing-car ${player === 0 ? 'racing-car-one' : 'racing-car-two'} ${crashed.includes(player) ? 'racing-car-crashed' : ''}`} style={{ '--lane': lanes[player] }}><i/><b/></div>{!running && winner >= -1 && <div className="racing-start-overlay"><span>{winner < 0 ? 'Ready to race?' : winner === player ? 'Winner!' : 'Race finished'}</span></div>}</div></section>)}</div>
    {!running && <div className="racing-result"><span>{winner < 0 ? 'Pick your controls and start your engines.' : winnerText}</span><button className="game-action" onClick={() => start(mode)}>{winner < 0 ? 'Start race ↗' : 'Race again ↗'}</button></div>}
    <div className={`racing-control-decks ${mode === 'computer' ? 'racing-one-driver' : ''}`}>{[0, ...(mode === 'friends' ? [1] : [])].map((player) => <div className="racing-control-deck" key={player}><b>{mode === 'computer' ? 'YOUR CONTROLS' : `${playerLabel(player).toUpperCase()} · ${player === 0 ? 'WASD' : 'ARROWS'}`}</b><div className="racing-control-row"><button onPointerDown={(event) => { event.preventDefault(); steer(player, -1) }} aria-label={`${playerLabel(player)} left`}>←</button><button {...bindHold(player, 'accelerate')} aria-label={`${playerLabel(player)} accelerate`}>▲<small>GO</small></button><button {...bindHold(player, 'brake')} aria-label={`${playerLabel(player)} brake`}>▼<small>BRAKE</small></button><button onPointerDown={(event) => { event.preventDefault(); steer(player, 1) }} aria-label={`${playerLabel(player)} right`}>→</button></div></div>)}</div>
  </div>
}
