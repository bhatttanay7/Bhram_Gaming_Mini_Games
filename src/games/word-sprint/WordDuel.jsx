import { useEffect, useMemo, useRef, useState } from 'react'
import { useGameSettings } from '../../GameSettings.jsx'
import { gameSwal, gameToast } from '../../gameNotifications.js'
import './word-duel.css'
import { GameModeCards } from '../../GameModeCards.jsx'

const DIFFICULTY_TARGET = { easy: 4, medium: 3, hard: 1, extreme: 1 }
const lettersResult = (target, guess) => {
  const result = Array(target.length).fill('red')
  const remaining = Object.create(null)
  for (let index = 0; index < target.length; index += 1) {
    if (guess[index] === target[index]) result[index] = 'green'
    else remaining[target[index]] = (remaining[target[index]] || 0) + 1
  }
  for (let index = 0; index < target.length; index += 1) {
    if (result[index] === 'green') continue
    if (remaining[guess[index]] > 0) {
      result[index] = 'yellow'
      remaining[guess[index]] -= 1
    }
  }
  return result
}

const uniqueWords = (items) => [...new Set(items.map((item) => typeof item === 'string' ? item : item.word).filter(Boolean).map((word) => word.toLowerCase()))]
const libraryKey = (user) => user?.id ? `bhram_word_library_${user.id}` : 'bhram_word_library_guest'
const targetHistoryKey = (user) => user?.id ? `bhram_word_targets_${user.id}` : 'bhram_word_targets_guest'
const chooseWord = (dictionary, excluded = []) => {
  const blocked = new Set(excluded)
  const choices = dictionary.filter((word) => !blocked.has(word))
  return choices[Math.floor(Math.random() * choices.length)] || null
}

function GuessGrid({ guesses, failed = false, wordLength, maxTries = 5 }) {
  return <div className="duel-guess-grid" aria-label="Previous guesses">
    {Array.from({ length: maxTries }, (_, row) => {
      const guess = guesses[row]
      return <div className="duel-guess-row" key={row}>
        {Array.from({ length: wordLength }, (_, index) => <span className={`duel-letter ${guess ? `letter-${guess.feedback[index]}` : ''}`} key={index}>{guess?.word[index] || ''}</span>)}
      </div>
    })}
    {failed && <p className="duel-side-failed">Out of guesses this round.</p>}
  </div>
}

function DuelPanel({ title, subtitle, guesses, failed, children, computerThinking, winner, wordLength, maxTries }) {
  const sideClass = title === 'Computer' || title === 'Player 2' ? 'duel-player-two' : 'duel-player-one'
  return <section className={`duel-panel ${sideClass} ${winner?'duel-panel-winner':''}`} style={{ '--word-length': wordLength || 5 }}>
    <header className="duel-panel-header"><div><span className="eyebrow dark-eyebrow">{subtitle}</span><h2>{title}</h2></div><span className="duel-tries">{guesses.length}/{maxTries} <small>TRIES</small></span></header>
    <GuessGrid guesses={guesses} failed={failed} wordLength={wordLength} maxTries={maxTries}/>
    {computerThinking && <p className="duel-thinking" aria-live="polite"><i/>Thinking through the letters…</p>}
    {children}
  </section>
}

export function WordDuel({ user }) {
  const [dictionary, setDictionary] = useState([])
  const [dictionaryError, setDictionaryError] = useState('')
  const [library, setLibrary] = useState([])
  const [usedTargets, setUsedTargets] = useState(() => {
    try { return uniqueWords(JSON.parse(localStorage.getItem(targetHistoryKey(user)) || '[]')) } catch { return [] }
  })
  const [targetHistoryLoaded, setTargetHistoryLoaded] = useState(false)
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [mode, setMode] = useState('computer')
  const { settings } = useGameSettings()
  const { difficulty } = settings
  const maxTries={easy:10,medium:7,hard:5,extreme:3}[difficulty]||7
  const [playing, setPlaying] = useState(false)
  const [targets, setTargets] = useState({ player: '', opponent: '' })
  const [guesses, setGuesses] = useState({ player: [], opponent: [] })
  const [inputs, setInputs] = useState({ player: '', opponent: '' })
  const [failed, setFailed] = useState({ player: false, opponent: false })
  const [winner, setWinner] = useState('')
  const [error, setError] = useState({ player: '', opponent: '' })
  const [saving, setSaving] = useState(false)
  const [handoffTo, setHandoffTo] = useState(0)
  const [focusSide, setFocusSide] = useState('player')
  const inputRefs = useRef({})

  const wordsSet = useMemo(() => new Set(dictionary), [dictionary])
  const usedTargetSet = useMemo(() => new Set(usedTargets), [usedTargets])
  const roundOver = !playing && Boolean(targets.player)
  useEffect(() => {
    if (!playing || handoffTo || saving) return
    const side = mode === 'computer' ? 'player' : focusSide
    const other = side === 'player' ? 'opponent' : 'player'
    if (failed[side] || guesses[side].length > guesses[other].length) return
    inputRefs.current[side]?.focus()
  }, [playing, mode, focusSide, handoffTo, saving, guesses, failed])
  useEffect(()=>{if(winner)gameSwal({title:`${winner==='player'?'Player 1':'Player 2'} wins!`,text:'A secret word was solved first.'})},[winner])
  const accountLibraryKey = libraryKey(user)
  const accountTargetHistoryKey = targetHistoryKey(user)

  useEffect(() => {
    let cancelled = false
    fetch('/words-5-6.txt')
      .then((response) => { if (!response.ok) throw new Error('The word list could not be loaded.'); return response.text() })
      .then((text) => { if (!cancelled) setDictionary(uniqueWords(text.split(/\r?\n/))) })
      .catch(() => { if (!cancelled) setDictionaryError('The word dictionary is unavailable. Check your connection and reload this page.') })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    let localWords = []
    try { localWords = uniqueWords(JSON.parse(localStorage.getItem(accountLibraryKey) || '[]')) } catch { localWords = [] }
    setLibrary(localWords)
    const token = localStorage.getItem('sq_token')
    if (!token || !user?.id) return
    let cancelled = false
    fetch('/api/words/library', { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => {
        if (!data || cancelled) return
        const merged = uniqueWords([...data.words, ...localWords])
        setLibrary(merged)
        try { localStorage.setItem(accountLibraryKey, JSON.stringify(merged)) } catch { /* Keep the server library in memory. */ }
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [accountLibraryKey, user?.id])

  useEffect(() => {
    let localTargets = []
    try { localTargets = uniqueWords(JSON.parse(localStorage.getItem(accountTargetHistoryKey) || '[]')) } catch { localTargets = [] }
    setUsedTargets(localTargets)
    const token = localStorage.getItem('sq_token')
    if (!token || !user?.id) { setTargetHistoryLoaded(true); return }
    let cancelled = false
    fetch('/api/words/targets', { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => {
        if (!data || cancelled) return
        const merged = uniqueWords([...data.words, ...localTargets])
        setUsedTargets(merged)
        try { localStorage.setItem(accountTargetHistoryKey, JSON.stringify(merged)) } catch { /* Keep the server target history in memory. */ }
        setTargetHistoryLoaded(true)
      })
      .catch(() => { if (!cancelled) setTargetHistoryLoaded(true) })
    return () => { cancelled = true }
  }, [accountTargetHistoryKey, user?.id])

  const updateLibrary = (word) => {
    setLibrary((current) => {
      if (current.includes(word)) return current
      const next = [word, ...current]
      try { localStorage.setItem(accountLibraryKey, JSON.stringify(next)) } catch { /* Continue this round if local storage is full. */ }
      return next
    })
  }

  const recordTargets = (words) => {
    const next = uniqueWords([...words, ...usedTargets])
    setUsedTargets(next)
    try { localStorage.setItem(accountTargetHistoryKey, JSON.stringify(next)) } catch { /* Keep this round playable if storage is unavailable. */ }
    const token = localStorage.getItem('sq_token')
    if (token && user?.id) words.forEach((word) => fetch('/api/words/targets', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ word }),
    }).catch(() => {}))
  }

  const startRound = () => {
    if (!dictionary.length || !targetHistoryLoaded) return
    let wordLength = Math.random() < 0.5 ? 5 : 6
    let available = dictionary.filter((word) => word.length === wordLength && !usedTargetSet.has(word))
    if (!available.length) {
      wordLength = wordLength === 5 ? 6 : 5
      available = dictionary.filter((word) => word.length === wordLength && !usedTargetSet.has(word))
    }
    const playerTarget = chooseWord(available)
    const opponentTarget = chooseWord(available, [playerTarget])
    if (!playerTarget || !opponentTarget) { setDictionaryError('There are not enough unused secret words left for a new round.'); return }
    recordTargets([playerTarget, opponentTarget])
    setTargets({ player: playerTarget, opponent: opponentTarget })
    setGuesses({ player: [], opponent: [] })
    setInputs({ player: '', opponent: '' })
    setFailed({ player: false, opponent: false })
    setWinner('')
    setError({ player: '', opponent: '' })
    setLibraryOpen(false)
    setPlaying(true)
    setHandoffTo(0)
    setFocusSide('player')
  }

  const finishIfBothOut = (side, nextCount) => {
    const other = side === 'player' ? 'opponent' : 'player'
    if (nextCount >= maxTries && failed[other]) setPlaying(false)
  }

  const submitGuess = async (side, raw = inputs[side]) => {
    if (!playing || failed[side] || winner || saving) return
    const otherSide = side === 'player' ? 'opponent' : 'player'
    // Each side gets one guess per round. A player who has submitted this
    // round waits until the other side has submitted theirs.
    if (guesses[side].length > guesses[otherSide].length) return
    const word = raw.trim().toLowerCase()
    const requiredLength = targets[side].length
    if (!new RegExp(`^[a-z]{${requiredLength}}$`).test(word)) { setError((current) => ({ ...current, [side]: `Enter exactly ${requiredLength} letters.` })); return }
    if (!wordsSet.has(word)) { setError((current) => ({ ...current, [side]: 'That word is not in the English dictionary.' })); return }
    setSaving(true)
    setError((current) => ({ ...current, [side]: '' }))
    const token = localStorage.getItem('sq_token')
    if (token && user?.id) {
      try {
        const response = await fetch('/api/words/library', {
          method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ word }),
        })
      } catch { /* Local account storage keeps the game playable offline. */ }
    }
    updateLibrary(word)
    setSaving(false)
    const feedback = lettersResult(targets[side], word)
    const next = [...guesses[side], { word, feedback }]
    setGuesses((current) => ({ ...current, [side]: next }))
    gameToast(`${side==='player'?'Player 1':'Player 2'} submitted a guess.`)
    setInputs((current) => ({ ...current, [side]: '' }))
    if (word === targets[side]) {
      setWinner(side)
      setPlaying(false)
    } else if (next.length >= maxTries) {
      setFailed((current) => ({ ...current, [side]: true }))
      finishIfBothOut(side, next.length)
    }
    if (mode === 'friends' && word !== targets[side] && next.length < 5) { const nextSide = side === 'player' ? 'opponent' : 'player'; setFocusSide(nextSide); setHandoffTo(nextSide === 'player' ? 1 : 2) }
  }

  useEffect(() => {
    if (!playing || mode !== 'computer' || failed.opponent || winner || guesses.opponent.length >= guesses.player.length) return
    const timer = setTimeout(() => {
      const attempt = guesses.opponent.length
      const solveAt = DIFFICULTY_TARGET[difficulty]
      let word
      if (attempt >= solveAt) word = targets.opponent
      else {
        const alreadyTried = new Set(guesses.opponent.map((guess) => guess.word))
        const options = dictionary.filter((candidate) => candidate.length === targets.opponent.length && !alreadyTried.has(candidate) && candidate !== targets.opponent)
        word = options[Math.floor(Math.random() * options.length)] || targets.opponent
      }
      const feedback = lettersResult(targets.opponent, word)
      const next = [...guesses.opponent, { word, feedback }]
      setGuesses((current) => ({ ...current, opponent: next }))
      if (word === targets.opponent) {
        setWinner('opponent')
        setPlaying(false)
      } else if (next.length >= maxTries) {
        setFailed((current) => ({ ...current, opponent: true }))
        if (failed.player) setPlaying(false)
      }
    }, difficulty === 'hard' ? 800 : 1250)
    return () => clearTimeout(timer)
  }, [playing, mode, failed.opponent, failed.player, winner, guesses.opponent, guesses.player, targets.opponent, dictionary, difficulty,maxTries])

  const onGuess = (side, event) => {
    event.preventDefault()
    submitGuess(side)
  }

  const openLibrary = () => { setLibraryOpen(true); setPlaying(false) }
  const panelTitle = (side) => winner === side ? 'Solved it!' : failed[side] ? 'Out of tries' : side === 'player' ? (mode === 'computer' ? 'You' : 'Player 1') : (mode === 'computer' ? 'Computer' : 'Player 2')
  const visibleWhenFinished = !playing && (roundOver || winner || (failed.player && failed.opponent))
  const playerForm = (side) => {
    const otherSide = side === 'player' ? 'opponent' : 'player'
    const waiting = guesses[side].length > guesses[otherSide].length
    return <>
      <form className="duel-guess-form" onSubmit={(event) => onGuess(side, event)}>
    <label className="sr-only" htmlFor={`guess-${side}`}>Your {targets[side].length}-letter guess</label>
    <input ref={(node) => { inputRefs.current[side] = node }} id={`guess-${side}`} value={inputs[side]} onChange={(event) => setInputs((current) => ({ ...current, [side]: event.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, targets[side].length) }))} placeholder="ENTER A WORD" autoComplete="off" maxLength={targets[side].length} disabled={failed[side] || !playing || saving || waiting || Boolean(handoffTo)}/>
    <button className="game-action" disabled={!playing || failed[side] || waiting || inputs[side].length !== targets[side].length || saving}>{saving ? 'Checking…' : 'Guess ↗'}</button>
    {error[side] && <span className="duel-input-error" role="alert">{error[side]}</span>}
      </form>
      {waiting && <p className="duel-waiting" role="status">Waiting for {mode === 'computer' ? 'the computer' : side === 'player' ? 'Player 2' : 'Player 1'} to finish this round.</p>}
    </>
  }

  if (dictionaryError) return <div className="word-duel"><div className="word-duel-message" role="alert">{dictionaryError}</div></div>
  if (!dictionary.length) return <div className="word-duel"><div className="word-duel-message">Loading the word library…</div></div>
  if (libraryOpen) return <div className="word-duel word-library-view"><div className="word-library-header"><div><span className="eyebrow dark-eyebrow">YOUR COLLECTION</span><h2>Word library</h2><p>{library.length} unique valid {library.length === 1 ? 'word' : 'words'} used in earlier rounds.</p></div><button className="game-action" onClick={() => setLibraryOpen(false)}>Back to game ↗</button></div>{library.length ? <div className="word-library-list">{library.map((word, index) => <span key={word} style={{ '--word-index': index }}>{word.toUpperCase()}</span>)}</div> : <div className="word-library-empty">Your library is empty. Start a round and your valid guesses will appear here.</div>}</div>

  return <div className="word-duel">
    {!playing && <div className="word-duel-controls"><GameModeCards mode={mode} onChange={setMode} computerNote="Race the arcade brain" localNote="Two players, one device" ariaLabel="Choose duel opponent" /><p className="duel-rules">Two different secret words. {maxTries} guesses each. First to solve their word wins.</p><div className="duel-start-actions"><button className="game-action" onClick={startRound} disabled={!targetHistoryLoaded}>{!targetHistoryLoaded?'Loading word history…':visibleWhenFinished?'Play another duel':'Start duel'} ↗</button><button className="word-library-button" onClick={openLibrary}>Word library <span>{library.length}</span></button></div></div>}
    <div className="word-duel-board">
      <DuelPanel title={playing || roundOver ? panelTitle('player') : mode==='computer'?'You':'Player 1'} subtitle={mode==='computer'?'YOUR WORD':'PLAYER 1 · YOUR WORD'} guesses={guesses.player} failed={failed.player} winner={winner==='player'} wordLength={targets.player.length || 5} maxTries={maxTries}>
        {playing && playerForm('player')}
        {visibleWhenFinished && winner==='player' && <p className="duel-outcome">You solved it first!</p>}
        {visibleWhenFinished && !winner && <p className="duel-reveal">The word was <b>{targets.player.toUpperCase()}</b></p>}
      </DuelPanel>
      <div className="duel-divider"><span>VS</span></div>
      <DuelPanel title={playing || roundOver ? panelTitle('opponent') : mode==='computer'?'Computer':'Player 2'} subtitle={mode==='computer'?'COMPUTER · ITS WORD':'PLAYER 2 · YOUR WORD'} guesses={guesses.opponent} failed={failed.opponent} computerThinking={playing && mode==='computer' && guesses.opponent.length < guesses.player.length && !failed.opponent && winner!=='player'} winner={winner==='opponent'} wordLength={targets.opponent.length || 5} maxTries={maxTries}>
        {playing && mode==='friends' && playerForm('opponent')}
        {visibleWhenFinished && winner==='opponent' && <p className="duel-outcome">{mode==='computer'?'The computer solved its word first.':'Player 2 solved it first.'}</p>}
        {visibleWhenFinished && !winner && <p className="duel-reveal">The word was <b>{targets.opponent.toUpperCase()}</b></p>}
      </DuelPanel>
    </div>
    {visibleWhenFinished && !winner && <p className="duel-draw">Both players ran out of guesses.</p>}
    {playing && <p className="duel-no-hints">No clues. Just your guesses and the color feedback.</p>}
    <div className="duel-legend" aria-label="Letter color meanings"><span><i className="legend-green"/>Right letter, right place</span><span><i className="legend-yellow"/>Right letter, different place</span><span><i className="legend-red"/>Letter not in this word</span></div>
    {handoffTo > 0 && <div className="local-handoff" role="dialog" aria-modal="true"><div><span>✳</span><h2>Pass the device</h2><p>Hand the screen to Player {handoffTo}. Tap when they are ready.</p><button className="game-action" onClick={()=>setHandoffTo(0)}>Player {handoffTo} is ready</button></div></div>}
  </div>
}




