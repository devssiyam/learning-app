import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './app/App'
import ErrorBoundary from './app/ErrorBoundary'
import './styles/index.css'
import './styles/mobile-premium.css'
import './styles/v8.css'
import './styles/workspace.css'
import './styles/pr26.css'
import './styles/pr27.css'

createRoot(document.getElementById('root')!).render(
  <React.StrictMode><ErrorBoundary><App /></ErrorBoundary></React.StrictMode>,
)
