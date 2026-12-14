import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles/global.css'
import './styles/tasks.css'
import './styles/regular.css'
import './styles/repeat.css'
import './styles/calendar.css'
import './styles/wishlists.css'
import './styles/vault.css'
import './styles/notes.css'
import './styles/glass.css'
import './styles/background.css'
import './styles/appearance.css'
import './styles/today.css'
import './styles/tablet.css'
import { setupPwa } from './lib/pwa'

setupPwa()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)