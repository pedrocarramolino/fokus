import { createRoot } from 'react-dom/client'
import '@fontsource-variable/onest'
import './styles.css'
import App from './App.jsx'
import { iniciarNube } from './nube.js'

createRoot(document.getElementById('root')).render(<App />)
iniciarNube()
