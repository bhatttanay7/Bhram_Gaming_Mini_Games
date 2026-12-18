import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import './styles.css'
import './theme.css'
import './brand-theme.css'
import './theme-polish.css'
import './redesign.css'
import './consistent-type.css'
import './responsive.css'

createRoot(document.getElementById('root')).render(
  <React.StrictMode><BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><App /></BrowserRouter></React.StrictMode>,
)
