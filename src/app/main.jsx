import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx';
import { setupApiClientSession } from './providers/apiClientSession.js';

setupApiClientSession();

const renderApp = () => createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if (import.meta.env.DEV && import.meta.env.MODE === 'demo') {
  import('../demo/offlineDemo.js').then(({ installOfflineDemo }) => {
    installOfflineDemo()
    renderApp()
  })
} else {
  renderApp()
}
