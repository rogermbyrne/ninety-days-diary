import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    // Keep the worker inside the GitHub Pages subdirectory, even if the URL has no trailing slash.
    const root = new URL(window.location.href)
    if (!root.pathname.endsWith('/')) {
      const last = root.pathname.split('/').pop() ?? ''
      root.pathname = last.includes('.') ? root.pathname.slice(0, root.pathname.lastIndexOf('/') + 1) : `${root.pathname}/`
    }
    const hadController = !!navigator.serviceWorker.controller
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController) return
      window.location.reload()
    })
    navigator.serviceWorker.register(new URL('sw.js', root), { scope: root.pathname }).catch(() => undefined)
  })
}
