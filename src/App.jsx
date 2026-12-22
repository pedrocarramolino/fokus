import { useEffect, useState } from 'react'
import Estudio from './Estudio.jsx'
import Portada from './Portada.jsx'
import { hayDatos } from './datos.js'

// #/hoy, #/asignatura/ID… son la app. Lo demás (#inicio, #preguntas) es la portada.
const leerRuta = () => location.hash.startsWith('#/') ? location.hash.slice(2).split('/').map(decodeURIComponent) : null

export default function App() {
  const [ruta, setRuta] = useState(() => {
    if (!location.hash && hayDatos()) history.replaceState(null, '', '#/hoy')
    return leerRuta()
  })
  useEffect(() => {
    const f = () => { const r = leerRuta(); setRuta(r); if (r) scrollTo({ top: 0, behavior: 'instant' }) }
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  return ruta ? <Estudio ruta={ruta} /> : <Portada />
}
