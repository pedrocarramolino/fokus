import { useEffect, useState } from 'react'
import { Icono } from './ui.jsx'

export function Test() {
  const [r, setR] = useState(null)
  const ops = ['Ribosoma', 'Mitocondria', 'Lisosoma', 'Núcleo']
  return (
    <div className="demo">
      <p className="enunciado">¿Dónde se produce la mayor parte del ATP de una célula animal?</p>
      <div className="opciones">
        {ops.map((o, i) => (
          <button key={o} disabled={r !== null} className={r === null ? '' : i === 1 ? 'bien' : i === r ? 'mal' : ''} onClick={() => setR(i)}>
            {o}{r !== null && i === 1 && <Icono n="check" t={16} />}{r === i && i !== 1 && <Icono n="cerrar" t={16} />}
          </button>
        ))}
      </div>
      <p className="nota" role="status">{r === null ? 'Elige una respuesta.' : `${r === 1 ? 'Correcto' : 'Casi'}. La respiración celular termina en la mitocondria.`}
        {r !== null && <button className="enlace" onClick={() => setR(null)}>Repetir</button>}</p>
    </div>
  )
}

export function VF() {
  const [r, setR] = useState(null)
  return (
    <div className="demo">
      <p className="enunciado">La Constitución de Cádiz se aprobó en 1812.</p>
      <div className="opciones dos">
        {[true, false].map((v) => <button key={String(v)} aria-pressed={r === v} className={r === null ? '' : v ? 'bien' : r === v ? 'mal' : ''} onClick={() => setR(v)}>{v ? 'Verdadero' : 'Falso'}</button>)}
      </div>
      <p className="nota" role="status">{r === null ? '¿Tú qué dices?' : r ? 'Correcto: el 19 de marzo de 1812.' : 'Es verdadero: el 19 de marzo de 1812.'}</p>
    </div>
  )
}

const TARJETAS = [
  ['¿Qué es una enzima?', 'Un catalizador biológico, casi siempre una proteína.'],
  ['¿Qué mide el pH?', 'La acidez de una disolución.'],
  ['¿Qué es la ósmosis?', 'El paso de agua a través de una membrana semipermeable.'],
]
export function Flashcard() {
  const [i, setI] = useState(0)
  const [vuelta, setVuelta] = useState(false)
  const sigue = () => { setVuelta(false); setI((i + 1) % TARJETAS.length) }
  return (
    <div className="demo">
      <button className={`tarjeta ${vuelta ? 'vuelta' : ''}`} onClick={() => setVuelta(!vuelta)} aria-label={vuelta ? `Respuesta: ${TARJETAS[i][1]}` : `Pregunta: ${TARJETAS[i][0]} Pulsa para girar`}>
        <span className="cara" aria-hidden="true">{TARJETAS[i][0]}</span>
        <span className="cara dorso" aria-hidden="true">{vuelta ? TARJETAS[i][1] : ''}</span>
      </button>
      {vuelta
        ? <div className="opciones dos"><button onClick={sigue}>Repasar</button><button onClick={sigue}>Me la sé</button></div>
        : <p className="nota centro">Pulsa la tarjeta para girarla</p>}
    </div>
  )
}

const CRITERIOS = [['Menciona la causa', /pérdida|perder|déficit|deuda|dinero|hacienda|guerra/i], ['Cita una medida', /venta|vender|expropi|subasta/i], ['Da una consecuencia', /burgues|propiet|campesin|iglesia|tierra/i]]
export function Abierta() {
  const [t, setT] = useState('')
  const [ver, setVer] = useState(false)
  return (
    <div className="demo">
      <label className="enunciado" htmlFor="abierta">Explica la desamortización de Mendizábal.</label>
      <textarea id="abierta" rows="3" value={t} placeholder="Escribe un par de frases…" onChange={(e) => { setT(e.target.value); setVer(false) }} />
      {ver
        ? <ul className="criterios" role="status">{CRITERIOS.map(([n, re]) => <li key={n} className={re.test(t) ? 'si' : ''}><Icono n={re.test(t) ? 'check' : 'cerrar'} t={16} />{n}<span className="oculto">{re.test(t) ? ': sí' : ': falta'}</span></li>)}</ul>
        : <button className="boton chico" disabled={!t.trim()} onClick={() => setVer(true)}>Corregir</button>}
    </div>
  )
}

export function Audio() {
  const [on, setOn] = useState(false)
  const [s, setS] = useState(84)
  useEffect(() => {
    if (!on) return
    const id = setInterval(() => setS((v) => (v + 1) % 480), 1000)
    return () => clearInterval(id)
  }, [on])
  return (
    <div className="demo audio">
      <button className="redondo" onClick={() => setOn(!on)} aria-label={on ? 'Pausar la demo' : 'Reproducir la demo'}><Icono n={on ? 'pausa' : 'play'} /></button>
      <div><b>Tema 4: La Revolución francesa</b>
        <div className={`ondas ${on ? 'on' : ''}`} aria-hidden="true">{Array.from({ length: 36 }, (_, i) => <i key={i} className={i / 36 < s / 480 ? 'ya' : ''} style={{ height: `${28 + 68 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6))}%`, animationDelay: `${(i % 7) * -120}ms` }} />)}</div>
        <small>{Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')} de 8:00 (demo sin sonido)</small></div>
    </div>
  )
}

export function Mapa() {
  const [ab, setAb] = useState(true)
  return (
    <div className="demo mapa">
      <button className="nodo raiz" aria-expanded={ab} onClick={() => setAb(!ab)}>Célula <Icono n={ab ? 'cerrar' : 'mas'} t={14} /></button>
      <ul className={ab ? '' : 'plegado'}>{['Membrana', 'Citoplasma', 'Núcleo'].map((n) => <li className="nodo" key={n}>{n}</li>)}</ul>
    </div>
  )
}
