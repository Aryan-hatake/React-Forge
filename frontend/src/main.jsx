import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import store from './store/index.js'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <Provider store={store}>
      <Routes>
        {/* Sandbox route — sandboxId, projectTitle and userId come from URL */}
        <Route path="/:userId/:projectTitle/:sandboxId" element={<App />} />
        {/* Everything else (login, dashboard, unknown) */}
        <Route path="*" element={<App />} />
      </Routes>
    </Provider>
  </BrowserRouter>
)
