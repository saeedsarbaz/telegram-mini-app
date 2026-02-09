import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import './index.css'

// Initialize Telegram Web App
window.Telegram.WebApp.ready();
window.Telegram.WebApp.expand();

// Set theme based on Telegram theme
const theme = window.Telegram.WebApp.themeParams;
document.documentElement.style.setProperty('--tg-theme-bg-color', theme.bg_color || '#1e293b');
document.documentElement.style.setProperty('--tg-theme-text-color', theme.text_color || '#ffffff');
document.documentElement.style.setProperty('--tg-theme-button-color', theme.button_color || '#3b82f6');
document.documentElement.style.setProperty('--tg-theme-button-text-color', theme.button_text_color || '#ffffff');

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)



