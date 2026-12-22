import { useEffect, useRef, useState } from 'react'
import { cambiar, hecho, useDatos } from './datos.js'
import { calificar, crearTest, hoyISO, mezclar, nuevoId, pendientes } from './logica.js'
import { Icono } from './ui.jsx'

const Volver = ({ a, tid }) => <a className="volver" href={tid ? `#/tema/${a.id}/${tid}` : `#/asignatura/${a.id}`}>← {tid ? a.temas.find((t) => t.id === tid)?.nombre ?? a.nombre : a.nombre}</a>
const Barra = ({ v, de }) => <div className="progreso" role="progressbar" aria-label="Avance" aria-valuemin={0} aria-valuemax={de} aria-valuenow={v}><i style={{ transform: `scaleX(${de ? v / de : 0})` }} /></div>

// ---------- Tarjetas ----------
export function Repaso({ a, tid }) {
  const { datos } = useDatos()
  const mias = datos.tarjetas.filter((t) => t.aid === a.id && (!tid || t.tid === tid))
  const [cola, setCola] = useState(() => mezclar(pendientes(mias, a.id, hoyISO())).map((t) => t.id))
  const [total, setTotal] = useState(cola.length)
  const [libre, setLibre] = useState(false)
  const [vuelta, setVuelta] = useState(false)
  const [sabidas, setSabidas] = useState(0)
  const viva = cola.filter((id) => mias.some((t) => t.id === id))
  const t = mias.find((x) => x.id === viva[0])
  const nota = (n) => {
    if (!t || !vuelta) return
    const resto = viva.slice(1)
    cambiar((d) => {
      const i = d.tarjetas.findIndex((x) => x.id === t.id)
      // El repaso libre no adelanta el calendario; un fallo sí cuenta.
      if (!libre || n === 0) d.tarjetas[i] = calificar(d.tarjetas[i], n, hoyISO(), a.examen)
      d.dias[hoyISO()] = true
      if (!pendientes(d.tarjetas, a.id, hoyISO()).length) hecho(d, a.id, 'repaso')
    })
    setCola(n === 0 ? [...resto, t.id] : resto)
    if (n > 0) setSabidas((s) => s + 1)
    setVuelta(false)
  }
  const teclas = useRef()
  teclas.current = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === ' ' && !e.target.closest?.('button,a')) { e.preventDefault(); if (t) setVuelta(!vuelta) } else if (/^[1-4]$/.test(e.key)) nota(e.key - 1)
  }
  useEffect(() => { const f = (e) => teclas.current(e); addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [])
  const todas = () => { setCola(mezclar(mias).map((x) => x.id)); setTotal(mias.length); setSabidas(0); setLibre(true) }
  if (!t) return (
    <div className="vacio"><Volver a={a} tid={tid} />
      <h1>{sabidas ? 'Repaso terminado' : mias.length ? 'Estás al día' : 'Aún no hay tarjetas'}</h1>
      <p>{sabidas ? `Has repasado ${sabidas}. Las que te cuestan volverán antes.` : mias.length ? 'Hoy no toca ninguna. Si quieres, puedes darles una vuelta extra.' : 'Créalas desde los apuntes de un tema o pégalas en la pestaña Tarjetas.'}</p>
      {mias.length ? <button className="boton" onClick={todas}>Repasar todas</button> : <a className="boton" href={`#/asignatura/${a.id}`}>Ir a la asignatura</a>}</div>
  )
  return (
    <div className="sesion"><Volver a={a} tid={tid} /><Barra v={sabidas} de={total} />
      <button className={`tarjeta grande ${vuelta ? 'vuelta' : ''}`} key={`${t.id}-${t.vistas}-${sabidas}`} onClick={() => setVuelta(!vuelta)}>
        <span className="cara" aria-hidden={vuelta}>{t.frente}</span><span className="cara dorso" aria-hidden={!vuelta}>{vuelta ? t.dorso : ''}</span></button>
      {vuelta ? <div className="notas">{['No la sé', 'Difícil', 'Bien', 'Fácil'].map((n, i) => <button key={n} onClick={() => nota(i)}>{n}<kbd>{i + 1}</kbd></button>)}</div>
        : <p className="gris centro">Piensa la respuesta y pulsa la tarjeta (o espacio).</p>}
    </div>
  )
}

// ---------- Test y simulacro ----------
const TITULOS = (s, tema) => (s ? 'Simulacro' : tema ? `Test: ${tema}` : 'Test')
export function Test({ a, tid, simulacro }) {
  const { datos } = useDatos()
  const [n, setN] = useState(simulacro ? 20 : 10)
  const [min, setMin] = useState(30)
  const [qs, setQs] = useState(null)
  const [fin, setFin] = useState(0)
  const [r, setR] = useState({})
  const [i, setI] = useState(0)
  const [acabado, setAcabado] = useState(false)
  const [ahora, setAhora] = useState(Date.now())
  const [disponibles] = useState(() => crearTest(datos, a.id, { tid, max: 1e4, abiertas: !simulacro }).length)
  const empezar = (lista) => { setQs(lista ?? crearTest(datos, a.id, { tid, max: n, abiertas: !simulacro })); setR({}); setI(0); setAcabado(false); setAhora(Date.now()); setFin(Date.now() + min * 60000) }

  const bien = (q, resp) => (q.opciones ? resp === q.correcta : resp?.ok === true)
  const terminar = () => {
    if (acabado) return
    setAcabado(true)
    cambiar((d) => {
      hecho(d, a.id, simulacro ? 'simulacro' : 'test')
      // Lo fallado que viene de una tarjeta vuelve a tocar hoy.
      qs.forEach((q) => { if (q.cid && !bien(q, r[q.clave])) { const k = d.tarjetas.findIndex((t) => t.id === q.cid); if (k >= 0) d.tarjetas[k] = calificar(d.tarjetas[k], 0, hoyISO(), a.examen) } })
      if (simulacro) d.simulacros.push({ id: nuevoId(), aid: a.id, fecha: hoyISO(), nota: Math.round((qs.filter((q) => bien(q, r[q.clave])).length / qs.length) * 100) / 10 })
    })
  }
  useEffect(() => {
    if (!simulacro || !qs || acabado) return
    const id = setInterval(() => setAhora(Date.now()), 500)
    return () => clearInterval(id)
  }, [qs, acabado])
  useEffect(() => { if (simulacro && qs && !acabado && ahora >= fin) terminar() }, [ahora])

  const tema = a.temas.find((t) => t.id === tid)?.nombre
  if (!qs) return (
    <div className="vacio"><Volver a={a} tid={tid} /><h1>{TITULOS(simulacro, tema)}</h1>
      {disponibles ? <>
        <p>{simulacro ? 'Sin pistas hasta el final, con reloj y nota.' : 'Con la solución después de cada pregunta.'} Hay {disponibles === 1 ? '1 pregunta disponible' : `${disponibles} preguntas disponibles`}.</p>
        <div className="formulario fila"><label>Preguntas<select value={n} onChange={(e) => setN(+e.target.value)}>{[5, 10, 20, 40].map((x) => <option key={x}>{x}</option>)}</select></label>
          {simulacro && <label>Minutos<select value={min} onChange={(e) => setMin(+e.target.value)}>{[5, 10, 15, 30, 60, 90, 120].map((x) => <option key={x}>{x}</option>)}</select></label>}</div>
        <button className="boton" onClick={() => empezar()}>Empezar</button></>
        : <><p>Faltan preguntas. Añade algunas, o al menos tres tarjetas en la asignatura con respuestas distintas: el test se crea con ellas.</p><a className="boton" href={`#/asignatura/${a.id}`}>Ir a la asignatura</a></>}
    </div>
  )

  if (acabado) {
    const ok = qs.filter((q) => bien(q, r[q.clave])).length, fallos = qs.filter((q) => !bien(q, r[q.clave]))
    return (
      <div className="sesion"><Volver a={a} tid={tid} /><div className="resultado" role="status"><b>{(Math.round((ok / qs.length) * 100) / 10).toLocaleString('es-ES')}</b><span>sobre 10<br />{ok} de {qs.length} bien</span></div>
        {fallos.length > 0 && <><h2>Para repasar</h2><ul className="material">{fallos.map((q) => <li key={q.clave}><div><b>{q.enunciado}</b>{q.opciones && <><span className="tuya">Tu respuesta: {r[q.clave] ?? 'en blanco'}</span><span>Correcta: {q.correcta}</span></>}{q.explicacion && <small>{q.explicacion}</small>}</div></li>)}</ul></>}
        <div className="acciones">{fallos.length > 0 && !simulacro && <button className="boton chico" onClick={() => empezar(mezclar(fallos))}>Repetir los fallos</button>}<button className="boton chico claro" onClick={() => setQs(null)}>Hacer otro</button></div>
      </div>
    )
  }

  const q = qs[i], resp = r[q.clave]
  const pon = (v) => setR({ ...r, [q.clave]: v })
  const visto = !simulacro && (q.opciones ? resp !== undefined : !!resp?.ver)
  const listo = simulacro || (q.opciones ? visto : resp?.ok !== undefined)
  const s = Math.max(0, Math.ceil((fin - ahora) / 1000))
  const ultima = i === qs.length - 1
  return (
    <div className="sesion"><Volver a={a} tid={tid} />
      <div className="marcador"><span>{i + 1} de {qs.length}</span>{simulacro && <span className={s < 60 ? 'error' : ''} role="timer">{Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}</span>}</div>
      <Barra v={i + (listo && !simulacro ? 1 : 0)} de={qs.length} />
      <div className="panel pregunta" key={q.clave}><h1>{q.enunciado}</h1>
        {q.opciones ? <div className="opciones una">{q.opciones.map((o) => <button key={o} disabled={visto} aria-pressed={resp === o} className={visto ? (o === q.correcta ? 'bien' : o === resp ? 'mal' : '') : resp === o ? 'elegida' : ''} onClick={() => pon(o)}>{o}{visto && o === q.correcta && <Icono n="check" t={18} />}{visto && o === resp && o !== q.correcta && <Icono n="cerrar" t={18} />}</button>)}</div>
          : <div className="formulario"><label>Tu respuesta<textarea rows="5" readOnly={visto} value={resp?.texto ?? ''} onChange={(e) => pon({ texto: e.target.value })} /></label>
            {!visto ? <button className="boton chico" disabled={!resp?.texto?.trim()} onClick={() => pon({ ...resp, ver: true })}>Comparar</button>
              : <><p className="modelo"><b>Respuesta modelo</b>{q.explicacion}</p><div className="opciones">{[[true, 'La tenía bien'], [false, 'Me ha faltado']].map(([v, x]) => <button key={x} aria-pressed={resp.ok === v} className={resp.ok === v ? 'elegida' : ''} onClick={() => pon({ ...resp, ok: v })}>{x}</button>)}</div></>}</div>}
        {q.opciones && <p role="status" className="gris">{visto ? `${resp === q.correcta ? 'Correcto.' : `La correcta es: ${q.correcta}.`} ${q.explicacion}` : ''}</p>}
      </div>
      <div className="acciones entre">{simulacro && <button className="boton claro" disabled={i === 0} onClick={() => setI(i - 1)}>Anterior</button>}
        <button className="boton" disabled={!listo} onClick={() => (ultima ? terminar() : setI(i + 1))}>{ultima ? 'Terminar' : 'Siguiente'}</button></div>
    </div>
  )
}
