import { useEffect, useMemo, useState } from 'react'
import { useGameSettings } from '../../GameSettings.jsx'
import { gameSwal, gameToast } from '../../gameNotifications.js'
import './sea-battle.css'
import { GameModeCards } from '../../GameModeCards.jsx'

const DEFAULT_BOARD = 10
const fleetFor=(difficulty)=>{const lengths={easy:[4,3,2],medium:[5,4,3,3,2],hard:[6,5,4,3,2],extreme:[7,6,5,4,3,2]}[difficulty]||[5,4,3,3,2];return lengths.map((size,id)=>({name:['Carrier','Battleship','Cruiser','Submarine','Patrol boat','Destroyer'][id],size}))}
const otherSide = (side) => side === 'player1' ? 'player2' : 'player1'

function randomFleet(fleetSpec, boardSize = DEFAULT_BOARD) {
  const occupied = new Set()
  return fleetSpec.map((ship, id) => {
    let cells = []
    for (let attempt = 0; attempt < 500 && !cells.length; attempt += 1) {
      const horizontal = Math.random() > 0.5
      const row = Math.floor(Math.random() * boardSize)
      const col = Math.floor(Math.random() * boardSize)
      const candidate = Array.from({ length: ship.size }, (_, offset) => horizontal ? row * boardSize + col + offset : (row + offset) * boardSize + col)
      if (horizontal && col + ship.size > boardSize || !horizontal && row + ship.size > boardSize) continue
      if (candidate.every((cell) => !occupied.has(cell))) cells = candidate
    }
    cells.forEach((cell) => occupied.add(cell))
    return { ...ship, id, cells }
  })
}

function fleetSunk(fleet, hits) {
  const hitSet = new Set(hits)
  return fleet.filter((ship) => ship.cells.every((cell) => hitSet.has(cell)))
}

export function SeaBattle() {
  const { settings } = useGameSettings()
  const BOARD={easy:6,medium:8,hard:10,extreme:12}[settings.difficulty]||8
  const FLEET=fleetFor(settings.difficulty)
  const [mode, setMode] = useState('computer')
  const [phase, setPhase] = useState('setup')
  const [turn, setTurn] = useState('player1')
  const [fleets, setFleets] = useState({ player1: [], player2: [] })
  const [shots, setShots] = useState({ player1: { hits: [], misses: [] }, player2: { hits: [], misses: [] }, computer: { hits: [], misses: [] } })
  const [shipIndex, setShipIndex] = useState(0)
  const [orientation, setOrientation] = useState('horizontal')
  const [message, setMessage] = useState('Place your Carrier. Choose a direction, then tap a starting square.')
  const [winner, setWinner] = useState('')
  const [lastShot, setLastShot] = useState(null)
  const currentSide = turn === 'computer' ? 'player1' : turn
  const enemySide = otherSide(currentSide)
  const activeFleet = phase === 'setup' ? fleets[currentSide] : fleets[currentSide]
  const computerTurn = mode === 'computer' && phase === 'battle' && turn === 'computer' && !winner
  const incomingShots = mode === 'computer' ? shots.computer : shots[otherSide(currentSide)]
  const ownHitCells = incomingShots.hits
  const ownMissCells = incomingShots.misses
  const targetShots = shots[currentSide]
  const placedCells = useMemo(() => new Set(activeFleet.flatMap((ship) => ship.cells)), [activeFleet])
  useEffect(() => {
    if (!winner) return
    const name = winner === 'computer' ? 'Computer' : winner === 'player1' ? 'Player 1' : 'Player 2'
    gameSwal({ title: `${name} wins!`, text: 'The opposing fleet has been sunk.' })
  }, [winner])

  const reset = (nextMode = mode) => {
    setMode(nextMode); setPhase('setup'); setTurn('player1'); setFleets({ player1: [], player2: [] })
    setShots({ player1: { hits: [], misses: [] }, player2: { hits: [], misses: [] }, computer: { hits: [], misses: [] } })
    setShipIndex(0); setOrientation('horizontal'); setWinner(''); setLastShot(null)
    setMessage('Place your Carrier. Choose a direction, then tap a starting square.')
  }
  useEffect(()=>{reset()},[settings.difficulty])

  const startBattle = (nextFleets) => {
    setFleets(nextFleets)
    setPhase('battle'); setTurn('player1')
    setMessage('Find the enemy fleet. A hit earns another shot.')
  }

  const randomizeCurrentFleet = () => {
    const fleet = randomFleet(FLEET, BOARD)
    const nextFleets = { ...fleets, [currentSide]: fleet }
    setFleets(nextFleets)
    if (mode === 'computer') {
      startBattle({ player1: fleet, player2: randomFleet(FLEET, BOARD) })
    } else if (currentSide === 'player1') {
      setTurn('player2'); setShipIndex(0); setPhase('handoff')
      setMessage('Player 1 fleet is hidden. Pass the device to Player 2.')
    } else {
      setTurn('player1'); setShipIndex(0); setPhase('handoff')
      setMessage('Fleets are hidden. Pass the device to Player 1 to begin.')
    }
    gameToast(`${currentSide === 'player1' ? 'Player 1' : 'Player 2'} fleet randomized.`)
  }

  const placeShip = (index) => {
    if (phase !== 'setup') return
    const ship = FLEET[shipIndex]
    if (!ship) return
    const row = Math.floor(index / BOARD), col = index % BOARD
    const cells = Array.from({ length: ship.size }, (_, offset) => orientation === 'horizontal' ? row * BOARD + col + offset : (row + offset) * BOARD + col)
    if (orientation === 'horizontal' && col + ship.size > BOARD || orientation === 'vertical' && row + ship.size > BOARD || cells.some((cell) => placedCells.has(cell))) {
      setMessage('That ship does not fit there. Try another starting square.')
      return
    }
    const nextFleet = [...fleets[currentSide], { ...ship, id: shipIndex, cells }]
    const nextFleets = { ...fleets, [currentSide]: nextFleet }
    if (shipIndex < FLEET.length - 1) {
      setFleets(nextFleets); setShipIndex(shipIndex + 1)
      setMessage(`Place your ${FLEET[shipIndex + 1].name}.`)
      return
    }
    if (mode === 'computer') startBattle({ player1: nextFleet, player2: randomFleet(FLEET, BOARD) })
    else if (currentSide === 'player1') {
      setFleets(nextFleets); setTurn('player2'); setShipIndex(0)
      setPhase('handoff')
      setMessage('Player 1 fleet is hidden. Pass the device to Player 2.')
    } else {
      setFleets(nextFleets); setPhase('handoff'); setTurn('player1'); setShipIndex(0)
      setMessage('Fleets are hidden. Pass the device to Player 1 to begin.')
    }
  }

  const fire = (index, shooter = currentSide) => {
    if (phase !== 'battle' || winner || shooter !== turn || turn === 'computer') return
    if (targetShots.hits.includes(index) || targetShots.misses.includes(index)) return
    const hit = fleets[enemySide].some((ship) => ship.cells.includes(index))
    const nextShots = { ...shots, [shooter]: { ...shots[shooter], [hit ? 'hits' : 'misses']: [...shots[shooter][hit ? 'hits' : 'misses'], index] } }
    setShots(nextShots); setLastShot({ side: shooter, hit, index })
    const sinkList = fleetSunk(fleets[enemySide], nextShots[shooter].hits)
    const sunkNow = sinkList.find((ship) => ship.cells.includes(index))
    const allSunk = sinkList.length === FLEET.length
    const shooterName = shooter === 'player1' ? 'Player 1' : shooter === 'player2' ? 'Player 2' : 'Computer'
    if (allSunk) {
      setWinner(shooter)
      setPhase('finished')
      setMessage(`${shooterName} sank the whole fleet and won!`)
      return
    }
    if (hit) gameToast(sunkNow ? `Ship found: ${sunkNow.name}, ${sunkNow.size} squares.` : 'Hit! You found part of a ship.')
    else gameToast('Miss. The next player takes a turn.')
    setMessage(`${hit ? sunkNow ? `${shooterName} sank the ${sunkNow.name}!` : `${shooterName} hit a ship! Take another shot.` : `${shooterName} missed.`}`)
    if (!hit) {
      const nextSide = mode === 'computer' ? shooter === 'player1' ? 'computer' : 'player1' : otherSide(shooter)
      setTurn(nextSide)
      if (mode === 'friends' && nextSide !== shooter) setPhase('handoff')
    }
  }

  useEffect(() => {
    if (!computerTurn) return
    const timer = setTimeout(() => {
      const targetGrid = shots.computer
      let candidate = -1
      const knownHit = targetGrid.hits[targetGrid.hits.length - 1]
      if (knownHit !== undefined && settings.difficulty !== 'easy' && Math.random() < (settings.difficulty === 'hard' ? .85 : .55)) {
        const row = Math.floor(knownHit / BOARD), col = knownHit % BOARD
        const adjacent = [[row-1,col],[row+1,col],[row,col-1],[row,col+1]].filter(([r,c])=>r>=0&&r<BOARD&&c>=0&&c<BOARD).map(([r,c])=>r*BOARD+c)
        const fresh = adjacent.filter((cell)=>!targetGrid.hits.includes(cell)&&!targetGrid.misses.includes(cell))
        if (fresh.length) candidate = fresh[Math.floor(Math.random()*fresh.length)]
      }
      if (candidate < 0) {
        const unavailable = new Set([...targetGrid.hits,...targetGrid.misses])
        const fresh = Array.from({length:BOARD*BOARD},(_,cell)=>cell).filter((cell)=>!unavailable.has(cell))
        candidate = fresh[Math.floor(Math.random()*fresh.length)]
      }
      const hit = fleets.player1.some((ship)=>ship.cells.includes(candidate))
      const nextShots = { ...shots, computer: { ...targetGrid, [hit?'hits':'misses']:[...targetGrid[hit?'hits':'misses'],candidate] } }
      setShots(nextShots); setLastShot({side:'computer',hit,index:candidate})
      const sinkList=fleetSunk(fleets.player1,nextShots.computer.hits)
      const sunkNow=sinkList.find((ship)=>ship.cells.includes(candidate))
      if(sinkList.length===FLEET.length){setWinner('computer');setPhase('finished');setMessage('The computer sank your fleet. Try another round.');return}
      if(hit)gameToast(sunkNow?`The computer sank your ${sunkNow.name} (${sunkNow.size} squares).`:'The computer hit one of your ships.')
      setMessage(hit?sunkNow?`The computer sank your ${sunkNow.name}.`:'The computer hit one of your ships! It gets another shot.':'The computer missed.')
      if(!hit)setTurn('player1')
    }, settings.difficulty==='hard'?500:850)
    return () => clearTimeout(timer)
  }, [computerTurn, settings.difficulty, shots, fleets])

  const ready = () => { setPhase('battle'); setMessage('Player 1, find the enemy fleet. A hit earns another shot.') }
  const ownBoardShip = (index) => activeFleet.some((ship) => ship.cells.includes(index))
  const renderGrid = (kind) => <div className={`sea-grid sea-grid-${kind}`} style={{gridTemplateColumns:`repeat(${BOARD},minmax(0,1fr))`,gridTemplateRows:`repeat(${BOARD},minmax(0,1fr))`}} role="grid" aria-label={kind === 'own' ? 'Your fleet grid' : 'Target grid'}>{Array.from({length:BOARD*BOARD},(_,index)=>{
    const own = kind === 'own'
    const shotState = own ? ownHitCells.includes(index)?'hit':ownMissCells.includes(index)?'miss':'' : targetShots.hits.includes(index)?'hit':targetShots.misses.includes(index)?'miss':''
    const shotOwner = own ? (mode === 'computer' ? 'computer' : otherSide(currentSide)) : currentSide
    const shotOwnerClass = shotState === 'hit' ? `sea-hit-by-${shotOwner === 'player1' ? 'one' : 'two'}` : ''
    const ship = own && ownBoardShip(index)
    const placingShips = phase === 'setup' && own
    const disabled = placingShips ? false : own || phase !== 'battle' || turn === 'computer' || Boolean(winner) || Boolean(shotState)
    return <button key={index} className={`sea-cell ${ship?'sea-ship':''} ${shotState?`sea-${shotState}`:''} ${shotOwnerClass} ${lastShot?.index===index&&lastShot?.side===currentSide?'sea-last-shot':''}`} style={shotState==='hit'?{backgroundColor:shotOwner==='player1'?'var(--player-one)':'var(--player-two)',borderColor:shotOwner==='player1'?'var(--player-one)':'var(--player-two)',color:'#fff'}:undefined} onClick={()=>placingShips ? placeShip(index) : !own&&fire(index)} aria-label={`${placingShips?'Place ship at':own?'Fleet':'Target'} square ${Math.floor(index/BOARD)+1}, ${index%BOARD+1}${ship?', ship':''}${shotState?`, ${shotState}`:''}`} disabled={disabled}>{shotState==='hit'?'×':shotState==='miss'?'·':ship?'▪':''}</button>
  })}</div>

  if (phase === 'handoff') {
    const bothPlaced = fleets.player1.length === FLEET.length && fleets.player2.length === FLEET.length
    const battleHasStarted = Object.values(shots).some((turnShots) => turnShots.hits.length || turnShots.misses.length)
    const beginBattle = bothPlaced && !battleHasStarted
    return <div className="sea-battle sea-handoff"><span className="eyebrow dark-eyebrow">PASS THE DEVICE</span><h2>{mode==='friends'?`Player ${turn==='player1'?'1':'2'}, your fleet is hidden.`:'Ready to battle?'}</h2><p>{message}</p><button className="game-action" onClick={beginBattle ? ready : bothPlaced ? () => setPhase('battle') : () => setPhase('setup')}>{beginBattle ? 'Begin battle ↗' : bothPlaced ? `Player ${turn==='player1'?'1':'2'} take your turn ↗` : `Player ${turn==='player1'?'1':'2'} place fleet ↗`}</button></div>
  }

  if (phase === 'setup') return <div className={`sea-battle ${currentSide==='player1'?'side-player-one':'side-player-two'}`}><GameModeCards mode={mode} onChange={reset} computerNote="Place a fleet and play the computer" localNote="Two players, one device"/><div className="sea-setup-heading"><div><span className="eyebrow dark-eyebrow">FLEET PLACEMENT · PLAYER {turn==='player2'?'2':'1'}</span><h2>{FLEET[shipIndex]?.name} <small>{FLEET[shipIndex]?.size} squares</small></h2><p>{message}</p></div><button className="game-action sea-orient" onClick={()=>setOrientation((value)=>value==='horizontal'?'vertical':'horizontal')}>Rotate · {orientation} ↻</button><button className="game-action sea-randomize" onClick={randomizeCurrentFleet}>Randomize fleet</button></div><div className="sea-setup-grid-wrap">{renderGrid('own')}</div><div className="sea-fleet-progress">{FLEET.map((ship,index)=><span key={ship.name} className={index<shipIndex?'fleet-placed':''}>{ship.name} · {ship.size}</span>)}</div></div>

  return <div className={`sea-battle ${currentSide==='player1'?'side-player-one':'side-player-two'}`}><div className="sea-battle-top"><div><span className="eyebrow dark-eyebrow">{mode==='computer'?'YOU VS COMPUTER':`PLAYER ${turn==='player1'?'1':'2'}’S TURN`}</span><h2 aria-live="polite">{phase==='finished'?winner==='computer'?'Computer wins':`Player ${winner==='player1'?'1':'2'} wins`:message}</h2></div><button className="game-action" onClick={()=>reset(mode)}>New fleet ↻</button></div><div className="sea-board-columns"><section className="sea-board-panel"><header><b>{currentSide==='player1'?'Your':'Player 2'} fleet</b><span>SHIPS & INCOMING SHOTS</span></header>{renderGrid('own')}<div className="sea-fleet-progress">{activeFleet.map((ship)=><span key={ship.id}>{ship.name} · {ship.size}</span>)}</div></section><section className="sea-board-panel"><header><b>{mode==='computer'?'Enemy':'Opponent'} waters</b><span>{targetShots.hits.length + targetShots.misses.length} / {BOARD*BOARD} SHOTS</span></header>{renderGrid('target')}<p className="sea-hit-note">{mode==='computer'?'A hit earns another shot.':'Miss to pass the device. Hits keep your turn.'}</p></section></div><div className="sea-legend"><span><i className="legend-ship"/> Your ship</span><span><i className="legend-hit"/> Hit</span><span><i className="legend-miss"/> Miss</span></div>{winner&&<button className="game-action sea-play-again" onClick={()=>reset(mode)}>Play again ↗</button>}</div>
}
