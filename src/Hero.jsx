import { useEffect, useState } from 'react'
import { hero } from './content.js'
import { crearPlan } from './plan.js'
import { Icono, sinMovimiento } from './ui.jsx'
import { Flashcard, Test } from './Demos.jsx'

function useTecleo(frases, activo) {
  const [texto, setTexto] = useState(frases[0])
  useEffect(() => {
    if (!activo || sinMovimiento()) return
    let f = 0, i = 0, id
    const paso = () => {
      i++
      setTexto(frases[f].slice(0, i))
      if (i >= frases[f].length) { f = (f + 1) % frases.length; i = 0; id = setTimeout(paso, 2200) }
      else id = setTimeout(paso, 55)
    }
    id = setTimeout(paso, 600)
    return () => clearTimeout(id)
  }, [activo])
  return texto
}

export function Buscador({ id, onCrear, flotante }) {
  const [valor, setValor] = useState('')
  const ejemplo = useTecleo(hero.ejemplos, !flotante && !valor)
  const enviar = (e) => {
    e.preventDefault()
    onCrear(valor.trim() || (flotante ? hero.ejemplos[0] : ejemplo.length > 6 ? ejemplo : hero.ejemplos[0]))
    setValor('')
  }
  return (
    <form className={`buscador ${flotante ? 'flotante' : ''}`} onSubmit={enviar}>
      <label className="oculto" htmlFor={id}>Qué examen tienes y cuándo</label>
      <input id={id} value={valor} onChange={(e) => setValor(e.target.value)} maxLength={80} autoComplete="off" placeholder={flotante ? '¿Qué examen tienes?' : ejemplo} />
      <button className="redondo" aria-label="Crear mi plan"><Icono n="flecha" t={24} /></button>
    </form>
  )
}

const tramo = ({ desde, hasta }) => (desde === hasta ? `Día ${desde}` : `Días ${desde}–${hasta}`)

function Plan({ objetivo }) {
  return (
    <div className="plan">
      <p className="plan-titulo"><b>{objetivo.materia}</b><span>{objetivo.dias === 1 ? 'Queda 1 día' : `Quedan ${objetivo.dias} días`}</span></p>
      <ol>
        {crearPlan(objetivo).map((f, i) => (
          <li key={f.fase} style={{ animationDelay: `${i * 90}ms` }}>
            <small>{tramo(f)}</small><strong>{f.fase}</strong>
            {f.tareas.map((t) => <span key={t}>{t}</span>)}
          </li>
        ))}
      </ol>
    </div>
  )
}

const ESCENAS = ['Plan', 'Test', 'Flashcards']

export default function Hero({ objetivo, onCrear, creado, onEmpezar }) {
  const [escena, setEscena] = useState(0)
  const [auto, setAuto] = useState(true)
  useEffect(() => { if (creado) { setEscena(0); setAuto(false) } }, [creado])
  useEffect(() => {
    if (!auto || sinMovimiento()) return
    const id = setInterval(() => setEscena((e) => (e + 1) % ESCENAS.length), 5000)
    return () => clearInterval(id)
  }, [auto])
  return (
    <section className="hero" id="inicio">
      <h1>¿Agobio o <em>fokus</em>?</h1>
      <div className="escenario" onPointerDown={() => setAuto(false)} onFocus={() => setAuto(false)}>
        <Buscador id="objetivo" onCrear={onCrear} />
        <p className="subtitulo">{hero.subtitulo}</p>
        <div className="escena" key={`${escena}-${creado}`}>
          {escena === 0 && <div className="con-accion"><Plan objetivo={objetivo} />{creado > 0 && <button className="boton" onClick={onEmpezar}>Guardar y añadir temas</button>}</div>}
          {escena === 1 && <Test />}
          {escena === 2 && <Flashcard />}
        </div>
        <div className="pestanas" role="group" aria-label="Ver ejemplo">
          {ESCENAS.map((n, i) => <button key={n} aria-pressed={i === escena} onClick={() => { setEscena(i); setAuto(false) }}>{n}</button>)}
        </div>
        <p className="oculto" role="status">{creado ? `Plan creado: ${objetivo.materia}, ${objetivo.dias} días` : ''}</p>
      </div>
    </section>
  )
}
