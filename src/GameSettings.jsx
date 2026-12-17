import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import './game-settings.css'
import './game-help.css'

const GameSettingsContext = createContext(null)
const defaults = { difficulty: 'medium', sound: true }

const gameHelp = {
  'neon-tic-tac-toe': { title: 'Tic-Tac-Toe', rules: 'Place X or O on an empty square. Make a line of three to win a round; the first player to reach the target wins the match.', levels: ['First to 3 points', 'First to 5 points', 'First to 7 points', 'First to 10 points'] },
  'connect-four': { title: 'Connect Four', rules: 'Drop a counter into a column. Connect four counters in a row horizontally, vertically, or diagonally.', levels: ['8 × 8 board', '10 × 10 board', '12 × 12 board', '14 × 14 board'] },
  'word-sprint': { title: 'Word Duel', rules: 'Guess your five-letter secret word. Green letters are in the right place; gold letters are in the word but elsewhere. Each player has a separate word.', levels: ['10 guesses', '7 guesses', '5 guesses', '3 guesses'] },
  'memory-match': { title: 'Memory Match', rules: 'Flip two cards at a time to find matching pairs. Remember where each icon is; the player with the most pairs wins.', levels: ['4 × 4 cards', '6 × 6 cards', '8 × 8 cards', '10 × 10 cards'] },
  'rock-paper-scissors': { title: 'Rock Paper Scissors', rules: 'Choose rock, paper, or scissors. Rock beats scissors, scissors beats paper, and paper beats rock. First to the target score wins.', levels: ['First to 3 points', 'First to 5 points', 'First to 7 points', 'First to 10 points'] },
  'dots-and-boxes': { title: 'Dots & Boxes', rules: 'Draw one line per turn. Complete a box to claim it and take another turn. The player who claims the most boxes wins.', levels: ['4 × 4 boxes', '6 × 6 boxes', '8 × 8 boxes', '10 × 10 boxes'] },
  'sea-battle': { title: 'Sea Battle', rules: 'Place or randomize your fleet, then fire at the opponent’s grid. A hit earns another shot; sink every ship to win.', levels: ['6 × 6 grid', '8 × 8 grid', '10 × 10 grid', '12 × 12 grid'] },
  'racing-duel': { title: 'Racing Duel', rules: 'Race in real time. Steer with A/D or the arrow keys and control speed with W/S or up/down. Avoid hazards and reach the finish first.', levels: ['1,000 m race', '2,000 m race', '3,000 m race', '4,000 m race'] },
  'take-away': { title: 'Take Away', rules: 'Take turns removing tokens from the pile. The player who takes the last token wins.', levels: ['21 tokens', '31 tokens', '41 tokens', '51 tokens'] },
  'five-lines': { title: 'Five Lines', rules: 'Arrange your number board or randomize it. Mark called numbers; the first player to complete five lines wins.', levels: ['5 × 5 board', '6 × 6 board', '7 × 7 board', '8 × 8 board'] },
  'math-sprint': { title: 'Math Sprint', rules: 'Solve each equation before your opponent. First to the target score wins; harder settings use tougher questions and a stronger computer.', levels: ['First to 3 points', 'First to 5 points', 'First to 7 points', 'First to 10 points'] },
  'penalty-shootout': { title: 'Penalty Shootout', rules: 'Choose where to shoot or dive to save a shot. The first player to reach the target goals wins.', levels: ['First to 3 goals', 'First to 5 goals', 'First to 7 goals', 'First to 10 goals'] },
}
const difficultyLabels = ['Easy', 'Medium', 'Hard', 'Extreme']

function settingKey(slug, user) {
  return `bhram_game_settings_v2_${user?.id || 'guest'}_${slug}`
}

export function GameSettingsProvider({ slug, user, children }) {
  const [settings, setSettings] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(settingKey(slug, user)) || '{}')
      return { ...defaults, ...saved, difficulty: saved.difficulty ?? defaults.difficulty, sound: saved.sound ?? defaults.sound }
    }
    catch { return { ...defaults } }
  })
  useEffect(() => {
    try { localStorage.setItem(settingKey(slug, user), JSON.stringify(settings)) } catch { /* Keep these settings for this visit. */ }
  }, [slug, user?.id, settings])

  useEffect(() => {
    if (!settings.sound) return
    const onClick = (event) => {
      if (!event.target.closest('.game-stage button, .game-stage [role="button"]')) return
      try {
        const Audio = window.AudioContext || window.webkitAudioContext
        if (!Audio) return
        const context = new Audio()
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        oscillator.type = 'sine'
        oscillator.frequency.value = 460
        gain.gain.setValueAtTime(0.035, context.currentTime)
        gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.055)
        oscillator.connect(gain); gain.connect(context.destination)
        oscillator.start(); oscillator.stop(context.currentTime + 0.06)
        oscillator.onended = () => context.close()
      } catch { /* Audio is optional and may be blocked by device settings. */ }
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [settings.sound])

  const value = useMemo(() => ({ settings, setSettings }), [settings])
  return <GameSettingsContext.Provider value={value}>{children}</GameSettingsContext.Provider>
}

export function useGameSettings() {
  const value = useContext(GameSettingsContext)
  if (!value) throw new Error('Game settings are only available inside a game room.')
  return { ...value, setDifficulty: (difficulty) => value.setSettings((current) => ({ ...current, difficulty })) }
}

export function GameHelpButton({ slug }) {
  const [open, setOpen] = useState(false)
  const { settings } = useGameSettings()
  const help = gameHelp[slug]
  if (!help) return null
  return <div className="game-help-wrap">
    <button className={`game-help-trigger ${open ? 'game-help-trigger-open' : ''}`} type="button" aria-label={`How to play ${help.title}`} aria-expanded={open} aria-controls="game-help-panel" onClick={() => setOpen(value => !value)}>?</button>
    {open && <section className="game-help-panel" id="game-help-panel" aria-label={`${help.title} rules and difficulty`}>
      <button className="game-help-close" type="button" aria-label="Close game help" onClick={() => setOpen(false)}>×</button>
      <span className="game-help-eyebrow">QUICK GUIDE</span>
      <h2>How to play</h2>
      <p>{help.rules}</p>
      <h3>Difficulty</h3>
      <ul>{help.levels.map((description, index) => <li key={difficultyLabels[index]} className={settings.difficulty === difficultyLabels[index].toLowerCase() ? 'game-help-current' : ''}><b>{difficultyLabels[index]}</b><span>{description}</span></li>)}</ul>
    </section>}
  </div>
}

export function GameSettingsPanel() {
  const [open, setOpen] = useState(false)
  const { settings, setSettings } = useGameSettings()
  const update = (key, value) => setSettings((current) => ({ ...current, [key]: value }))
  return <div className="game-settings-wrap">
    <button className="game-settings-trigger" type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)}>⚙ Game settings <span>{open ? '−' : '+'}</span></button>
    {open && <section className="game-settings-panel" aria-label="Game settings">
      <label><span>Difficulty</span><select value={settings.difficulty} onChange={(event) => update('difficulty', event.target.value)}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option><option value="extreme">Extreme Hard</option></select></label>
      <label className="game-sound-setting"><span>Game sounds</span><button type="button" role="switch" aria-checked={settings.sound} className={`privacy-switch ${settings.sound ? 'switch-on' : ''}`} onClick={() => update('sound', !settings.sound)}><i/>{settings.sound ? 'On' : 'Off'}</button></label>
      <p>These preferences are saved for this game on this device.</p>
    </section>}
  </div>
}
