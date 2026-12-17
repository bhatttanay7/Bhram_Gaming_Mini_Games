import { readFile } from 'node:fs/promises'

const lines=(width,height,length)=>{const found=[];for(let r=0;r<height;r++)for(let c=0;c<width;c++)for(const [dr,dc] of [[0,1],[1,0],[1,1],[-1,1]]){const er=r+dr*(length-1),ec=c+dc*(length-1);if(er<0||er>=height||ec<0||ec>=width)continue;found.push(Array.from({length},(_,n)=>(r+dr*n)*width+c+dc*n))}return found}
const winLine=(board,width,height,length)=>lines(width,height,length).map(line=>board[line[0]]&&line.every(i=>board[i]===board[line[0]])?board[line[0]]:null).find(Boolean)||null
const sample=(arr)=>arr[Math.floor(Math.random()*arr.length)]
const validWords=new Set((await readFile(new URL('../../public/words-5-6.txt',import.meta.url),'utf8')).split(/\r?\n/).filter(Boolean))
function question(difficulty='medium'){const [min,max]=difficulty==='easy'?[2,9]:difficulty==='hard'?[5,50]:difficulty==='extreme'?[10,99]:[2,18],a=min+Math.floor(Math.random()*(max-min+1)),b=min+Math.floor(Math.random()*(max-min+1)),op=sample(difficulty==='easy'?['+','-']:['+','-','*']),answer=op==='+'?a+b:op==='-'?a-b:a*b,choices=new Set([answer]);while(choices.size<4)choices.add(answer+Math.floor(Math.random()*13)-6);return {id:`${Date.now()}-${Math.random()}`,text:`${a} ${op} ${b}`,answer,choices:[...choices].sort(()=>Math.random()-.5)}}
const level=(difficulty,values)=>values[{easy:0,medium:1,hard:2,extreme:3}[difficulty]??1]
const targetScore=(difficulty)=>level(difficulty,[3,5,7,10])
function fleet(size,ships){const board=Array(size*size).fill(false);for(const len of ships){let placed=false;for(let tries=0;tries<500&&!placed;tries++){const horizontal=Math.random()<.5,row=Math.floor(Math.random()*size),col=Math.floor(Math.random()*size);if(horizontal&&col+len>size||!horizontal&&row+len>size)continue;const cells=Array.from({length:len},(_,i)=>(row+(horizontal?0:i))*size+col+(horizontal?i:0));if(cells.some(i=>board[i]))continue;cells.forEach(i=>board[i]=true);placed=true}if(!placed)throw new Error('Could not place the fleet at this difficulty.')}return board}
export const onlineGameSlugs=['neon-tic-tac-toe','connect-four','word-sprint','memory-match','rock-paper-scissors','dots-and-boxes','sea-battle','racing-duel','take-away','five-lines','math-sprint','penalty-shootout']

export async function createOnlineMatch(slug,client,playerIds=[],options={}){
 const difficulty=['easy','medium','hard','extreme'].includes(options.difficulty)?options.difficulty:'medium'
 const common={turn:1,winner:null,revision:0,difficulty}
 if(slug==='neon-tic-tac-toe')return {...common,board:Array(9).fill(null),scores:[0,0],targetScore:targetScore(difficulty)}
 if(slug==='connect-four'){const [rows,cols,connect]=level(difficulty,[[8,8,4],[10,10,4],[12,12,4],[14,14,4]]);return {...common,rows,cols,connect,board:Array(rows*cols).fill(null)}}
 if(slug==='word-sprint'){
  const {rows:used}=await client.query('SELECT word FROM word_targets WHERE user_id=ANY($1::bigint[])',[playerIds])
  const unavailable=new Set(used.map(row=>row.word)),candidates=[...validWords].filter(word=>word.length===5&&!unavailable.has(word))
  if(!candidates.length)throw new Error('You have both played through every available five-letter word. More words need to be added to the word bank.')
  if(candidates.length<2)throw new Error('There are not enough unused five-letter words for a different answer per player.')
  const targets=[sample(candidates)];targets.push(sample(candidates.filter(word=>word!==targets[0])))
  for(let i=0;i<playerIds.length;i++)await client.query('INSERT INTO word_targets(user_id,word) VALUES($1,$2) ON CONFLICT(user_id,word) DO NOTHING',[playerIds[i],targets[i]])
  return {...common,targets,guesses:[[],[]],maxTries:level(difficulty,[10,7,5,3])}
 }
 if(slug==='memory-match'){const size=level(difficulty,[4,6,8,10]),pairs=size*size/2,values=Array.from({length:pairs},(_,i)=>[i,i]).flat().sort(()=>Math.random()-.5);return {...common,size,values,revealed:[],matched:[],matchedBy:Array(values.length).fill(null),scores:[0,0],phase:'pick'}}
 if(slug==='rock-paper-scissors')return {...common,round:1,choices:[null,null],scores:[0,0],targetScore:targetScore(difficulty),phase:'choose'}
 if(slug==='dots-and-boxes'){const size=level(difficulty,[4,6,8,10]);return {...common,size,edges:Array(2*size*(size+1)).fill(null),boxes:Array(size*size).fill(null),scores:[0,0]}}
 if(slug==='sea-battle'){const size=level(difficulty,[6,8,10,12]),shipLengths=level(difficulty,[[4,3,2],[5,4,3,3,2],[6,5,4,3,2],[7,6,5,4,3,2]]);return {...common,size,shipLengths,fleets:[null,null],shots:[[],[]],scores:[0,0],phase:'setup',ready:[false,false]}}
 if(slug==='racing-duel')return {...common,positions:[0,0],lanes:[1,1],speeds:[4,4],distance:level(difficulty,[1000,2000,3000,4000]),lastTick:Date.now()}
 if(slug==='take-away')return {...common,tokens:level(difficulty,[21,31,41,51])}
 if(slug==='five-lines'){const size=level(difficulty,[5,6,7,8]),count=size*size;return {...common,size,targetLines:5,boards:[Array.from({length:count},(_,i)=>i+1),Array.from({length:count},(_,i)=>i+1)],called:[],calledBy:{},scores:[0,0],ready:[false,false],phase:'setup'}}
 if(slug==='math-sprint')return {...common,question:question(difficulty),scores:[0,0],targetScore:targetScore(difficulty),answered:[false,false]}
 if(slug==='penalty-shootout')return {...common,phase:'shoot',shooter:1,shot:null,saves:null,scores:[0,0],targetScore:targetScore(difficulty),round:1}
 return null
}

export function privateMatch(match,slug,seat){
 const copy=structuredClone(match)
 if(slug==='rock-paper-scissors'&&copy.choices)copy.choices[seat===1?1:0]=null
 if(slug==='math-sprint'&&copy.question)delete copy.question.answer
 if(slug==='penalty-shootout'&&copy.shot!==null&&copy.phase==='save'&&copy.shooter!==seat)copy.shot=null
 if(slug==='word-sprint'){copy.target=copy.targets?.[seat-1]||copy.target;delete copy.targets}
 if(slug==='sea-battle'&&copy.fleets)copy.fleets[seat===1?1:0]=null
 if(slug==='memory-match'&&copy.values){copy.faces=copy.values.map((value,index)=>copy.matched.includes(index)||copy.revealed.includes(index)?value:null);delete copy.values}
 return copy
}

export function applyOnlineMove(slug,current,seat,action){
 const next=structuredClone(current),fail=(message)=>({error:message})
 const number=(value,min,max)=>Number.isInteger(value)&&value>=min&&value<=max
 if(current.winner)return fail('The game is over.')
 if(slug==='math-sprint'){
  const answer=Number(action.answer);if(!Number.isFinite(answer))return fail('Choose a number answer.')
  if(action.questionId!==current.question.id)return fail('That question has already been answered. The next one is ready.')
  if(current.answered?.[seat-1])return fail('You already answered this question. Wait for your friend.')
  next.answered=next.answered||[false,false]
  next.answered[seat-1]=true
  if(answer===next.question.answer){next.scores[seat-1]++;if(next.scores[seat-1]>=next.targetScore)next.winner=seat;else{next.question=question(next.difficulty);next.answered=[false,false]}}
  else{next.scores[seat-1]--;if(next.answered.every(Boolean)){next.question=question(next.difficulty);next.answered=[false,false]}}
  return {match:next,done:next.winner!==null}
 }
 if(slug==='racing-duel'){
  const now=Date.now(),elapsed=Math.min(1.5,Math.max(0,(now-Number(current.lastTick||now))/1000))
  next.positions=next.positions.map((value,i)=>Math.min(next.distance,value+Number(current.speeds[i]||0)*elapsed*55));next.lastTick=now
  if(next.positions.some(value=>value>=next.distance))next.winner=next.positions[0]===next.positions[1]?0:next.positions[0]>=next.distance?1:2
  if(action.type==='drive'){const lane=Number(action.lane),speed=Number(action.speed);if(!number(lane,0,2)||!number(speed,0,10))return fail('Choose a valid lane and speed.');next.lanes[seat-1]=lane;next.speeds[seat-1]=speed}
  return {match:next,done:next.winner!==null}
 }
 if(slug==='sea-battle'&&current.phase==='setup'){
  const requiredCells=current.shipLengths.reduce((sum,length)=>sum+length,0)
  if(action.type!=='setup'||!Array.isArray(action.fleet)||action.fleet.length!==current.size*current.size||action.fleet.map(Boolean).filter(Boolean).length!==requiredCells)return fail('Place or randomize your complete fleet before starting.')
  next.fleets[seat-1]=action.fleet.map(Boolean);next.ready[seat-1]=true;if(next.ready.every(Boolean)){next.phase='battle';next.turn=1}
  return {match:next,done:false}
 }
 if(slug==='five-lines'&&current.phase==='setup'){
  const count=current.size*current.size
  if(action.type!=='setup'||!Array.isArray(action.board)||action.board.length!==count||new Set(action.board).size!==count||action.board.some(n=>!number(n,1,count)))return fail(`Your board must arrange each number from 1 to ${count} exactly once.`)
  next.boards[seat-1]=action.board;next.ready[seat-1]=true;if(next.ready.every(Boolean)){next.phase='play';next.turn=1}
  return {match:next,done:false}
 }
 if(Number(current.turn)!==Number(seat))return fail('It is not your turn.')
 if(slug==='neon-tic-tac-toe'||slug==='connect-four'){
  const width=slug==='connect-four'?current.cols:3,height=slug==='connect-four'?current.rows:3,length=slug==='connect-four'?current.connect:3
  const col=Number(action.index);if(!number(col,0,slug==='connect-four'?width-1:width*height-1))return fail('Choose a valid square.')
  const board=next.board
  if(slug==='connect-four'){let at=-1;for(let row=height-1;row>=0;row--)if(board[row*width+col]===null){at=row*width+col;break}if(at<0)return fail('That column is full.');board[at]=seat}
  else{if(board[col]!==null)return fail('That square is already marked.');board[col]=seat}
  const roundWinner=winLine(board,width,height,length)
  if(slug==='neon-tic-tac-toe'){
   if(roundWinner){next.scores[roundWinner-1]++;if(next.scores[roundWinner-1]>=next.targetScore)next.winner=roundWinner;else next.board=Array(9).fill(null)}
   else if(board.every(Boolean))next.board=Array(9).fill(null)
  }else{next.winner=roundWinner;if(!next.winner&&board.every(Boolean))next.draw=true}
  next.turn=seat===1?2:1;return {match:next,done:Boolean(next.winner||next.draw)}
 }
 if(slug==='five-lines'){
  const count=current.size*current.size,value=Number(action.number);if(!number(value,1,count)||next.called.includes(value))return fail('Choose an unmarked number.')
  next.called.push(value);next.calledBy[value]=seat
  const size=current.size,lines5=[...Array.from({length:size},(_,r)=>Array.from({length:size},(_,c)=>r*size+c)),...Array.from({length:size},(_,c)=>Array.from({length:size},(_,r)=>r*size+c)),Array.from({length:size},(_,i)=>i*(size+1)),Array.from({length:size},(_,i)=>(i+1)*(size-1))]
  next.scores=next.boards.map(board=>lines5.filter(line=>line.every(index=>next.called.includes(board[index]))).length)
  const bothCompleted=next.scores.every(score=>score>=next.targetLines),winner=next.scores.findIndex(score=>score>=next.targetLines);if(bothCompleted)next.winner=0;else if(winner>=0)next.winner=winner+1;else next.turn=seat===1?2:1
  return {match:next,done:next.winner!==null}
 }
 if(slug==='word-sprint'){
  const word=String(action.word||'').toLowerCase().trim();if(!/^[a-z]{5}$/.test(word)||!validWords.has(word))return fail('Enter a valid five-letter English word. The word bank keeps accepted guesses so used words can still be played.')
  const guesses=next.guesses[seat-1];if(guesses.length>=next.maxTries)return fail('You have used all your guesses.')
  const target=next.targets?.[seat-1]||next.target
  const feedback=[...word].map((letter,i)=>letter===target[i]?'correct':target.includes(letter)?'present':'absent')
  guesses.push({word,feedback});next.lastGuess={seat,feedback};if(word===target)next.winner=seat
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
  if(next.choices[0]&&next.choices[1]){const [a,b]=next.choices;const result=a===b?0:(a==='rock'&&b==='scissors'||a==='paper'&&b==='rock'||a==='scissors'&&b==='paper')?1:2;if(result)next.scores[result-1]++;next.lastResult=result;if(next.scores[0]>=next.targetScore||next.scores[1]>=next.targetScore){next.winner=next.scores[0]===next.scores[1]?0:next.scores[0]>next.scores[1]?1:2}else{next.round++;next.choices=[null,null]}}
  next.turn=seat===1?2:1;return {match:next,done:next.winner!==null}
 }
 if(slug==='dots-and-boxes'){
  const size=current.size,index=Number(action.index);if(!number(index,0,next.edges.length-1)||next.edges[index]!==null)return fail('That line is unavailable.')
  next.edges[index]=seat;let claimed=0
  for(let r=0;r<size;r++)for(let c=0;c<size;c++){const box=r*size+c;if(next.boxes[box]!==null)continue;const top=r*size+c,bottom=(r+1)*size+c,left=size*(size+1)+r*(size+1)+c,right=left+1;if([top,bottom,left,right].every(i=>next.edges[i]!==null)){next.boxes[box]=seat;claimed++}}
  next.scores[seat-1]+=claimed;if(next.boxes.every(Boolean)){next.winner=next.scores[0]===next.scores[1]?0:next.scores[0]>next.scores[1]?1:2}else if(!claimed)next.turn=seat===1?2:1
  return {match:next,done:next.winner!==null}
 }
 if(slug==='sea-battle'){
  const index=Number(action.index);if(current.phase!=='battle'||!number(index,0,current.size*current.size-1)||next.shots[seat-1].some(shot=>shot.index===index))return fail('Choose an available enemy square.')
  const target=next.fleets[seat===1?1:0];const hit=Boolean(target[index]);next.shots[seat-1].push({index,hit});if(hit)next.scores[seat-1]++
  const fleetCount=next.fleets[seat===1?1:0].filter(Boolean).length;if(next.scores[seat-1]>=fleetCount)next.winner=seat
  if(!hit)next.turn=seat===1?2:1;return {match:next,done:next.winner!==null}
 }
 if(slug==='take-away'){
  const count=Number(action.count);if(!number(count,1,3)||count>next.tokens)return fail('Take one, two, or three tokens.')
  next.tokens-=count;if(next.tokens===0){next.winner=seat===1?2:1}else next.turn=seat===1?2:1
  return {match:next,done:next.winner!==null}
 }
 if(slug==='penalty-shootout'){
  const direction=String(action.direction||'');if(!['left','center','right'].includes(direction))return fail('Choose left, center, or right.')
  if(next.phase==='shoot'){if(seat!==next.shooter)return fail('Only the shooter can take the shot.');next.shot=direction;next.phase='save';next.turn=seat===1?2:1}
  else{if(seat===next.shooter)return fail('The other player is the goalkeeper.');next.saves=direction;next.lastShot={shooter:next.shooter,direction:next.shot,save:direction,goal:next.shot!==direction};if(next.shot!==direction)next.scores[next.shooter-1]++;if(next.scores.some(score=>score>=next.targetScore))next.winner=next.scores[0]===next.scores[1]?0:next.scores[0]>next.scores[1]?1:2;else{next.shooter=next.shooter===1?2:1;next.phase='shoot';next.shot=null;next.saves=null;next.round++;next.turn=next.shooter}}
  return {match:next,done:next.winner!==null}
 }
 return fail('This game is not enabled for online play.')
}

