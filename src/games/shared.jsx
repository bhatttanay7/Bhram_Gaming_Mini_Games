import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { WordDuel } from './word-sprint/WordDuel.jsx'
import { SeaBattle } from './sea-battle/SeaBattle.jsx'
import { RacingDuel } from './racing-duel/RacingDuel.jsx'
import { ChatBox } from '../social.jsx'
import { GameHelpButton, GameSettingsPanel, GameSettingsProvider, useGameSettings } from '../GameSettings.jsx'
import '../games.css'
import '../games-updates.css'
import '../games-computer.css'
import '../games-interactions.css'
import '../mode-picker.css'
import '../game-polish.css'
import '../player-colors.css'
import '../player-color-polish.css'
import '../memory-card-sizing.css'
import { gameSwal, gameToast } from '../gameNotifications.js'
import { GameModeCards } from '../GameModeCards.jsx'
import { MathSprint, PenaltyShootout } from '../extraGames.jsx'
import { OnlineMatch } from '../OnlineMatch.jsx'
import { GameReviews } from '../GameReviews.jsx'

const ticLines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]]
const shuffled = (items) => [...items].sort(() => Math.random() - 0.5)
const getWinner = (board, lines) => lines.map((line) => board[line[0]] && board[line[0]] === board[line[1]] && board[line[0]] === board[line[2]] ? board[line[0]] : null).find(Boolean) || null
const difficultyNames = { easy: 'Easy', medium: 'Medium', hard: 'Hard', extreme: 'Extreme Hard' }

function ModePicker({ value, onChange, labels = ['Play with computer', 'Play with friends'], notes = ['Choose a difficulty', 'Two players, one device'] }) {
  return <GameModeCards mode={value} onChange={onChange} computerNote={notes[0]} localNote={notes[1]} />
}

function DifficultyPicker({ value, onChange }) {
  return null
}
function minimaxTic(board, mark, depth) {
  const winner = getWinner(board, ticLines)
  if (winner === 'O') return 10 - depth
  if (winner === 'X') return depth - 10
  const open = board.map((value,index)=>value? -1:index).filter((index)=>index>=0)
  if (!open.length) return 0
  const scores = open.map((index)=>{const next=[...board];next[index]=mark;return minimaxTic(next,mark==='O'?'X':'O',depth+1)})
  return mark==='O'?Math.max(...scores):Math.min(...scores)
}

function chooseTicMove(board, difficulty) {
  const open=board.map((value,index)=>value?-1:index).filter((index)=>index>=0)
  if(difficulty==='easy')return open[Math.floor(Math.random()*open.length)]
  const immediate=(mark)=>open.find((index)=>{const next=[...board];next[index]=mark;return getWinner(next,ticLines)===mark})
  const win=immediate('O');if(win!==undefined)return win
  const block=immediate('X');if(block!==undefined)return block
  if(difficulty==='medium'){
    if(open.includes(4))return 4
    const corners=[0,2,6,8].filter((index)=>open.includes(index))
    return corners.length?corners[Math.floor(Math.random()*corners.length)]:open[Math.floor(Math.random()*open.length)]
  }
  let best=-Infinity,bestMoves=[]
  for(const index of open){const next=[...board];next[index]='O';const score=minimaxTic(next,'X',0);if(score>best){best=score;bestMoves=[index]}else if(score===best)bestMoves.push(index)}
  return bestMoves[Math.floor(Math.random()*bestMoves.length)]
}

export function GameRoom({ games, user }) {
  const { slug } = useParams()
  const [searchParams] = useSearchParams()
  const game = games.find((item) => item.slug === slug)
  if (!game) return <main className="game-room"><p>That game wandered off.</p><Link className="button button-dark" to="/games">Back to the games ?</Link></main>
  return <GameSettingsProvider key={`${slug}-${user?.id || 'guest'}`} slug={slug} user={user}>
    <main className="game-room"><div className="game-room-top"><Link to="/games" className="game-back">? All games</Link><span className="eyebrow dark-eyebrow">BHRAM GAMING <span className="spark">?</span></span></div>
      <section className={`game-stage game-stage-${game.color}`}>
        <div className="game-stage-heading"><div><div className="game-tag">{game.tag} / {game.category}</div><h1>{game.title}</h1><p>{game.description}</p></div><GameHelpButton slug={slug}/></div>
        <GameSettingsPanel />
        
        {searchParams.get('session')
          ? <OnlineMatch slug={slug} sessionId={searchParams.get('session')} user={user}/>
          : <>{slug === 'neon-tic-tac-toe' && <TicTacToe/>}{slug === 'word-sprint' && <WordDuel user={user} />}{slug === 'memory-match' && <MemoryMatch/>}{slug === 'connect-four' && <ConnectFour/>}{slug === 'rock-paper-scissors' && <RockPaperScissors/>}{slug === 'dots-and-boxes' && <DotsAndBoxes/>}{slug === 'sea-battle' && <SeaBattle/>}{slug === 'racing-duel' && <RacingDuel/>}{slug === 'take-away' && <TakeAway/>}{slug === 'five-lines' && <FiveLines/>}{slug === 'math-sprint' && <MathSprint/>}{slug === 'penalty-shootout' && <PenaltyShootout/>}</>}
        {user ? <ChatBox room={slug} sessionId={searchParams.get('session')} label={`${game.title} chat`} /> : <p className="game-chat-login"><Link to="/login">Sign in</Link> to chat with players in this game.</p>}
        {user && <GameReviews slug={slug} title={game.title}/>}
      </section><p className="game-room-note">A LITTLE BREAK, MADE FOR YOU <span>?</span></p>
    </main>
  </GameSettingsProvider>
}
export function TakeAway(){
  const [mode,setMode]=useState('computer');const {settings,setDifficulty}=useGameSettings();const {difficulty}=settings;const targetTokens={easy:21,medium:31,hard:41,extreme:51}[difficulty]||31;const [remaining,setRemaining]=useState(targetTokens);const [turn,setTurn]=useState(1);const [winner,setWinner]=useState(null);const [handoff,setHandoff]=useState(false)
  useEffect(()=>{setRemaining(targetTokens);setTurn(1);setWinner(null);setHandoff(false)},[difficulty])
  useEffect(()=>{if(winner)gameSwal({title:`${mode==='computer'&&winner===2?'Computer':`Player ${winner}`} wins!`,text:'They avoided taking the last token.'})},[winner])
  const take=(amount)=>{if(winner||handoff||(mode==='computer'&&turn===2))return;const left=remaining-amount;setRemaining(left);gameToast(`${mode==='computer'&&turn===2?'Computer':`Player ${turn}`} took ${amount} token${amount===1?'':'s'}. ${left} left.`);if(left<=0)setWinner(turn===1?2:1);else{setTurn(turn===1?2:1);if(mode==='friends')setHandoff(true)}}
  useEffect(()=>{if(mode!=='computer'||turn!==2||winner)return;const timer=setTimeout(()=>{const amount=remaining%4===1?1:Math.min(3,(remaining-1)%4||3);const left=remaining-amount;setRemaining(left);gameToast(`Computer took ${amount} token${amount===1?'':'s'}. ${left} left.`);if(left<=0)setWinner(1);else setTurn(1)},500);return()=>clearTimeout(timer)},[mode,turn,remaining,winner])
  const reset=(nextMode=mode)=>{setMode(nextMode);setRemaining(targetTokens);setTurn(1);setWinner(null);setHandoff(false)}
  return <div className="take-away"><ModePicker value={mode} onChange={reset} notes={['Take turns against the computer','Two players, one device']}/><p className={turn===1?'player-one-text':'player-two-text'}>{winner?`${mode==='computer'&&winner===2?'Computer':`Player ${winner}`} wins! Don't take the last token.`:mode==='computer'&&turn===2?'Computer is choosing…':`Player ${turn}'s turn — take 1, 2, or 3 tokens.`}</p><div className="take-away-pile">{Array.from({length:remaining},(_,i)=><i key={i}>✳</i>)}</div><div className="take-away-actions">{[1,2,3].map((n)=><button className="game-action" key={n} disabled={winner||handoff||(mode==='computer'&&turn===2)||n>remaining} onClick={()=>take(n)}>Take {n}</button>)}</div><button className="game-action" onClick={()=>reset()}>{winner?'New game':'Reset game'}</button>{handoff&&<LocalHandoff player={turn} onReady={()=>setHandoff(false)}/>}</div>
}
function LocalHandoff({player,onReady}){return <div className="local-handoff" role="dialog" aria-modal="true" aria-label="Pass the device"><div><span>✳</span><h2>Pass the device</h2><p>Hand the screen to Player {player}. Tap when they are ready.</p><button className="game-action" onClick={onReady}>Player {player} is ready</button></div></div>}
const lineSets=(size)=>[...Array.from({length:size},(_,r)=>Array.from({length:size},(_,c)=>r*size+c)),...Array.from({length:size},(_,c)=>Array.from({length:size},(_,r)=>r*size+c)),Array.from({length:size},(_,i)=>i*(size+1)),Array.from({length:size},(_,i)=>(i+1)*(size-1))]
export function FiveLines(){
  const {settings,setDifficulty}=useGameSettings();const {difficulty}=settings;const size={easy:5,medium:6,hard:7,extreme:8}[difficulty]||6;const targetLines=5;const tileCount=size*size
  const makeBoard=()=>Array.from({length:tileCount},(_,i)=>i+1)
  const [mode,setMode]=useState('computer'),[phase,setPhase]=useState('setup-one'),[boards,setBoards]=useState([makeBoard(),makeBoard()]),[dragIndex,setDragIndex]=useState(null),[called,setCalled]=useState([]),[calledBy,setCalledBy]=useState({}),[turn,setTurn]=useState(1),[handoff,setHandoff]=useState(false),[winner,setWinner]=useState(null),[scores,setScores]=useState([0,0])
  const setupPlayer=phase==='setup-one'?1:2
  const visiblePlayer=mode==='computer'?1:turn
  const completedLines=(board,marks)=>lineSets(size).map((line,index)=>({index,done:line.every((cell)=>marks.includes(board[cell]))})).filter((line)=>line.done).map((line)=>line.index)
  const randomizeBoard=()=>setBoards(current=>current.map((board,index)=>index===setupPlayer-1?shuffled(board):board))
  useEffect(()=>{if(winner!==null)gameSwal({title:winner===0?'A draw!':`${mode==='computer'&&winner===2?'Computer':`Player ${winner}`} wins!`,text:`The match ended after ${targetLines} completed lines.`})},[winner,mode,targetLines])
  const swapTiles=(from,to)=>{if(from===null||from===to)return;setBoards(current=>current.map((board,index)=>{if(index!==setupPlayer-1)return board;const next=[...board];[next[from],next[to]]=[next[to],next[from]];return next}))}
  const finishSetup=()=>{if(phase==='setup-one'&&mode==='friends'){setPhase('setup-two');setHandoff(true)}else if(phase==='setup-one'){setBoards(current=>[current[0],shuffled(makeBoard())]);setPhase('play');setTurn(1)}else{setPhase('play');setTurn(1);setHandoff(true)}}
  const selectItem=(item,fromComputer=false)=>{if(phase!=='play'||handoff||winner||called.includes(item)||(mode==='computer'&&turn===2&&!fromComputer))return;const next=[...called,item];setCalled(next);setCalledBy(current=>({...current,[item]:turn}));const nextScores=boards.map(board=>completedLines(board,next).length);setScores(nextScores);const points=nextScores.map((score,index)=>score-scores[index]);gameToast(points.some(Boolean)?points.map((count,index)=>count?`${mode==='computer'&&index===1?'Computer':`Player ${index+1}`} completed ${count} line${count===1?'':'s'}`:null).filter(Boolean).join(' · '):`${mode==='computer'&&turn===2?'Computer':`Player ${turn}`} marked ${item}.`);const reached=nextScores.findIndex(score=>score>=targetLines);if(reached>=0)setWinner(reached+1);else{setTurn(turn===1?2:1);if(mode==='friends')setHandoff(true)}}
  useEffect(()=>{if(mode!=='computer'||phase!=='play'||turn!==2||winner)return;const timer=setTimeout(()=>{const choices=Array.from({length:tileCount},(_,i)=>i+1).filter(item=>!called.includes(item));const scored=choices.map(item=>({item,score:completedLines(boards[1],[...called,item]).length}));const max=Math.max(...scored.map(entry=>entry.score));const best=scored.filter(entry=>entry.score===max);selectItem(best[Math.floor(Math.random()*best.length)].item,true)},550);return()=>clearTimeout(timer)},[mode,phase,turn,winner,called,boards,size])
  const reset=(nextMode=mode)=>{setMode(nextMode);setPhase('setup-one');setBoards([makeBoard(),makeBoard()]);setDragIndex(null);setCalled([]);setCalledBy({});setTurn(1);setHandoff(false);setWinner(null);setScores([0,0])}
  useEffect(()=>{reset()},[difficulty])
  return <div className="five-lines"><ModePicker value={mode} onChange={reset} notes={['Set your board, then challenge the computer','Two players, one device']}/><div className="five-lines-score"><span>PLAYER 1 <b>{scores[0]}</b></span><span>{mode==='computer'?'COMPUTER':'PLAYER 2'} <b>{scores[1]}</b></span><small>FIRST TO 5 LINES WINS</small></div>{phase.startsWith('setup')?<><h2>Player {setupPlayer}: arrange your board</h2><p>Drag and drop the 25 numbered tiles to set your personal 5×5 board.</p><div className={`five-lines-board setup-board ${setupPlayer===1?'board-player-one':'board-player-two'}`}>{boards[setupPlayer-1].map((item,index)=><button key={item} draggable onDragStart={()=>setDragIndex(index)} onDragOver={e=>e.preventDefault()} onDrop={()=>{swapTiles(dragIndex,index);setDragIndex(null)}}>{item}</button>)}</div><button className="game-action" onClick={randomizeBoard}>Randomize board</button><button className="game-action" onClick={finishSetup}>{setupPlayer===1?(mode==='friends'?'Lock board & pass device':'Start the match'):'Start the match'}</button></>:<><h2 aria-live="polite">{winner?`${mode==='computer'&&winner===2?'Computer':`Player ${winner}`} wins!`:handoff?`Player ${turn}, get ready`:mode==='computer'&&turn===2?'Computer is choosing…':`Player ${turn}: choose an unmarked item`}</h2><div className="five-lines-boards"><div><small>{mode==='computer'?'PLAYER 1':`PLAYER ${visiblePlayer}`}</small><div className={`five-lines-board ${visiblePlayer===1?'board-player-one':'board-player-two'}`}>{boards[visiblePlayer-1].map(item=>{const marker=calledBy[item];return <button type="button" key={item} className={marker?`item-called called-by-${marker===1?'one':'two'}`:''} onClick={()=>selectItem(item)} disabled={called.includes(item)||Boolean(winner)||handoff||(mode==='computer'&&turn===2)} aria-label={`Mark ${item}${marker?`, called by Player ${marker}`:''}`}>{item}</button>})}</div></div></div></>}<button className="game-action five-lines-reset" onClick={()=>reset()}>{winner?'New game':'Reset game'}</button>{handoff&&<LocalHandoff player={phase==='setup-two'?2:turn} onReady={()=>setHandoff(false)}/>}</div>
}
export function TicTacToe() {
  const [mode, setMode] = useState('computer')
  const [handoff,setHandoff]=useState(false)
  const { settings: gameSettings, setDifficulty } = useGameSettings()
  const { difficulty } = gameSettings
  const targetScore={easy:3,medium:5,hard:7,extreme:10}[difficulty]||5
  const [board, setBoard] = useState(Array(9).fill(''))
  const winner = getWinner(board, ticLines)
  const draw = !winner && board.every(Boolean)
  const [scores,setScores]=useState([0,0]),[matchWinner,setMatchWinner]=useState(null)
  const count = board.filter(Boolean).length
  const computerTurn = mode === 'computer' && count % 2 === 1 && !winner && !draw && !matchWinner
  useEffect(()=>{if(matchWinner)gameSwal({title:`${mode==='computer'&&matchWinner==='O'?'Computer':`Player ${matchWinner}`} wins the match!`,text:`First to ${targetScore} points.`})},[matchWinner,targetScore])
  const commitBoard=(nextBoard)=>{const roundWinner=getWinner(nextBoard,ticLines);if(roundWinner){const nextScores=[...scores],scoreIndex=roundWinner==='X'?0:1;nextScores[scoreIndex]++;setScores(nextScores);if(nextScores[scoreIndex]>=targetScore){setMatchWinner(roundWinner);setBoard(nextBoard);return true}else{gameToast(`${roundWinner==='X'?(mode==='computer'?'You':'Player 1'):(mode==='computer'?'Computer':'Player 2')} won a round · ${nextScores[scoreIndex]}/${targetScore}.`);setBoard(Array(9).fill(''))}}else if(nextBoard.every(Boolean)){gameToast('Round tied. The match score stays the same.');setBoard(Array(9).fill(''))}else setBoard(nextBoard);return false}

  useEffect(() => {
    if (!computerTurn) return
    const timer = setTimeout(() => {
      const move = chooseTicMove(board,difficulty)
      if (move !== undefined&&!matchWinner) commitBoard(board.map((value,index)=>index===move?'O':value))
    }, 420)
    return () => clearTimeout(timer)
  }, [computerTurn, board, difficulty,matchWinner,scores,targetScore])

  const reset = () => {setBoard(Array(9).fill(''));setScores([0,0]);setMatchWinner(null)}
  const selectMode = (nextMode) => { setMode(nextMode); reset() }
  const play = (index) => {
    if (board[index] || winner || draw || computerTurn || matchWinner) return
    const mark = mode === 'computer' ? 'X' : count % 2 === 0 ? 'X' : 'O'
    const matchFinished=commitBoard(board.map((value, cell) => cell === index ? mark : value))
    if(mode==='friends'&&!matchFinished){setHandoff(true);gameToast(`Player ${count%2===0?1:2} placed a mark.`)}
  }
  const title = `${matchWinner ? `${matchWinner==='X'?(mode==='computer'?'You':'Player 1'):(mode==='computer'?'Computer':'Player 2')} wins the match!` : winner ? `${winner==='X'?(mode==='computer'?'You':'Player 1'):(mode==='computer'?'Computer':'Player 2')} wins this round.` : draw ? 'A perfect draw.' : computerTurn ? 'The computer is thinking…' : mode === 'computer' ? 'Your turn — you are X.' : `Player ${count % 2 === 0 ? 'X' : 'O'}’s turn.`} · ${scores[0]}–${scores[1]} (first to ${targetScore})`
  return <>
    <ModePicker value={mode} onChange={selectMode} notes={['You are X', 'Two players, one device']}/>{<DifficultyPicker value={difficulty} onChange={(value)=>{setDifficulty(value);reset()}}/>}
    <div className="ttt-layout"><div className="ttt-board" role="grid" aria-label="Tic-Tac-Toe board">{board.map((cell,i)=><button className={`ttt-cell ${cell ? `mark-${cell.toLowerCase()}` : ''}`} role="gridcell" aria-label={`Square ${i+1}${cell ? `, ${cell}` : ''}`} onClick={()=>play(i)} disabled={Boolean(cell)||Boolean(winner)||draw||computerTurn} key={i}>{cell && <span className="mark-pop">{cell === 'X' ? '×' : '○'}</span>}</button>)}</div><aside className="game-side-panel"><span className="score-caption">{mode === 'computer' ? 'YOU VS COMPUTER' : 'LOCAL MATCH'}</span><h2 aria-live="polite">{title}</h2><p>{winner || draw ? 'Ready to take another shot?' : mode === 'computer' ? 'Find three in a row before the computer does.' : 'Take turns on this device and make three in a row.'}</p><div className="player-pills"><span className={count % 2 === 0 && !winner && !draw ? 'player-active' : ''}>× <small>{mode === 'computer' ? 'YOU · X' : 'PLAYER X'}</small></span><span className={count % 2 === 1 && !winner && !draw ? 'player-active' : ''}>○ <small>{mode === 'computer' ? 'CPU · O' : 'PLAYER O'}</small></span></div><button className="game-action" onClick={reset}>{winner || draw ? 'Play another round' : 'Reset board'} ↻</button></aside></div>
    {handoff&&<LocalHandoff player={count%2===0?2:1} onReady={()=>setHandoff(false)}/>}
  </>
}

const memoryIcons = [
  { key:'flower', icon:'✿', label:'Flower' }, { key:'sun', icon:'☀', label:'Sun' },
  { key:'cloud', icon:'☁', label:'Cloud' }, { key:'heart', icon:'♥', label:'Heart' },
  { key:'music', icon:'♫', label:'Music note' }, { key:'moon', icon:'☾', label:'Moon' },
  { key:'star', icon:'✦', label:'Star' }, { key:'berry', icon:'🍓', label:'Strawberry' },
  { key:'leaf', icon:'❧', label:'Leaf' }, { key:'bell', icon:'♬', label:'Bell' }, { key:'firefly', icon:'✧', label:'Firefly' }, { key:'gem', icon:'◆', label:'Gem' },
  { key:'rainbow', icon:'🌈', label:'Rainbow' }, { key:'coffee', icon:'☕', label:'Coffee' }, { key:'tulip', icon:'❀', label:'Tulip' }, { key:'planet', icon:'🪐', label:'Planet' },
  { key:'butterfly', icon:'ღ', label:'Butterfly' }, { key:'cherry', icon:'🍒', label:'Cherries' }, { key:'crown', icon:'♛', label:'Crown' }, { key:'lightning', icon:'ϟ', label:'Lightning' },
  { key:'shell', icon:'◉', label:'Shell' }, { key:'kite', icon:'◇', label:'Kite' }, { key:'comet', icon:'☄', label:'Comet' }, { key:'crystal', icon:'⬡', label:'Crystal' },
]
memoryIcons.push(...[['clover','🍀','Clover'],['sunflower','🌻','Sunflower'],['rose','🌹','Rose'],['watermelon','🍉','Watermelon'],['lemon','🍋','Lemon'],['grapes','🍇','Grapes'],['mushroom','🍄','Mushroom'],['ladybug','🐞','Ladybug'],['fish','🐠','Fish'],['whale','🐳','Whale'],['unicorn','🦄','Unicorn'],['teddy','🧸','Teddy bear'],['balloon','🎈','Balloon'],['palette','🎨','Palette'],['gift','🎁','Gift'],['ribbon','🎀','Ribbon'],['cupcake','🧁','Cupcake'],['donut','🍩','Donut'],['cookie','🍪','Cookie'],['kiwi','🥝','Kiwi'],['avocado','🥑','Avocado'],['orange-heart','🧡','Orange heart'],['purple-heart','💜','Purple heart'],['green-heart','💚','Green heart'],['blue-heart','💙','Blue heart'],['yellow-heart','💛','Yellow heart']].map(([key,icon,label])=>({key,icon,label})))
function chooseMemoryPair(cards,memory,difficulty){
  const available=cards.map((card,index)=>card.matched?-1:index).filter((index)=>index>=0)
  const knownPair=Object.values(memory).map((indices)=>indices.filter((index)=>available.includes(index))).find((indices)=>indices.length>=2)
  if(knownPair&&(difficulty==='hard'||difficulty==='extreme'||difficulty==='medium'&&Math.random()<.68))return knownPair.slice(0,2)
  return shuffled(available).slice(0,2)
}
export function MemoryMatch() {
  const [mode,setMode]=useState('computer')
  const [handoff,setHandoff]=useState(false)
  const { settings: gameSettings, setDifficulty } = useGameSettings()
  const { difficulty } = gameSettings
  const [gridColumns,gridRows]=({easy:[4,4],medium:[6,6],hard:[8,8],extreme:[10,10]}[difficulty]||[6,6])
  const pairCount=Math.floor(gridColumns*gridRows/2)
  const makeCards=()=>shuffled([...memoryIcons.slice(0,pairCount),...memoryIcons.slice(0,pairCount)].map((value,id)=>({id,value,matched:false})))
  const [cards,setCards]=useState(makeCards)
  const [open,setOpen]=useState([])
  const [moves,setMoves]=useState(0)
  const [locked,setLocked]=useState(false)
  const [turn,setTurn]=useState('player')
  const [memory,setMemory]=useState({})
  const [playerPairs,setPlayerPairs]=useState(0)
  const [otherPairs,setOtherPairs]=useState(0)
  const matches=cards.filter((card)=>card.matched).length/2
  const complete=matches===pairCount
  useEffect(()=>{if(complete){const result=mode==='computer'?playerPairs>otherPairs?'You beat the computer!':otherPairs>playerPairs?'The computer wins!':'A tie game!':mode==='friends'?playerPairs>otherPairs?'Player 1 wins!':otherPairs>playerPairs?'Player 2 wins!':'A tie game!':'All pairs matched!';gameSwal({title:result,text:`You found ${pairCount} pairs in ${moves} moves.`})}},[complete])
  useEffect(()=>{
    if(open.length!==2)return
    setLocked(true)
    const[a,b]=open
    if(mode==='computer'&&difficulty!=='easy')setMemory((known)=>{const next={...known};for(const index of open){const key=cards[index].value.key;next[key]=[...new Set([...(next[key]||[]),index])]}return next})
    if(cards[a].value.key===cards[b].value.key){
      const timer=setTimeout(()=>{setCards((all)=>all.map((card,index)=>index===a||index===b?{...card,matched:true,matchedBy:turn}:card));if(turn==='player')setPlayerPairs((value)=>value+1);else setOtherPairs((value)=>value+1);gameToast('Pair found!');setOpen([]);setLocked(false)},420)
      return()=>clearTimeout(timer)
    }
    const timer=setTimeout(()=>{setOpen([]);setLocked(false);if(mode!=='solo'){setTurn(turn==='player'?(mode==='friends'?'friend':'computer'):'player');if(mode==='friends')setHandoff(true)}},850)
    return()=>clearTimeout(timer)
  },[open,cards,mode,difficulty,turn])
  useEffect(()=>{
    if(mode!=='computer'||turn!=='computer'||open.length||locked||complete)return
    const timer=setTimeout(()=>{const pair=chooseMemoryPair(cards,memory,difficulty);setOpen(pair);setMoves((value)=>value+1)},650)
    return()=>clearTimeout(timer)
  },[mode,turn,open,locked,complete,cards,memory,difficulty])
  const flip=(index)=>{if(mode==='computer'&&turn!=='player')return;if(locked||cards[index].matched||open.includes(index))return;const next=[...open,index];setOpen(next);if(next.length===2)setMoves((value)=>value+1)}
  const reset=()=>{setCards(makeCards());setOpen([]);setMoves(0);setLocked(false);setTurn('player');setMemory({});setPlayerPairs(0);setOtherPairs(0)}
  useEffect(()=>{reset()},[difficulty])
  const changeMode=(value)=>{setMode(value);reset()}
  const secondName=mode==='computer'?'COMPUTER':'PLAYER 2'
  return <><GameModeCards mode={mode} onChange={changeMode} computerNote="Take turns, best memory wins" localNote="Two players, one device" ariaLabel="Choose memory game mode"/>{<DifficultyPicker value={difficulty} onChange={(value)=>{setDifficulty(value);reset()}}/>}<div className="memory-layout"><div className="memory-meta"><span><small>MOVES</small><b>{moves}</b></span>{mode!=='solo'?<><span><small>{mode==='computer'?'YOU':'PLAYER 1'}</small><b>{playerPairs}</b></span><span><small>{secondName}</small><b>{otherPairs}</b></span></>:<span><small>PAIRS</small><b>{matches} / {pairCount}</b></span>}<button className="game-action" onClick={reset}>Shuffle cards ↻</button></div>{mode!=='solo'&&<p className="memory-turn" aria-live="polite">{complete?'Round complete!':turn==='computer'?'Computer is remembering…':turn==='friend'?'Player 2 — find a pair.':mode==='friends'?'Player 1 — find a pair.':'Your turn — find a pair.'}</p>}<div className={`memory-grid ${locked||turn==='computer'?'memory-grid-busy':''}`} style={{gridTemplateColumns:`repeat(${gridColumns},minmax(0,1fr))`,gridTemplateRows:`repeat(${gridRows},minmax(0,1fr))`}}>{cards.map((card,index)=>{const shown=card.matched||open.includes(index);return <button key={card.id} data-owner={card.matchedBy==='player'?'one':card.matchedBy?'two':''} className={`memory-card ${shown?'memory-card-open':''} ${card.matched?'memory-card-matched':''} ${shown?`memory-card-${card.value.key}`:''}`} onClick={()=>flip(index)} aria-label={shown?`${card.value.label}${card.matched?', matched':''}`:'Flip card'} disabled={mode==='computer'&&turn!=='player'}>{shown?<span className={`memory-face memory-face-${card.value.key}`}><i>{card.value.icon}</i></span>:<span className="memory-card-back">✳</span>}</button>})}{gridColumns*gridRows%2===1&&<span className="memory-grid-spacer" aria-hidden="true"/>}</div><p className="game-feedback memory-feedback" aria-live="polite">{complete?(mode==='computer'?playerPairs>otherPairs?'You beat the computer!':otherPairs>playerPairs?'The computer won this round.':'A tie — nicely matched!':mode==='friends'?playerPairs>otherPairs?'Player 1 wins!':otherPairs>playerPairs?'Player 2 wins!':'A tie — nicely matched!':'All matched — lovely memory!'):`Find the matching pairs. ${pairCount-matches} ${matches===pairCount-1?'pair':'pairs'} left.`}</p></div>{handoff&&<LocalHandoff player={turn==='friend'?2:1} onReady={()=>setHandoff(false)}/> }</>
}

const connectDirections = [[0,1],[1,0],[1,1],[-1,1]]
function connectWinner(board,rows=6,cols=7,connect=4) {
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){const mark=board[row*cols+col];if(!mark)continue;for(const[dr,dc]of connectDirections){const endRow=row+dr*(connect-1),endCol=col+dc*(connect-1);if(endRow<0||endRow>=rows||endCol<0||endCol>=cols)continue;if(Array.from({length:connect-1},(_,i)=>i+1).every((step)=>board[(row+dr*step)*cols+col+dc*step]===mark))return mark}}
  return null
}
function dropConnect(board,col,mark,rows=6,cols=7){let row=rows-1;while(row>=0&&board[row*cols+col])row--;if(row<0)return null;const next=[...board];next[row*cols+col]=mark;return next}
function chooseConnectMove(board,difficulty,rows=6,cols=7,connect=4){
  const valid=Array.from({length:cols},(_,col)=>col).filter((col)=>!board[col])
  const winColumn=(mark)=>valid.find((col)=>connectWinner(dropConnect(board,col,mark,rows,cols),rows,cols,connect))
  if(difficulty==='easy')return valid[Math.floor(Math.random()*valid.length)]
  const win=winColumn('Y');if(win!==undefined)return win
  const block=winColumn('R');if(block!==undefined)return block
  if(difficulty==='medium'){const center=valid.sort((a,b)=>Math.abs(a-(cols-1)/2)-Math.abs(b-(cols-1)/2));return center[0]}
  const scorePosition=(position)=>{
    let score=0
    for(let row=0;row<rows;row++)for(let col=0;col<cols;col++)for(const[dr,dc]of connectDirections){const endRow=row+dr*(connect-1),endCol=col+dc*(connect-1);if(endRow<0||endRow>=rows||endCol<0||endCol>=cols)continue;const cells=Array.from({length:connect},(_,step)=>position[(row+dr*step)*cols+col+dc*step]);const cpu=cells.filter((cell)=>cell==='Y').length;const human=cells.filter((cell)=>cell==='R').length;if(cpu&&human)continue;const empty=connect-cpu-human;if(cpu)score+=cpu===connect-1&&empty===1?120:cpu===connect-2&&empty===2?12:cpu?2:0;if(human)score-=human===connect-1&&empty===1?140:human===connect-2&&empty===2?13:human?2:0}
    return score
  }
  let best=-Infinity,choices=[]
  for(const col of valid){const next=dropConnect(board,col,'Y',rows,cols);const humanThreat=valid.filter((candidate)=>{const after=dropConnect(next,candidate,'R',rows,cols);return after&&connectWinner(after,rows,cols,connect)==='R'}).length;const value=scorePosition(next)-Math.abs(col-(cols-1)/2)*0.3-humanThreat*1000;if(value>best){best=value;choices=[col]}else if(value===best)choices.push(col)}
  return choices[Math.floor(Math.random()*choices.length)]
}
export function ConnectFour() {
  const [mode,setMode]=useState('computer')
  const [handoff,setHandoff]=useState(false)
  const { settings: gameSettings, setDifficulty } = useGameSettings()
  const { difficulty } = gameSettings
  const [rows,cols,connect]=({easy:[8,8,4],medium:[10,10,4],hard:[12,12,4],extreme:[14,14,4]}[difficulty]||[10,10,4])
  const [board,setBoard]=useState(Array(rows*cols).fill(''))
  const [turn,setTurn]=useState('R')
  const winner=connectWinner(board,rows,cols,connect)
  const draw=!winner&&board.every(Boolean)
  useEffect(()=>{if(winner)gameSwal({title:`${mode==='computer'&&winner==='Y'?'Computer':`Player ${winner==='R'?'1':'2'}`} wins!`,text:`${connect} counters connected.`});else if(draw)gameSwal({title:'It is a draw!',text:'The board is full.'})},[winner,draw,connect])
  const computerTurn=mode==='computer'&&turn==='Y'&&!winner&&!draw
  const reset=()=>{setBoard(Array(rows*cols).fill(''));setTurn('R')}
  useEffect(()=>{setBoard(Array(rows*cols).fill(''));setTurn('R');setHandoff(false)},[rows,cols])
  const changeMode=(value)=>{setMode(value);reset()}
  useEffect(()=>{if(!computerTurn)return;const timer=setTimeout(()=>{const col=chooseConnectMove(board,difficulty,rows,cols,connect);const next=dropConnect(board,col,'Y',rows,cols);if(next){setBoard(next);setTurn('R')}},520);return()=>clearTimeout(timer)},[computerTurn,board,difficulty,rows,cols,connect])
  const drop=(col)=>{if(winner||draw||computerTurn)return;const next=dropConnect(board,col,turn,rows,cols);if(next){setBoard(next);setTurn(turn==='R'?'Y':'R');if(mode==='friends'){setHandoff(true);gameToast(`Player ${turn==='R'?1:2} dropped a counter.`)}}}
  const winnerName=winner?(mode==='computer'&&winner==='Y'?'Computer':`Player ${winner==='R'?'Red':'Yellow'}`):''
  return <><ModePicker value={mode} onChange={changeMode} notes={['You are red', 'Two players, one device']}/>{<DifficultyPicker value={difficulty} onChange={(value)=>{setDifficulty(value);const [newRows,newCols]=({easy:[8,8],medium:[10,10],hard:[12,12],extreme:[14,14]}[value]);setBoard(Array(newRows*newCols).fill(''));setTurn('R')}}/>}<div className="connect-layout"><div className="connect-status"><span className={`connect-turn ${turn==='R'?'turn-red':'turn-yellow'}`}/><strong aria-live="polite">{winner?`${winnerName} wins!`:draw?'A full board — draw!':computerTurn?'Computer is thinking…':mode==='computer'?'Your turn — you are red.':`Player ${turn==='R'?'Red':'Yellow'}’s turn`}</strong><span>Connect {connect} in a row</span></div><div className="connect-board" style={{gridTemplateColumns:`repeat(${cols},1fr)`,gridTemplateRows:`32px repeat(${rows},minmax(0,1fr))`}} role="grid" aria-label="Connect Four board">{Array.from({length:cols},(_,col)=><button key={col} className="connect-drop" onClick={()=>drop(col)} aria-label={`Drop in column ${col+1}`} disabled={Boolean(winner)||draw||computerTurn}>?</button>)}{board.map((mark,index)=><button key={`cell-${index}`} className={`connect-cell ${mark?`connect-${mark.toLowerCase()}`:''}`} onClick={()=>drop(index%cols)} aria-label={`Row ${Math.floor(index/cols)+1}, column ${index%cols+1}${mark?`, ${mark==='R'?'red':'yellow'}`:''}`} disabled={Boolean(winner)||draw||computerTurn}><i>{mark&&<span/>}</i></button>)}</div><button className="game-action connect-reset" onClick={reset}>{winner||draw?'Play another round':'Reset match'} ↻</button></div>{handoff&&<LocalHandoff player={turn==='Y'?2:1} onReady={()=>setHandoff(false)}/>}</>
}

function makeDotBoard(size){
  const boxes=Array.from({length:size*size},(_,id)=>{const row=Math.floor(id/size),col=id%size;return{id,row,col,edges:[`h-${row}-${col}`,`h-${row+1}-${col}`,`v-${row}-${col}`,`v-${row}-${col+1}`]}})
  const edges=[...Array.from({length:size+1},(_,row)=>Array.from({length:size},(_,col)=>`h-${row}-${col}`)).flat(),...Array.from({length:size},(_,row)=>Array.from({length:size+1},(_,col)=>`v-${row}-${col}`)).flat()]
  return {boxes,edges}
}
function chooseDotsEdge(edgeOwners,difficulty,dotBoxes,allDotEdges){
  const available=allDotEdges.filter((edge)=>!edgeOwners[edge])
  const after=(edge)=>({...edgeOwners,[edge]:'computer'})
  const scoresBox=(edge)=>dotBoxes.some((box)=>box.edges.every((part)=>Boolean(after(edge)[part])))
  const canScore=available.filter(scoresBox)
  if(difficulty!=='easy'&&canScore.length)return canScore[Math.floor(Math.random()*canScore.length)]
  if(difficulty==='hard'){
    const safe=available.filter((edge)=>dotBoxes.every((box)=>!box.edges.includes(edge)||box.edges.filter((part)=>Boolean(after(edge)[part])).length<3))
    if(safe.length)return safe[Math.floor(Math.random()*safe.length)]
  }
  return available[Math.floor(Math.random()*available.length)]
}
export function DotsAndBoxes(){
  const[mode,setMode]=useState('computer')
  const[handoff,setHandoff]=useState(false)
  const { settings: gameSettings, setDifficulty } = useGameSettings()
  const { difficulty } = gameSettings
  const size={easy:4,medium:6,hard:8,extreme:10}[difficulty]||6
  const {boxes:dotBoxes,edges:allDotEdges}=makeDotBoard(size)
  const[edgeOwners,setEdgeOwners]=useState({})
  const[boxOwners,setBoxOwners]=useState({})
  const[turn,setTurn]=useState('player')
  const[playerScore,setPlayerScore]=useState(0)
  const[cpuScore,setCpuScore]=useState(0)
  const complete=Object.keys(edgeOwners).length===allDotEdges.length
  useEffect(()=>{reset()},[difficulty])
  const computerTurn=mode==='computer'&&turn==='computer'&&!complete
  const reset=()=>{setEdgeOwners({});setBoxOwners({});setTurn('player');setPlayerScore(0);setCpuScore(0)}
  const changeMode=(value)=>{setMode(value);reset()}
  const drawEdge=(edge,fromComputer=false)=>{
    if(edgeOwners[edge]||complete||(computerTurn&&!fromComputer))return
    const next={...edgeOwners,[edge]:turn}
    const closed=dotBoxes.filter((box)=>!boxOwners[box.id]&&box.edges.every((part)=>Boolean(next[part])))
    const nextBoxes={...boxOwners};closed.forEach((box)=>{nextBoxes[box.id]=turn})
    setEdgeOwners(next);setBoxOwners(nextBoxes)
    if(closed.length){if(turn==='player')setPlayerScore((value)=>value+closed.length);else setCpuScore((value)=>value+closed.length);gameToast(`${mode==='computer'&&turn==='computer'?'Computer':mode==='computer'?'You':turn==='player'?'Player 1':'Player 2'} claimed ${closed.length} box${closed.length===1?'':'es'}!`)}
    else {const nextTurn=turn==='player'?'computer':'player';setTurn(nextTurn);if(mode==='friends')setHandoff(true)}
  }
  useEffect(()=>{if(!computerTurn)return;const timer=setTimeout(()=>drawEdge(chooseDotsEdge(edgeOwners,difficulty,dotBoxes,allDotEdges),true),500);return()=>clearTimeout(timer)},[computerTurn,edgeOwners,difficulty])
  const winner=complete?(playerScore===cpuScore?'A tie game!':playerScore>cpuScore?(mode==='computer'?'You win!':'Player 1 wins!'):(mode==='computer'?'Computer wins!':'Player 2 wins!')):null
  useEffect(()=>{if(winner)gameSwal({title:winner,text:'The board is complete.'})},[winner])
  return <><ModePicker value={mode} onChange={changeMode} notes={['Choose a difficulty','Two players, one device']}/>{<DifficultyPicker value={difficulty} onChange={(value)=>{setDifficulty(value);reset()}}/>}<div className="dots-layout"><div className="dots-score"><span><small>{mode==='computer'?'YOU':'PLAYER 1'}</small><b>{playerScore}</b></span><span><small>{mode==='computer'?'COMPUTER':'PLAYER 2'}</small><b>{cpuScore}</b></span></div><p className="dots-turn" aria-live="polite">{winner|| (computerTurn?'Computer is thinking…':`${turn==='player'?(mode==='computer'?'Your':'Player 1'):(mode==='computer'?'Computer':'Player 2')}’s turn — draw a line.`)}</p><div className="dots-board" style={{gridTemplateColumns:`repeat(${size*2+1},1fr)`}} role="grid" aria-label="Dots and Boxes game board">{Array.from({length:(size*2+1)*(size*2+1)},(_,index)=>{const row=Math.floor(index/(size*2+1)),col=index%(size*2+1);if(row%2===0&&col%2===0)return <span key={index} className="dots-node"/>;if(row%2===0)return <button key={index} className={`dots-edge dots-horizontal ${edgeOwners[`h-${row/2}-${(col-1)/2}`]?`edge-${edgeOwners[`h-${row/2}-${(col-1)/2}`]}`:''}`} onClick={()=>drawEdge(`h-${row/2}-${(col-1)/2}`)} aria-label={`Draw horizontal line ${row/2+1}`} disabled={Boolean(edgeOwners[`h-${row/2}-${(col-1)/2}`])||computerTurn}/>;if(col%2===0)return <button key={index} className={`dots-edge dots-vertical ${edgeOwners[`v-${(row-1)/2}-${col/2}`]?`edge-${edgeOwners[`v-${(row-1)/2}-${col/2}`]}`:''}`} onClick={()=>drawEdge(`v-${(row-1)/2}-${col/2}`)} aria-label={`Draw vertical line ${col/2+1}`} disabled={Boolean(edgeOwners[`v-${(row-1)/2}-${col/2}`])||computerTurn}/>;const boxId=Math.floor((row-1)/2)*size+Math.floor((col-1)/2);return <span key={index} className={`dots-box ${boxOwners[boxId]?`box-${boxOwners[boxId]}`:''}`}></span>})}</div><p className="dots-hint">Draw a line between two dots. Complete a box to claim it and take another turn.</p><button className="game-action" onClick={reset}>{complete?'Play another round':'Reset game'} ↻</button></div>{handoff&&<LocalHandoff player={turn==='player'?1:2} onReady={()=>setHandoff(false)}/>}</>
}

const rpsChoices = [{key:'rock',label:'Rock',icon:'✊'},{key:'paper',label:'Paper',icon:'✋'},{key:'scissors',label:'Scissors',icon:'✌️'}]
export function RockPaperScissors() {
  const [mode,setMode]=useState('computer')
  const { settings: gameSettings, setDifficulty } = useGameSettings()
  const { difficulty } = gameSettings
  const targetScore={easy:3,medium:5,hard:7,extreme:10}[difficulty]||5
  const [phase,setPhase]=useState('player-one')
  const [one,setOne]=useState(null)
  const [two,setTwo]=useState(null)
  const [score,setScore]=useState([0,0])
  const [history,setHistory]=useState([])
  const result=one&&two?(one===two?'tie':(one==='rock'&&two==='scissors'||one==='paper'&&two==='rock'||one==='scissors'&&two==='paper')?'one':'two'):null
  const matchWinner=score[0]>=targetScore?(mode==='computer'?'You':'Player 1'):score[1]>=targetScore?(mode==='computer'?'Computer':'Player 2'):null
  useEffect(()=>{if(matchWinner)gameSwal({title:`${matchWinner} wins the match!`,text:`First to ${targetScore} points takes the game.`})},[matchWinner,targetScore])
  const finishRound=(choice)=>{setTwo(choice);setPhase('result');const roundResult=choice===one?'tie':(one==='rock'&&choice==='scissors'||one==='paper'&&choice==='rock'||one==='scissors'&&choice==='paper')?'one':'two';gameToast(roundResult==='tie'?'Round tied.':`${roundResult==='one'?'Player 1':'Player 2'} takes the round.`);if(roundResult!=='tie')setScore((current)=>{const next=[...current];next[roundResult==='one'?0:1]+=1;return next})}
  const chooseOne=(choice)=>{setOne(choice);setTwo(null);setHistory((current)=>[...current,choice]);setPhase(mode==='computer'?'cpu-thinking':'handoff')}
  const chooseTwo=(choice)=>finishRound(choice)
  useEffect(()=>{
    if(mode!=='computer'||phase!=='cpu-thinking')return
    const timer=setTimeout(()=>{
      let choice
      const previous=history.slice(0,-1)
      if(difficulty==='easy'||!previous.length)choice=rpsChoices[Math.floor(Math.random()*3)].key
      else if(difficulty==='medium'){const last=previous[previous.length-1];choice={rock:'paper',paper:'scissors',scissors:'rock'}[last]}
      else{const counts=previous.reduce((all,item)=>({...all,[item]:all[item]+1}),{rock:0,paper:0,scissors:0});const mostUsed=rpsChoices.map((item)=>item.key).sort((a,b)=>counts[b]-counts[a])[0];choice={rock:'paper',paper:'scissors',scissors:'rock'}[mostUsed]}
      finishRound(choice)
    },540)
    return()=>clearTimeout(timer)
  },[mode,phase,difficulty,history,one])
  const changeMode=(value)=>{setMode(value);setScore([0,0]);setHistory([]);setOne(null);setTwo(null);setPhase('player-one')}
  const nextRound=()=>{if(matchWinner)setScore([0,0]);setOne(null);setTwo(null);setPhase('player-one')}
  const heading=matchWinner?`${matchWinner} wins the match!`:phase==='player-one'?'Make your pick':phase==='handoff'?'Pass the device to Player 2':phase==='player-two'?'Player 2 — make your pick':phase==='cpu-thinking'?'Computer is choosing…':result==='tie'?'It’s a tie!':result==='one'?(mode==='computer'?'You take the round!':'Player 1 takes the round!'):(mode==='computer'?'Computer takes the round!':'Player 2 takes the round!')
  const secondLabel=mode==='computer'?'COMPUTER':'PLAYER 2'
  return <><ModePicker value={mode} onChange={changeMode} notes={['Choose a difficulty','Two players, one device']}/>{<DifficultyPicker value={difficulty} onChange={(value)=>{setDifficulty(value);setScore([0,0]);setHistory([]);setOne(null);setTwo(null);setPhase('player-one')}}/>}<div className="rps-layout"><div className="rps-score"><span><small>{mode==='computer'?'YOU':'PLAYER 1'}</small><b>{score[0]}</b></span><span className="rps-best-of">FIRST TO {targetScore} WINS</span><span><small>{secondLabel}</small><b>{score[1]}</b></span></div><h2 className="rps-heading" aria-live="polite">{heading}</h2>{phase==='handoff'?<div className="rps-handoff"><div className="rps-hidden-choice">?</div><p>Player 1 has made a secret pick. Pass the device without revealing it.</p><button className="game-action" onClick={()=>setPhase('player-two')}>Player 2 is ready ?</button></div>:phase==='result'?<div className="rps-result"><div><span>{rpsChoices.find((item)=>item.key===one)?.icon}</span><small>{mode==='computer'?'YOU':'PLAYER 1'}</small></div><b className="rps-versus">VS</b><div><span>{rpsChoices.find((item)=>item.key===two)?.icon}</span><small>{secondLabel}</small></div><button className="game-action" onClick={nextRound}>{matchWinner?'New match':'Next round'} ?</button></div>:phase==='cpu-thinking'?<div className="rps-thinking"><span>?</span><i>Computer is choosing</i></div>:<div className="rps-choices">{rpsChoices.map((choice)=><button key={choice.key} onClick={()=>phase==='player-one'?chooseOne(choice.key):chooseTwo(choice.key)}><span>{choice.icon}</span><b>{choice.label}</b></button>)}</div>}<p className="rps-caption">Best of {targetScore} rounds · {mode==='computer'?`${difficultyNames[difficulty]} computer`: 'local pass-and-play'}</p></div>{mode==='friends'&&phase==='handoff'&&<LocalHandoff player={2} onReady={()=>setPhase('player-two')}/>}</>
}


