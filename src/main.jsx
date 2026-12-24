import React, { lazy, Suspense, useEffect, useState } from 'react'
import ReactDOM from 'react-dom/client'
import { isPhoneRoute } from './phone-route.js'
import './index.css'
import './astrolabe.css'

const App = lazy(() => import('./App.jsx'))
const PhoneApp = lazy(() => import('./components/phone/PhoneApp.jsx'))

function RootRouter() {
  const [phoneRoute, setPhoneRoute] = useState(() => isPhoneRoute(window.location.pathname))

  useEffect(() => {
    const onPopState = () => setPhoneRoute(isPhoneRoute(window.location.pathname))
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  if (phoneRoute) {
    return (
      <Suspense fallback={<div className="astrolabe-loading" role="status">Opening the phone Codex…</div>}>
        <PhoneApp />
      </Suspense>
    )
  }

  return (
    <Suspense fallback={<div className="astrolabe-loading" role="status">Opening the instrument…</div>}>
      <App />
    </Suspense>
  )
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <RootRouter />
  </React.StrictMode>
)
