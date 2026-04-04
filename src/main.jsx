import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import SlimeSoccerApp from './SlimeSoccerApp.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <SlimeSoccerApp />
  </StrictMode>,
)
