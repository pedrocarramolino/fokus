import { useEffect, useMemo, useRef, useState } from 'react'
import { cambiar, useDatos } from './datos.js'
import { crearGuion, leerGuion, minutos, partirFrases } from './logica.js'
import { Icono } from './ui.jsx'

const MAX_GUION = 100000
const voz = window.speechSynthesis
const leer = (k) => { try { return JSON.parse(localStorage.getItem(k)) ?? {} } catch { return {} } }
const anotar = (k, x) => { try { localStorage.setItem(k, JSON.stringify({ ...leer(k), ...x })) } catch { /* sin sitio: solo se pierde el punto de escucha */ } }
const VOCES = 'fokus:voces', PUNTO = 'fokus:podcast'

// Las voces en español del dispositivo, primero las más naturales.
function useVoces() {
  const [voces, setVoces] = useState([])
  useEffect(() => {
    if (!voz) return
    const mirar = () => {
      const valor = (v) => (/natural|neural|premium|enhanced|mejorada|google/i.test(v.name) ? 2 : 0) + (/^es[-_]ES/i.test(v.lang) ? 1 : 0)
      setVoces((voz.getVoices?.() ?? []).filter((v) => /^es/i.test(v.lang)).sort((x, y) => valor(y) - valor(x)))
    }
    mirar()
    voz.addEventListener?.('voiceschanged', mirar)
    return () => voz.removeEventListener?.('voiceschanged', mirar)
  }, [])
  return voces
}

const peticion = (a, t) => `Escribe el guion de un podcast de estudio en español sobre "${a.nombre}", tema "${t.nombre}".
${t.apuntes.trim() ? `Usa solo estos apuntes:\n"""\n${t.apuntes.trim()}\n"""` : 'No tengo apuntes: usa los contenidos habituales de este tema.'}

Son dos personas: A pregunta y resume; B explica con palabras sencillas y ejemplos. Que suene a conversación real y dure unos 10 minutos. Termina con 5 preguntas de repaso y sus respuestas.
Responde solo con líneas que empiecen por "A: " o "B: ", sin títulos, sin acotaciones y sin nada más.`

export default function Podcast({ a, tid }) {
  const { datos } = useDatos()
  const [corto, setCorto] = useState(false)
  const tema = a.temas.find((t) => t.id === tid)
  const deTema = (t) => (t.guion ? leerGuion(t.guion) : crearGuion(a, t, datos.tarjetas.filter((c) => c.tid === t.id), corto))
  // Solo se rehace si cambia el texto: marcar algo en otro dispositivo no corta la voz.
  const temas = tema ? [tema] : a.temas
  const huella = JSON.stringify([corto, temas.map((t) => [t.nombre, t.guion || t.apuntes, t.guion ? 0 : datos.tarjetas.filter((c) => c.tid === t.id).map((c) => [c.frente, c.dorso])])])
  const guion = useMemo(() => temas.flatMap(deTema), [huella])
  return (
    <>
      <a className="volver" href={tema ? `#/tema/${a.id}/${tema.id}` : `#/asignatura/${a.id}`}>← {tema ? tema.nombre : a.nombre}</a>
      <div className="cabeza"><div><p className="cuando">Podcast de {a.nombre}</p><h1>{tema ? tema.nombre : 'Todos los temas'}</h1></div></div>
      {a.temas.length > 0 && <nav className="pestanas deslizable" aria-label="Episodios">{[null, ...a.temas].map((t) => <a key={t?.id ?? 'todos'} href={`#/podcast/${a.id}${t ? `/${t.id}` : ''}`} aria-current={(t?.id ?? null) === (tema?.id ?? null) ? 'page' : undefined}>{t ? t.nombre : 'Todos'}</a>)}</nav>}
      {guion.length ? <Reproductor key={huella} clave={`${tema?.id ?? a.id}${corto ? '-corto' : ''}`} guion={guion} />
        : <div className="panel"><p>Aún no hay nada que contar. Añade apuntes o tarjetas {tema ? 'a este tema' : 'a algún tema'} y el episodio sale solo.</p><p><a className="subrayado" href={tema ? `#/tema/${a.id}/${tema.id}` : `#/asignatura/${a.id}`}>Añadir apuntes</a></p></div>}
      {guion.length > 0 && temas.some((t) => !t.guion) && <label className="interruptor"><input type="checkbox" checked={corto} onChange={(e) => setCorto(e.target.checked)} /> Versión corta: solo títulos, definiciones y preguntas</label>}
      {tema && <Guion key={tema.id} a={a} t={tema} />}
    </>
  )
}

function Reproductor({ clave, guion }) {
  const voces = useVoces()
  const [elegidas, setElegidas] = useState(() => leer(VOCES))
  const [linea, setLinea] = useState(() => { const n = leer(PUNTO)[clave]; return Number.isInteger(n) && n > 0 && n < guion.length ? n : 0 })
  const [on, setOn] = useState(false)
  const [vel, setVel] = useState(1)
  const [fallo, setFallo] = useState('')
  const turno = useRef(0), espera = useRef(0), bloqueo = useRef(null), lista = useRef(null)
  const una = voces.find((v) => v.voiceURI === elegidas.A) ?? voces[0]
  const otra = voces.find((v) => v.voiceURI === elegidas.B) ?? voces.find((v) => v !== una && v.lang === una?.lang) ?? voces.find((v) => v !== una) ?? una
  const callar = () => { turno.current++; clearTimeout(espera.current); voz?.cancel() }
  const soltar = () => { bloqueo.current?.release?.().catch(() => {}); bloqueo.current = null }
  useEffect(() => () => { callar(); soltar() }, [])
  useEffect(() => {
    if (!on) return
    const c = lista.current, x = c?.children[linea]
    if (x) c.scrollTo({ top: x.offsetTop - c.offsetTop - c.clientHeight / 3, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [linea, on])

  const sonar = (desde, op = {}) => {
    const { v = vel, A = una, B = otra } = op
    callar()
    const mio = turno.current
    let i = desde, k = 0, frases = partirFrases(guion[i].t)
    setOn(true); setFallo('')
    const fin = () => { setOn(false); soltar() }
    const poner = (n) => { i = n; k = 0; setLinea(n); anotar(PUNTO, { [clave]: n }) }
    const sigue = () => {
      if (mio !== turno.current) return
      if (k >= frases.length) {
        const pausa = guion[i].pausa ?? 0.25
        if (i + 1 >= guion.length) { poner(0); return fin() }
        espera.current = setTimeout(() => { if (mio !== turno.current) return; poner(i + 1); frases = partirFrases(guion[i].t); sigue() }, pausa * 1000)
        return
      }
      const quien = guion[i].v, u = new SpeechSynthesisUtterance(frases[k])
      const suya = quien === 'A' ? A : B
      if (suya) u.voice = suya
      u.lang = suya?.lang ?? 'es-ES'; u.rate = v
      // Con una sola voz, el tono distingue a quien habla.
      u.pitch = A === B ? (quien === 'A' ? 1.2 : 0.85) : 1
      u.onend = () => { if (mio === turno.current) { k++; sigue() } }
      u.onerror = () => { if (mio === turno.current) { fin(); setFallo('No se ha podido reproducir la voz. Prueba con otra en «Voces» o en otro navegador.') } }
      voz.speak(u)
    }
    poner(desde); sigue()
    if (!bloqueo.current) navigator.wakeLock?.request('screen').then((b) => { if (mio === turno.current) bloqueo.current = b; else b.release() }, () => {})
  }
  const parar = () => { callar(); soltar(); setOn(false) }
  const saltar = (n) => { const d = Math.min(guion.length - 1, Math.max(0, n)); if (on) sonar(d); else { setLinea(d); anotar(PUNTO, { [clave]: d }) } }
  const elegir = (quien, uri) => {
    const n = { ...elegidas, [quien]: uri }; setElegidas(n); anotar(VOCES, { [quien]: uri })
    if (on) sonar(linea, { [quien]: voces.find((x) => x.voiceURI === uri) })
  }
  const cambiarVel = () => { const v = { 1: 1.25, 1.25: 1.5, 1.5: 1 }[vel]; setVel(v); if (on) sonar(linea, { v }) }
  if (!voz) return <p className="alerta" role="alert">Este navegador no tiene voz. Ábrelo en Chrome, Edge o Safari.</p>
  return (
    <section className="panel podcast">
      <div className="mandos">
        <button className="icono" aria-label="Anterior" onClick={() => saltar(linea - 1)}><Icono n="atras" /></button>
        <button className="redondo" aria-label={on ? 'Pausar' : 'Reproducir'} onClick={() => (on ? parar() : sonar(linea))}><Icono n={on ? 'pausa' : 'play'} t={26} /></button>
        <button className="icono" aria-label="Siguiente" onClick={() => saltar(linea + 1)}><Icono n="adelante" /></button>
        <div className="donde"><input type="range" aria-label="Punto del episodio" aria-valuetext={`Frase ${linea + 1} de ${guion.length}`} min={0} max={guion.length - 1} value={linea} onChange={(e) => saltar(Number(e.target.value))} /><small>Unos {Math.max(1, Math.round(minutos(guion.slice(linea)) / vel))} min por delante</small></div>
        <button className="boton chico claro" aria-label={`Velocidad ${vel}`} onClick={cambiarVel}>{String(vel).replace('.', ',')}×</button>
      </div>
      {fallo && <p className="error" role="alert">{fallo}</p>}
      <ol className="guion" ref={lista} tabIndex={0} aria-label="Guion">{guion.map((l, i) => <li key={i}><button className={`${l.v === 'B' ? 'b' : ''} ${i === linea ? 'ahora' : ''}`} aria-current={i === linea || undefined} onClick={() => sonar(i)}>{l.t}</button></li>)}</ol>
      <details className="ayuda"><summary>Voces<Icono n="mas" t={16} /></summary><div className="formulario">
        {voces.length ? [['A', 'Quien pregunta', una], ['B', 'Quien explica', otra]].map(([q, n, x]) => <label key={q}>{n}<select value={x?.voiceURI} onChange={(e) => elegir(q, e.target.value)}>{voces.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>)}</select></label>) : <p className="gris">Este dispositivo no muestra voces en español. Se usará la que tenga por defecto.</p>}
        <p className="gris">Las voces son las de tu dispositivo. En un ordenador, Microsoft Edge suele tener las más naturales.</p></div></details>
      <p className="gris">Deja la pantalla encendida: muchos móviles paran la voz al bloquearse.</p>
    </section>
  )
}

function Guion({ a, t }) {
  const [texto, setTexto] = useState('')
  const [msg, setMsg] = useState('')
  const [manual, setManual] = useState(false)
  const poner = (g) => cambiar((d) => { const x = d.asignaturas.find((y) => y.id === a.id)?.temas.find((y) => y.id === t.id); if (x) x.guion = g })
  const copiar = async () => {
    try { await navigator.clipboard.writeText(peticion(a, t)); setMsg('Petición copiada. Pégala en la IA que uses y trae aquí su respuesta.') } catch { setManual(true); setMsg('Tu navegador no deja copiar solo. Copia el texto a mano.') }
  }
  const usar = () => {
    if (texto.length > MAX_GUION) return setMsg('El guion es demasiado largo.')
    if (leerGuion(texto).length < 2) return setMsg('No encuentro el diálogo. Cada línea tiene que empezar por «A:» o «B:».')
    poner(texto); setTexto(''); setMsg('Guion guardado. Ya puedes escucharlo.')
  }
  return (
    <section className="panel formulario"><h2>Que suene más a conversación</h2>
      {t.guion ? <><p>Este episodio usa tu propio guion.</p><div><button className="boton chico claro" onClick={() => { poner(''); setMsg('Has vuelto al guion automático.') }}>Volver al automático</button></div></>
        : <><p>El guion automático sale de tus apuntes tal cual. Una IA puede convertirlos en una charla: copia la petición, pégala en la que uses y trae su respuesta.</p>
          <div className="acciones"><button className="boton chico claro" onClick={copiar}>Copiar petición para una IA</button></div>
          {manual && <textarea readOnly rows="6" aria-label="Petición para la IA" value={peticion(a, t)} onFocus={(e) => e.target.select()} />}
          <label>Guion de la IA<textarea rows="4" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={'A: ¿Qué es la ósmosis?\nB: Imagina una bolsita de té…'} /></label>
          <div><button className="boton chico" disabled={!texto.trim()} onClick={usar}>Usar este guion</button></div></>}
      <p className="gris" role="status">{msg}</p></section>
  )
}
