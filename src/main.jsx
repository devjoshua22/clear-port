/**
 * main.jsx
 * ---------
 * Entry point for the ClearPort React app.
 * Renders the root App component into the #root div in index.html.
 *
 * Order matters here:
 * 1. Global CSS must be imported before any component so styles are available
 * 2. BrowserRouter enables client-side routing throughout the app
 * 3. AuthProvider makes the logged-in user available to all components
 */

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'

import '@/styles/global.css'
import { AuthProvider } from '@/lib/auth-context'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
