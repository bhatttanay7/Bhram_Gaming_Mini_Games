import { readFile } from 'node:fs/promises'

const lines=(width,height,length)=>{const found=[];for(let r=0;r<height;r++)for(let c=0;c<width;c++)for(const [dr,dc] of [[0,1],[1,0],[1,1],[-1,1]]){const er=r+dr*(length-1),ec=c+dc*(length-1);if(er<0||er>=height||ec<0||ec>=width)continue;found.push(Array.from({length},(_,n)=>(r+dr*n)*width+c+dc*n))}return found}
const winLine=(board,width,height,length)=>lines(width,height,length).map(line=>board[line[0]]&&line.every(i=>board[i]===board[line[0]])?board[line[0]]:null).find(Boolean)||null
const sample=(arr)=>arr[Math.floor(Math.random()*arr.length)]
const validWords=new Set((await readFile(new URL('../../public/words-5-6.txt',import.meta.url),'utf8')).split(/\r?\n/).filter(Boolean))
function question(){const a=2+Math.floor(Math.random()*18),b=2+Math.floor(Math.random()*12),op=sample(['+','−','×']),answer=op==='+'?a+b:op==='−'?a-b:a*b,choices=new Set([answer]);while(choices.size<4)choices.add(Math.max(0,answer+Math.floor(Math.random()*13)-6));return {text:`${a} ${op} ${b}`,answer,choices:[...choices].sort(()=>Math.random()-.5)}}
function fleet(){const board=Array(100).fill(false);for(const len of [5,4,3,3,2]){let placed=false;for(let tries=0;tries<200&&!placed;tries++){const horizontal=Math.random()<.5,row=Math.floor(Math.random()*10),col=Math.floor(Math.random()*10);if(horizontal&&col+len>10||!horizontal&&row+len>10)continue;const cells=Array.from({length:len},(_,i)=>(row+(horizontal?0:i))*10+col+(horizontal?i:0));if(cells.some(i=>board[i]))continue;cells.forEach(i=>board[i]=true);placed=true}}return board}
export const onlineGameSlugs=['neon-tic-tac-toe','connect-four','word-sprint','memory-match','rock-paper-scissors','dots-and-boxes','sea-battle','racing-duel','take-away','five-lines','math-sprint','penalty-shootout']

export async function createOnlineMatch(slug,client,playerIds=[]){
 const common={turn:1,winner:null,revision:0}
 if(slug==='neon-tic-tac-toe')return {...common,board:Array(9).fill(null)}
 if(slug==='connect-four')return {...common,board:Array(42).fill(null)}
 if(slug==='word-sprint'){
  const {rows:used}=await client.query('SELECT word FROM word_targets WHERE user_id=ANY($1::bigint[])',[playerIds])
  const unavailable=new Set(used.map(row=>row.word)),candidates=[...validWords].filter(word=>word.length===5&&!unavailable.has(word))
  if(!candidates.length)throw new Error('You have both played through every available five-letter word. More words need to be added to the word bank.')
  const target=sample(candidates)
  for(const id of playerIds)await client.query('INSERT INTO word_targets(user_id,word) VALUES($1,$2) ON CONFLICT(user_id,word) DO NOTHING',[id,target])
  return {...common,target,guesses:[[],[]],maxTries:6}
 }
 if(slug==='memory-match'){const values=Array.from({length:8},(_,i)=>[i,i]).flat().sort(()=>Math.random()-.5);return {...common,values,revealed:[],matched:[],matchedBy:Array(values.length).fill(null),scores:[0,0],phase:'pick'}}
 if(slug==='rock-paper-scissors')return {...common,round:1,choices:[null,null],scores:[0,0],phase:'choose'}
 if(slug==='dots-and-boxes')return {...common,edges:Array(24).fill(null),boxes:Array(9).fill(null),scores:[0,0]}
 if(slug==='sea-battle')return {...common,fleets:[fleet(),fleet()],shots:[[],[]],scores:[0,0]}
 if(slug==='racing-duel')return {...common,positions:[0,0],lanes:[1,1],hazard:Math.floor(Math.random()*3),distance:1000}
 if(slug==='take-away')return {...common,tokens:21}
 if(slug==='five-lines')return {...common,board:Array(25).fill(null)}
 if(slug==='math-sprint')return {...common,question:question(),scores:[0,0]}
 if(slug==='penalty-shootout')return {...common,phase:'shoot',shooter:1,shot:null,saves:null,scores:[0,0],round:1}
 return null
}

export function privateMatch(match,slug,seat){
 const copy=structuredClone(match)
 if(slug==='rock-paper-scissors'&&copy.choices)copy.choices[seat===1?1:0]=null
 if(slug==='math-sprint'&&copy.question)delete copy.question.answer
 if(slug==='penalty-shootout'&&copy.shot!==null&&copy.phase==='save'&&copy.shooter!==seat)copy.shot=null
 if(slug==='word-sprint')delete copy.target
 if(slug==='sea-battle'&&copy.fleets)copy.fleets[seat===1?1:0]=null
 if(slug==='memory-match'&&copy.values){copy.faces=copy.values.map((value,index)=>copy.matched.includes(index)||copy.revealed.includes(index)?value:null);delete copy.values}
 return copy
}

export function applyOnlineMove(slug,current,seat,action){
 const next=structuredClone(current),fail=(message)=>({error:message})
 const number=(value,min,max)=>Number.isInteger(value)&&value>=min&&value<=max
 if(Number(current.turn)!==Number(seat)||current.winner)return fail('It is not your turn, or the game is over.')
 if(slug==='neon-tic-tac-toe'||slug==='five-lines'||slug==='connect-four'){
  const width=slug==='connect-four'?7:slug==='neon-tic-tac-toe'?3:5,height=slug==='connect-four'?6:width,length=slug==='connect-four'||slug==='five-lines'?4+(slug==='five-lines'?1:0):3
  const col=Number(action.index);if(!number(col,0,slug==='connect-four'?6:width*height-1))return fail('Choose a valid square.')
  const board=next.board
  if(slug==='connect-four'){let at=-1;for(let row=5;row>=0;row--)if(board[row*7+col]===null){at=row*7+col;break}if(at<0)return fail('That column is full.');board[at]=seat}
  else{if(board[col]!==null)return fail('That square is already marked.');board[col]=seat}
  next.winner=winLine(board,width,height,length);if(!next.winner&&board.every(Boolean))next.draw=true
  next.turn=seat===1?2:1;return {match:next,done:Boolean(next.winner||next.draw)}
 }
 if(slug==='word-sprint'){
  const word=String(action.word||'').toLowerCase().trim();if(!/^[a-z]{5}$/.test(word)||!validWords.has(word))return fail('Enter a valid five-letter English word. The word bank keeps accepted guesses so used words can still be played.')
  const guesses=next.guesses[seat-1];if(guesses.length>=next.maxTries)return fail('You have used all your guesses.')
  const feedback=[...word].map((letter,i)=>letter===next.target[i]?'correct':next.target.includes(letter)?'present':'absent')
  guesses.push({word,feedback});next.lastGuess={seat,feedback};if(word===next.target)next.winner=seat
  else if(next.guesses.every(list=>list.length>=next.maxTries))next.winner=0
  next.turn=seat===1?2:1;return {match:next,done:next.winner!==null}
 }
 if(slug==='memory-match'){
  if(current.phase==='resolve'){
   if(action.type!=='continue')return fail('Continue the round to reveal the next cards.')
   next.revealed=[];next.phase='pick';next.turn=seat===1?2:1;return {match:next,done:false}
  }
  const index=Number(action.index);if(!number(index,0,next.values.length-1)||next.matched.includes(index)||next.revealed.includes(index))return fail('Choose an available card.')
  next.revealed.push(index)
  if(next.revealed.length===2){const [a,b]=next.revealed;if(next.values[a]===next.values[b]){next.matched.push(a,b);next.matchedBy[a]=seat;next.matchedBy[b]=seat;next.scores[seat-1]++;if(next.matched.length===next.values.length)next.winner=next.scores[0]===next.scores[1]?0:next.scores[0]>next.scores[1]?1:2;else next.revealed=[]}else next.phase='resolve'}
  if(next.phase==='pick'&&next.revealed.length===0&&next.winner===null&&next.scores[seat-1]===current.scores[seat-1])next.turn=seat===1?2:1
  return {match:next,done:next.winner!==null}
 }
 if(slug==='rock-paper-scissors'){
  const choice=String(action.choice||'');if(!['rock','paper','scissors'].includes(choice))return fail('Choose rock, paper, or scissors.')
  next.choices[seat-1]=choice
  if(next.choices[0]&&next.choices[1]){const [a,b]=next.choices;const result=a===b?0:(a==='rock'&&b==='scissors'||a==='paper'&&b==='rock'||a==='scissors'&&b==='paper')?1:2;if(result)next.scores[result-1]++;next.lastResult=result;if(next.scores[0]>=3||next.scores[1]>=3||next.round>=5){next.winner=next.scores[0]===next.scores[1]?0:next.scores[0]>next.scores[1]?1:2}else{next.round++;next.choices=[null,null]}}
  next.turn=seat===1?2:1;return {match:next,done:next.winner!==null}
 }
 if(slug==='dots-and-boxes'){
  const index=Number(action.index);if(!number(index,0,23)||next.edges[index]!==null)return fail('That line is unavailable.')
  next.edges[index]=seat;let claimed=0
  for(let r=0;r<3;r++)for(let c=0;c<3;c++){const box=r*3+c;if(next.boxes[box]!==null)continue;const top=r*3+c,bottom=(r+1)*3+c,left=12+r*4+c,right=left+1;if([top,bottom,left,right].every(i=>next.edges[i]!==null)){next.boxes[box]=seat;claimed++}}
  next.scores[seat-1]+=claimed;if(next.boxes.every(Boolean)){next.winner=next.scores[0]===next.scores[1]?0:next.scores[0]>next.scores[1]?1:2}else if(!claimed)next.turn=seat===1?2:1
  return {match:next,done:next.winner!==null}
 }
 if(slug==='sea-battle'){
  const index=Number(action.index);if(!number(index,0,99)||next.shots[seat-1].some(shot=>shot.index===index))return fail('Choose a grid square you have not fired at.')
  const target=next.fleets[seat===1?1:0];const hit=Boolean(target[index]);next.shots[seat-1].push({index,hit});if(hit)next.scores[seat-1]++
  const fleetCount=next.fleets[seat===1?1:0].filter(Boolean).length;if(next.scores[seat-1]>=fleetCount)next.winner=seat
  next.turn=seat===1?2:1;return {match:next,done:next.winner!==null}
 }
 if(slug==='racing-duel'){
  const lane=Number(action.lane);if(!number(lane,0,2))return fail('Pick a racing lane.')
  const distance=100+Math.floor(Math.random()*101),obstacle=current.hazard;next.lanes[seat-1]=lane;next.positions[seat-1]+=lane===obstacle?Math.floor(distance/3):distance;next.hazard=Math.floor(Math.random()*3)
  if(next.positions[seat-1]>=next.distance)next.winner=seat
  next.turn=seat===1?2:1;return {match:next,done:next.winner!==null}
 }
 if(slug==='take-away'){
  const count=Number(action.count);if(!number(count,1,3)||count>next.tokens)return fail('Take one, two, or three tokens.')
  next.tokens-=count;if(next.tokens===0){next.winner=seat===1?2:1}else next.turn=seat===1?2:1
  return {match:next,done:next.winner!==null}
 }
 if(slug==='math-sprint'){
  const answer=Number(action.answer);if(!Number.isFinite(answer))return fail('Choose a number answer.')
  if(answer===next.question.answer)next.scores[seat-1]++
  if(next.scores[seat-1]>=5)next.winner=seat
  else{next.question=question();next.turn=seat===1?2:1}
  return {match:next,done:next.winner!==null}
 }
 if(slug==='penalty-shootout'){
  const direction=String(action.direction||'');if(!['left','center','right'].includes(direction))return fail('Choose left, center, or right.')
  if(next.phase==='shoot'){if(seat!==next.shooter)return fail('Only the shooter can take the shot.');next.shot=direction;next.phase='save';next.turn=seat===1?2:1}
  else{if(seat===next.shooter)return fail('The other player is the goalkeeper.');next.saves=direction;next.lastShot={shooter:next.shooter,direction:next.shot,save:direction,goal:next.shot!==direction};if(next.shot!==direction)next.scores[next.shooter-1]++;if(next.scores.some(score=>score>=5))next.winner=next.scores[0]===next.scores[1]?0:next.scores[0]>next.scores[1]?1:2;else{next.shooter=next.shooter===1?2:1;next.phase='shoot';next.shot=null;next.saves=null;next.round++;next.turn=next.shooter}}
  return {match:next,done:next.winner!==null}
 }
 return fail('This game is not enabled for online play.')
}

