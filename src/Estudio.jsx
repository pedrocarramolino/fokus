import { useEffect, useRef, useState } from 'react'
import { cambiar, reemplazar, useDatos, useHoy } from './datos.js'
import Cuenta, { EstadoNube } from './Cuenta.jsx'
import { VACIO, calendario, esFecha, faltan, hoyISO, leerMaterial, marca, nuevaTarjeta, nuevoId, pendientes, racha, ramas, sumar, tarjetasDeApuntes, validar } from './logica.js'
import Podcast from './Podcast.jsx'
import { Repaso, Test } from './Sesion.jsx'
import Subir, { MAX_APUNTES } from './Subir.jsx'
import { Ficha, Icono, Logo } from './ui.jsx'

const fecha = (iso, op = { weekday: 'long', day: 'numeric', month: 'long' }) => new Date(`${iso}T12:00`).toLocaleDateString('es-ES', op)
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`
const cuenta = (hoy, examen) => { const n = faltan(hoy, examen); return n < 0 ? 'Examen pasado' : n === 0 ? 'Es hoy' : n === 1 ? 'Es mañana' : `Quedan ${n} días` }
const ir = (h) => { location.hash = h }

export default function Estudio({ ruta }) {
  const { datos, aviso } = useDatos()
  const hoy = useHoy()
  const [vista, id, tid] = ruta
  const a = datos.asignaturas.find((x) => x.id === id)
  const clave = ruta.join('/')
  let pagina
  if (vista === 'nueva') pagina = <Nueva hoy={hoy} />
  else if (vista === 'ajustes') pagina = <Ajustes datos={datos} />
  else if (a && vista === 'asignatura') pagina = <Asignatura key={a.id} a={a} datos={datos} hoy={hoy} />
  else if (a && vista === 'tema' && a.temas.some((t) => t.id === tid)) pagina = <Tema key={tid} a={a} t={a.temas.find((t) => t.id === tid)} datos={datos} hoy={hoy} />
  else if (a && vista === 'repaso') pagina = <Repaso key={clave} a={a} tid={tid} />
  else if (a && (vista === 'test' || vista === 'simulacro')) pagina = <Test key={clave} a={a} tid={tid} simulacro={vista === 'simulacro'} />
  else if (a && vista === 'podcast') pagina = <Podcast key={clave} a={a} tid={tid} />
  else pagina = <Hoy datos={datos} hoy={hoy} />
  return (
    <div className="app">
      <header className="tope">
        <Logo a="#/hoy" />
        <nav aria-label="Principal"><a href="#/hoy" aria-current={vista === 'hoy' ? 'page' : undefined}>Hoy</a><a href="#/ajustes" aria-current={vista === 'ajustes' ? 'page' : undefined}>Ajustes</a></nav>
        <EstadoNube />
        <a className="boton chico" href="#/nueva" aria-label="Nueva asignatura">Nueva<span className="ancho-si"> asignatura</span></a>
      </header>
      {aviso && <p className="alerta" role="alert">{aviso}</p>}
      <main>{pagina}</main>
    </div>
  )
}

// ---------- Hoy ----------
function verTarea(tarea, a, datos, hoy) {
  const tema = a.temas.find((t) => t.id === tarea.tid)
  const hecha = (k) => !!datos.hechas[`${hoy}|${a.id}|${k}`]
  switch (tarea.tipo) {
    case 'tema': return { icono: 'apuntes', titulo: `Estudia «${tema.nombre}»`, enlace: `#/tema/${a.id}/${tema.id}`, lista: tema.visto === hoy }
    case 'repaso': return { icono: 'flashcards', titulo: `Repasa ${plural(tarea.n, 'tarjeta', 'tarjetas')}`, enlace: `#/repaso/${a.id}` }
    case 'test': return { icono: 'test', titulo: `Test de «${tema.nombre}»`, enlace: `#/test/${a.id}/${tema.id}`, lista: hecha('test') }
    case 'simulacro': return { icono: 'simulacro', titulo: 'Haz un simulacro', enlace: `#/simulacro/${a.id}`, lista: hecha('simulacro') }
    default: return { icono: 'check', titulo: 'Examen' }
  }
}
function tareasDeHoy(a, datos, hoy) {
  const t = (calendario(a, datos.tarjetas, hoy)[0]?.tareas ?? []).map((x) => verTarea(x, a, datos, hoy))
  if (datos.hechas[`${hoy}|${a.id}|repaso`] && !pendientes(datos.tarjetas, a.id, hoy).length) t.push({ icono: 'flashcards', titulo: 'Repaso de tarjetas', enlace: `#/repaso/${a.id}`, lista: true })
  return t
}
const Tarea = ({ t }) => {
  const dentro = <><Ficha n={t.icono} /><span>{t.titulo}</span>{t.lista && <em className="hecha"><Icono n="check" t={16} />Hecho</em>}</>
  return <li className={t.lista ? 'lista' : ''}>{t.enlace ? <a href={t.enlace}>{dentro}</a> : <div>{dentro}</div>}</li>
}
const avance = (a) => (a.temas.length ? Math.round((a.temas.filter((t) => t.visto).length / a.temas.length) * 100) : 0)

function Hoy({ datos, hoy }) {
  const orden = [...datos.asignaturas].sort((x, y) => (x.examen < hoy) - (y.examen < hoy) || x.examen.localeCompare(y.examen))
  const activas = orden.filter((a) => a.examen >= hoy)
  const r = racha(datos.dias, hoy)
  const quedan = activas.flatMap((a) => tareasDeHoy(a, datos, hoy)).filter((t) => !t.lista && t.enlace).length
  if (!orden.length) return <div className="vacio"><h1>¿Qué examen tienes?</h1><p>Crea tu primera asignatura con la fecha y los temas. El plan sale solo.</p><a className="boton" href="#/nueva">Crear asignatura</a></div>
  return (
    <>
      <div className="cabeza"><div><p className="cuando">{fecha(hoy)}</p><h1>{quedan ? `Hoy tienes ${plural(quedan, 'tarea', 'tareas')}` : 'Por hoy, está todo'}</h1></div>{r > 0 && <p className="racha"><b>{r}</b> {r === 1 ? 'día seguido' : 'días seguidos'}</p>}</div>
      {activas.map((a) => {
        const tareas = tareasDeHoy(a, datos, hoy)
        return (
          <section className="panel" key={a.id}>
            <div className="panel-cab"><h2><a href={`#/asignatura/${a.id}`}>{a.nombre}</a></h2><span>{cuenta(hoy, a.examen)}</span></div>
            {tareas.length ? <ul className="tareas">{tareas.map((t, i) => <Tarea key={i} t={t} />)}</ul>
              : a.temas.length ? <p className="gris">Nada pendiente hoy.</p>
                : <p className="gris">Aún no tiene temas. <a className="subrayado" href={`#/asignatura/${a.id}`}>Añádelos</a> para ver el plan.</p>}
          </section>
        )
      })}
      <h2 className="subtit">Tus asignaturas</h2>
      <div className="carpetas">{orden.map((a) => (
        <a key={a.id} href={`#/asignatura/${a.id}`} className={a.examen < hoy ? 'pasada' : ''}><b>{a.nombre}</b><span>{cuenta(hoy, a.examen)}</span><small>{a.temas.length ? `${avance(a)} % del temario visto` : 'Sin temas'}</small></a>
      ))}</div>
    </>
  )
}

// ---------- Crear y editar ----------
const separarTemas = (s) => s.split('\n').map((x) => x.trim()).filter(Boolean)
const temaNuevo = (nombre, apuntes = '') => ({ id: nuevoId(), nombre, apuntes, visto: null })
const CORTADO = 'es muy largo y solo ha entrado una parte. Divídelo en varios temas.'

function Nueva({ hoy }) {
  const [error, setError] = useState('')
  const [subidos, setSubidos] = useState([])
  const [ocupado, setOcupado] = useState(false)
  const crear = (e) => {
    e.preventDefault()
    const f = new FormData(e.target), nombre = f.get('nombre').trim(), examen = f.get('examen')
    if (!nombre) return setError('Escribe el nombre de la asignatura.')
    if (!esFecha(examen) || examen < hoy) return setError('Elige una fecha de examen a partir de hoy.')
    const a = { id: nuevoId(), creado: marca(), nombre, examen, temas: [...separarTemas(f.get('temas')).map((n) => temaNuevo(n)), ...subidos] }
    cambiar((d) => { d.asignaturas.push(a) })
    ir(`#/asignatura/${a.id}`)
  }
  return (
    <form className="panel formulario" onSubmit={crear} noValidate>
      <h1>Nueva asignatura</h1>
      <label>Nombre<input name="nombre" maxLength={80} autoFocus autoComplete="off" /></label>
      <label>Fecha del examen<input name="examen" type="date" min={hoy} defaultValue={sumar(hoy, 14)} /></label>
      <label>Temas, uno por línea<textarea name="temas" rows="7" placeholder={'La célula\nEl metabolismo\nGenética'} /></label>
      <Subir onOcupado={setOcupado} onTexto={(nombre, texto) => { setSubidos((l) => [...l, temaNuevo(nombre, texto.slice(0, MAX_APUNTES))]); return texto.length > MAX_APUNTES ? CORTADO : '' }}>Subir apuntes</Subir>
      {subidos.length > 0 && <div><p className="gris">Cada archivo será un tema:</p><ul className="material">{subidos.map((t) => <li key={t.id}><div><b>{t.nombre}</b></div><button type="button" className="icono" aria-label={`Quitar: ${t.nombre}`} onClick={() => setSubidos((l) => l.filter((x) => x.id !== t.id))}><Icono n="cerrar" t={18} /></button></li>)}</ul></div>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="acciones"><button className="boton" disabled={ocupado}>Crear plan</button><a className="boton claro" href="#/hoy">Cancelar</a></div>
    </form>
  )
}

function Borrar({ que, onBorrar }) {
  const [seguro, setSeguro] = useState(false)
  return seguro
    ? <span className="acciones"><button type="button" className="boton chico peligro" onClick={onBorrar}>Sí, borrar {que}</button><button type="button" className="boton chico claro" onClick={() => setSeguro(false)}>No</button></span>
    : <button type="button" className="enlace rojo" onClick={() => setSeguro(true)}>Borrar {que}</button>
}

// ---------- Asignatura ----------
const PESTANAS = ['Temas', 'Plan', 'Tarjetas', 'Preguntas', 'Mapa']
function Asignatura({ a, datos, hoy }) {
  const [p, setP] = useState('Temas')
  const [editar, setEditar] = useState(false)
  const tarjetas = datos.tarjetas.filter((t) => t.aid === a.id), preguntas = datos.preguntas.filter((q) => q.aid === a.id)
  const toca = pendientes(tarjetas, a.id, hoy).length
  const notas = datos.simulacros.filter((s) => s.aid === a.id)
  const mia = (d) => d.asignaturas.find((x) => x.id === a.id)
  const guardar = (e) => {
    e.preventDefault()
    const f = new FormData(e.target), nombre = f.get('nombre').trim(), examen = f.get('examen')
    if (!nombre || !esFecha(examen)) return
    cambiar((d) => {
      Object.assign(mia(d), { nombre, examen })
      // Si el examen se adelanta, ningún repaso queda para después.
      const tope = sumar(examen, -1)
      if (tope >= hoy) d.tarjetas.forEach((t) => { if (t.aid === a.id && t.proxima > tope) t.proxima = tope })
    })
    setEditar(false)
  }
  const borrar = () => {
    cambiar((d) => {
      d.asignaturas = d.asignaturas.filter((x) => x.id !== a.id)
      for (const k of ['tarjetas', 'preguntas', 'simulacros']) d[k] = d[k].filter((x) => x.aid !== a.id)
    })
    ir('#/hoy')
  }
  return (
    <>
      <div className="cabeza"><div><p className="cuando">{cuenta(hoy, a.examen)}, {fecha(a.examen)}</p><h1>{a.nombre}</h1></div><button className="boton chico claro" aria-expanded={editar} onClick={() => setEditar(!editar)}>Editar</button></div>
      {editar && <form className="panel formulario" onSubmit={guardar}><label>Nombre<input name="nombre" required maxLength={80} defaultValue={a.nombre} /></label><label>Fecha del examen<input name="examen" type="date" required defaultValue={a.examen} /></label><div className="acciones"><button className="boton chico">Guardar</button><Borrar que="asignatura" onBorrar={borrar} /></div></form>}
      <div className="lanzadores">
        <a href={`#/repaso/${a.id}`}><Ficha n="flashcards" /><b>Repasar</b><small>{toca ? `${plural(toca, 'tarjeta', 'tarjetas')} para hoy` : 'Al día'}</small></a>
        <a href={`#/test/${a.id}`}><Ficha n="test" /><b>Test</b><small>De todo el temario</small></a>
        <a href={`#/simulacro/${a.id}`}><Ficha n="simulacro" /><b>Simulacro</b><small>{notas.length ? `Última nota: ${notas.at(-1).nota.toLocaleString('es-ES')}` : 'Con tiempo y nota'}</small></a>
        <a href={`#/podcast/${a.id}`}><Ficha n="audio" /><b>Podcast</b><small>Tus temas, a dos voces</small></a>
      </div>
      <div className="pestanas deslizable" role="group" aria-label="Secciones">{PESTANAS.map((n) => <button key={n} aria-pressed={p === n} onClick={() => setP(n)}>{n}</button>)}</div>
      <div className="panel">
        {p === 'Temas' && <Temas a={a} tarjetas={tarjetas} preguntas={preguntas} mia={mia} />}
        {p === 'Plan' && <Plan a={a} datos={datos} hoy={hoy} />}
        {p === 'Tarjetas' && <Material a={a} items={tarjetas} tipo="tarjetas" hoy={hoy} />}
        {p === 'Preguntas' && <Material a={a} items={preguntas} tipo="preguntas" hoy={hoy} />}
        {p === 'Mapa' && <Mapa a={a} />}
      </div>
    </>
  )
}

function Temas({ a, tarjetas, preguntas, mia }) {
  const [texto, setTexto] = useState('')
  const anadir = (e) => { e.preventDefault(); const n = separarTemas(texto); if (n.length) cambiar((d) => { mia(d).temas.push(...n.map((x) => temaNuevo(x))) }); setTexto('') }
  return (
    <>
      <ul className="filas">{a.temas.map((t) => {
        const n = tarjetas.filter((x) => x.tid === t.id).length, q = preguntas.filter((x) => x.tid === t.id).length
        return <li key={t.id}><a href={`#/tema/${a.id}/${t.id}`}><span className={`punto ${t.visto ? 'si' : ''}`}>{t.visto && <Icono n="check" t={14} />}</span><b>{t.nombre}</b><small>{t.visto ? 'Visto' : 'Por ver'} · {plural(n, 'tarjeta', 'tarjetas')} · {plural(q, 'pregunta', 'preguntas')}</small></a></li>
      })}</ul>
      <form className="formulario anadir" onSubmit={anadir}><label>Añadir temas, uno por línea<textarea rows="2" value={texto} onChange={(e) => setTexto(e.target.value)} /></label><button className="boton chico" disabled={!texto.trim()}>Añadir</button></form>
      <div className="anadir"><p>O sube tus apuntes y cada archivo será un tema.</p>
        <Subir onTexto={(nombre, t) => { cambiar((d) => { mia(d)?.temas.push(temaNuevo(nombre, t.slice(0, MAX_APUNTES))) }); return t.length > MAX_APUNTES ? CORTADO : '' }}>Subir archivos</Subir></div>
    </>
  )
}

function Plan({ a, datos, hoy }) {
  const dias = calendario(a, datos.tarjetas, hoy)
  if (!dias.length) return <p className="gris">El examen ya ha pasado. Cambia la fecha en «Editar» para tener un plan nuevo.</p>
  return (
    <><p className="gris">Se recalcula cada día: si te saltas algo, se reparte entre los días que quedan.</p>
      <ol className="calendario">{dias.filter((x) => x.tareas.length).map((x) => <li key={x.fecha}><b>{x.fecha === hoy ? 'Hoy' : fecha(x.fecha, { weekday: 'short', day: 'numeric', month: 'short' })}</b><ul>{x.tareas.map((t, i) => { const v = verTarea(t, a, datos, hoy); return <li key={i}><Icono n={v.icono} t={17} />{v.titulo}</li> })}</ul></li>)}</ol></>
  )
}

const NOMBRE_TIPO = { test: 'Opciones', vf: 'V/F', abierta: 'Abierta' }
function Material({ a, items, tipo, hoy, tid }) {
  if (!a.temas.length) return <p className="gris">Primero añade un tema.</p>
  const tema = Object.fromEntries(a.temas.map((t) => [t.id, t.nombre]))
  const quitar = (id) => cambiar((d) => { d[tipo] = d[tipo].filter((x) => x.id !== id) })
  return (
    <>
      <Importar a={a} tid={tid} hoy={hoy} />
      {!items.length && <p className="gris">Todavía no hay {tipo}.</p>}
      <ul className="material">{items.map((x) => (
        <li key={x.id}><div><b>{x.frente ?? x.enunciado}</b>
          <span>{tipo === 'tarjetas' ? x.dorso : x.tipo === 'test' ? x.opciones[0] : x.tipo === 'vf' ? (x.verdadero ? 'Verdadero' : 'Falso') : x.explicacion}</span>
          <small>{[tipo === 'preguntas' && NOMBRE_TIPO[x.tipo], !tid && tema[x.tid], tipo === 'tarjetas' && (x.proxima <= hoy ? 'Toca hoy' : `Vuelve el ${fecha(x.proxima, { day: 'numeric', month: 'short' })}`), x.fallos > 0 && plural(x.fallos, 'fallo', 'fallos')].filter(Boolean).join(' · ')}</small></div>
          <button className="icono" aria-label={`Borrar: ${x.frente ?? x.enunciado}`} onClick={() => quitar(x.id)}><Icono n="cerrar" t={18} /></button></li>
      ))}</ul>
    </>
  )
}

const peticion = (a, t) => `Crea material de estudio de "${a.nombre}", tema "${t.nombre}".
${t.apuntes.trim() ? `Usa solo estos apuntes:\n"""\n${t.apuntes.trim()}\n"""` : 'No tengo apuntes: usa los contenidos habituales de este tema.'}

Responde solo con líneas de estos formatos, sin numerar ni añadir nada más:
pregunta corta | respuesta corta
T: enunciado | respuesta correcta | incorrecta | incorrecta | incorrecta
V: afirmación verdadera | explicación
F: afirmación falsa | explicación
A: pregunta de desarrollo | respuesta modelo

Haz 12 tarjetas, 8 T, 4 V o F y 2 A. No uses el carácter | dentro de los textos.`

function Importar({ a, tid, hoy }) {
  const [texto, setTexto] = useState('')
  const [destino, setDestino] = useState(tid ?? a.temas[0].id)
  const [msg, setMsg] = useState('')
  const [manual, setManual] = useState(false)
  const t = a.temas.find((x) => x.id === destino) ?? a.temas[0]
  const copiar = async () => {
    try { await navigator.clipboard.writeText(peticion(a, t)); setMsg('Petición copiada. Pégala en la IA que uses y trae aquí su respuesta.') } catch { setManual(true); setMsg('Tu navegador no deja copiar solo. Copia el texto a mano.') }
  }
  const anadir = () => {
    const m = leerMaterial(texto), total = m.tarjetas.length + m.preguntas.length
    if (total) cambiar((d) => {
      d.tarjetas.push(...m.tarjetas.map((x) => nuevaTarjeta(a.id, t.id, x.frente, x.dorso, hoy)))
      d.preguntas.push(...m.preguntas.map((x) => ({ ...x, id: nuevoId(), creado: marca(), aid: a.id, tid: t.id })))
    })
    const malas = texto.split('\n').filter((_, i) => m.errores.includes(i + 1))
    setTexto(malas.join('\n'))
    setMsg(`${plural(m.tarjetas.length, 'tarjeta añadida', 'tarjetas añadidas')} y ${plural(m.preguntas.length, 'pregunta añadida', 'preguntas añadidas')}.${malas.length ? ` ${plural(malas.length, 'línea no se entiende: corrígela', 'líneas no se entienden: corrígelas')} y vuelve a añadir.` : ''}`)
  }
  return (
    <div className="formulario importar">
      {!tid && <label>Tema<select value={t.id} onChange={(e) => setDestino(e.target.value)}>{a.temas.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></label>}
      <label>Añadir tarjetas y preguntas<textarea rows="4" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={'¿Qué es la ósmosis? | El paso de agua por una membrana\nT: ¿Dónde está el ADN? | Núcleo | Ribosoma | Membrana'} /></label>
      <details className="ayuda"><summary>Formatos que entiende<Icono n="mas" t={16} /></summary><ul>
        <li><code>pregunta | respuesta</code> Tarjeta</li><li><code>T: enunciado | correcta | mala | mala</code> Test</li><li><code>V: frase | explicación</code> Verdadero</li><li><code>F: frase | explicación</code> Falso</li><li><code>A: pregunta | respuesta modelo</code> Abierta</li></ul></details>
      <div className="acciones"><button className="boton chico" disabled={!texto.trim()} onClick={anadir}>Añadir</button><button className="boton chico claro" onClick={copiar}>Copiar petición para una IA</button></div>
      {manual && <textarea readOnly rows="6" aria-label="Petición para la IA" value={peticion(a, t)} onFocus={(e) => e.target.select()} />}
      <p className="gris" role="status">{msg}</p>
    </div>
  )
}

function Mapa({ a }) {
  if (!a.temas.length) return <p className="gris">Primero añade un tema.</p>
  return (
    <><p className="gris">Las ramas salen de tus apuntes: cada línea que empieza por # o por un guion es una.</p>
      <div className="arbol"><b>{a.nombre}</b><ul>{a.temas.map((t) => { const r = ramas(t.apuntes); return <li key={t.id}>{r.length ? <details open><summary>{t.nombre}<Icono n="mas" t={16} /></summary><ul>{r.map((x, i) => <li key={i}>{x}</li>)}</ul></details> : <a href={`#/tema/${a.id}/${t.id}`}>{t.nombre}</a>}</li> })}</ul></div></>
  )
}

// ---------- Tema ----------
function Tema({ a, t, datos, hoy }) {
  const [msg, setMsg] = useState('')
  const [nombre, setNombre] = useState(t.nombre)
  const mio = (d) => d.asignaturas.find((x) => x.id === a.id).temas.find((x) => x.id === t.id)
  const tarjetas = datos.tarjetas.filter((x) => x.tid === t.id), preguntas = datos.preguntas.filter((x) => x.tid === t.id)
  const generar = () => {
    const ya = new Set(tarjetas.map((x) => x.frente.toLowerCase()))
    const n = tarjetasDeApuntes(t.apuntes).filter((x) => !ya.has(x.frente.toLowerCase()))
    if (n.length) cambiar((d) => { d.tarjetas.push(...n.map((x) => nuevaTarjeta(a.id, t.id, x.frente, x.dorso, hoy))) })
    setMsg(n.length ? `${plural(n.length, 'tarjeta creada', 'tarjetas creadas')}.` : 'No hay tarjetas nuevas que sacar. Escribe líneas como «Ósmosis: paso de agua por una membrana».')
  }
  const subido = (_, texto) => {
    let cortado = false
    cambiar((d) => {
      const x = mio(d), todo = [x.apuntes.trim(), texto].filter(Boolean).join('\n\n')
      cortado = todo.length > MAX_APUNTES
      x.apuntes = todo.slice(0, MAX_APUNTES)
    })
    return cortado ? CORTADO : ''
  }
  const visto = () => cambiar((d) => { const x = mio(d); x.visto = x.visto ? null : hoy; if (x.visto) d.dias[hoy] = true })
  const borrar = () => {
    cambiar((d) => { const s = d.asignaturas.find((x) => x.id === a.id); s.temas = s.temas.filter((x) => x.id !== t.id); for (const k of ['tarjetas', 'preguntas']) d[k] = d[k].filter((x) => x.tid !== t.id) })
    ir(`#/asignatura/${a.id}`)
  }
  return (
    <>
      <a className="volver" href={`#/asignatura/${a.id}`}>← {a.nombre}</a>
      <div className="cabeza"><h1><label className="oculto" htmlFor="tema">Nombre del tema</label><input id="tema" className="titulo" value={nombre} maxLength={120} onChange={(e) => { setNombre(e.target.value); const v = e.target.value.trim(); if (v) cambiar((d) => { mio(d).nombre = v }) }} onBlur={() => setNombre(t.nombre)} /></h1>
        <button className={`boton chico ${t.visto ? 'claro' : ''}`} onClick={visto}>{t.visto ? 'Marcar como por ver' : 'Ya lo he estudiado'}</button></div>
      <div className="panel formulario">
        <label>Apuntes<textarea className="apuntes" rows="14" maxLength={MAX_APUNTES} value={t.apuntes} placeholder={'# La membrana\nPega aquí tus apuntes.\n- Ósmosis: paso de agua por una membrana'} onChange={(e) => { const v = e.target.value; cambiar((d) => { mio(d).apuntes = v }) }} /></label>
        <Subir onTexto={subido}>Subir archivos</Subir>
        <div className="acciones"><button className="boton chico" disabled={!t.apuntes.trim()} onClick={generar}>Crear tarjetas de los apuntes</button><Escuchar texto={t.apuntes} /></div>
        <p className="gris" role="status">{msg || 'Se guarda solo. Cada línea «término: definición» puede ser una tarjeta.'}</p>
      </div>
      <div className="acciones suelto"><a className="boton chico claro" href={`#/repaso/${a.id}/${t.id}`}>Repasar este tema</a><a className="boton chico claro" href={`#/test/${a.id}/${t.id}`}>Test de este tema</a><a className="boton chico claro" href={`#/podcast/${a.id}/${t.id}`}>Podcast de este tema</a></div>
      <section className="panel"><h2>Tarjetas y preguntas</h2><Material a={a} tid={t.id} items={tarjetas} tipo="tarjetas" hoy={hoy} />
        {preguntas.length > 0 && <Lista preguntas={preguntas} />}</section>
      <Borrar que="tema" onBorrar={borrar} />
    </>
  )
}
const Lista = ({ preguntas }) => (
  <ul className="material">{preguntas.map((q) => <li key={q.id}><div><b>{q.enunciado}</b><small>{NOMBRE_TIPO[q.tipo]}</small></div><button className="icono" aria-label={`Borrar: ${q.enunciado}`} onClick={() => cambiar((d) => { d.preguntas = d.preguntas.filter((x) => x.id !== q.id) })}><Icono n="cerrar" t={18} /></button></li>)}</ul>
)

// Lee los apuntes con la voz del propio dispositivo, frase a frase.
function Escuchar({ texto }) {
  const [on, setOn] = useState(false)
  const [vel, setVel] = useState(1)
  const [fallo, setFallo] = useState(false)
  const turno = useRef(0), pos = useRef(0)
  const voz = window.speechSynthesis
  const parar = () => { turno.current++; voz?.cancel(); setOn(false) }
  useEffect(() => () => { turno.current++; voz?.cancel() }, [])
  if (!voz) return null
  const leer = (velocidad, desde) => {
    const mio = ++turno.current
    voz.cancel()
    const frases = texto.replace(/^[\s#*•-]+/gm, '').match(/[^.!?\n]+[.!?]*/g)?.map((s) => s.trim()).filter(Boolean) ?? []
    pos.current = desde < frases.length ? desde : 0
    setOn(true); setFallo(false)
    const sigue = () => {
      if (mio !== turno.current) return
      if (pos.current >= frases.length) { pos.current = 0; return setOn(false) }
      const u = new SpeechSynthesisUtterance(frases[pos.current])
      u.lang = 'es-ES'; u.rate = velocidad
      u.onend = () => { if (mio === turno.current) { pos.current++; sigue() } }
      u.onerror = () => { if (mio === turno.current) { setOn(false); setFallo(true) } }
      voz.speak(u)
    }
    sigue()
  }
  const cambiarVel = () => { const v = { 1: 1.25, 1.25: 1.5, 1.5: 1 }[vel]; setVel(v); if (on) leer(v, pos.current) }
  return <><button className="boton chico claro" disabled={!texto.trim()} onClick={() => (on ? parar() : leer(vel, pos.current))}><Icono n={on ? 'pausa' : 'play'} t={18} />{on ? 'Pausar' : 'Escuchar'}</button>
    <button className="boton chico claro" aria-label={`Velocidad ${vel}`} onClick={cambiarVel}>{String(vel).replace('.', ',')}×</button>{fallo && <span className="error" role="alert">Este dispositivo no tiene voz disponible.</span>}</>
}

// ---------- Ajustes ----------
function Ajustes({ datos }) {
  const [msg, setMsg] = useState('')
  const [copia, setCopia] = useState(null)
  const descargar = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' }))
    Object.assign(document.createElement('a'), { href: url, download: `fokus-${hoyISO()}.json` }).click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const abrir = async (e) => {
    const f = e.target.files[0]; e.target.value = ''
    if (!f) return
    try { setCopia(validar(JSON.parse(await f.text()))); setMsg('') } catch { setCopia(null); setMsg('Ese archivo no es una copia de Fokus.') }
  }
  return (
    <>
      <div className="cabeza"><h1>Ajustes</h1></div>
      <Cuenta />
      <section className="panel formulario"><h2>Copia de seguridad</h2>
        <p>Un archivo con todo lo tuyo, para guardarlo donde quieras.</p>
        <div className="acciones"><button className="boton chico" onClick={descargar}>Descargar copia</button><label className="boton chico claro archivo">Restaurar copia<input type="file" accept=".json,application/json" onChange={abrir} /></label></div>
        {copia && <div className="alerta"><p>La copia tiene {plural(copia.asignaturas.length, 'asignatura', 'asignaturas')} y {plural(copia.tarjetas.length, 'tarjeta', 'tarjetas')}. Sustituirá todo lo que tienes ahora.</p><div className="acciones"><button className="boton chico" onClick={() => { reemplazar(copia); setCopia(null); setMsg('Copia restaurada.') }}>Sustituir</button><button className="boton chico claro" onClick={() => setCopia(null)}>Cancelar</button></div></div>}
        <p role="status">{msg}</p></section>
      <section className="panel formulario"><h2>Empezar de cero</h2><p>Borra todas las asignaturas, tarjetas y resultados. Si has entrado con tu cuenta, también en la nube.</p><div><Borrar que="todo" onBorrar={() => { reemplazar(VACIO); ir('#/hoy') }} /></div></section>
      <p><a className="subrayado" href="#inicio">Ver la portada</a></p>
    </>
  )
}
