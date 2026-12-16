import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import './game-settings.css'

const GameSettingsContext = createContext(null)
const defaults = { difficulty: 'medium', sound: true }

function settingKey(slug, user) {
  return `bhram_game_settings_v2_${user?.id || 'guest'}_${slug}`
}

export function GameSettingsProvider({ slug, user, children }) {
  const [settings, setSettings] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(settingKey(slug, user)) || '{}')
      return { ...defaults, ...saved, difficulty: 'medium', sound: saved.sound ?? defaults.sound }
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
