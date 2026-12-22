import { useEffect, useState } from 'react'
import * as c from './content.js'
import { Abierta, Audio, Flashcard, Mapa, Test, VF } from './Demos.jsx'
import Hero, { Buscador } from './Hero.jsx'
import { leerObjetivo } from './plan.js'
import { Aparece, Ficha, Icono, Logo, sinMovimiento, useAvance } from './ui.jsx'

function Cabecera({ bajada }) {
  const [abierto, setAbierto] = useState(false)
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && setAbierto(false)
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [])
  const enlaces = c.nav.map(([t, h]) => <a key={h} href={h} onClick={() => setAbierto(false)}>{t}</a>)
  return (
    <header className={`cabecera ${bajada ? 'acoplada' : ''}`}>
      <div className="barra">
        <Logo />
        <nav className="enlaces" aria-label="Principal">{enlaces}</nav>
        <a className="boton chico" href="#objetivo">Crear mi plan</a>
        <button className="hamburguesa" aria-label={abierto ? 'Cerrar menú' : 'Abrir menú'} aria-expanded={abierto} onClick={() => setAbierto(!abierto)}><Icono n={abierto ? 'cerrar' : 'menu'} t={24} /></button>
      </div>
      {abierto && <nav className="menu" aria-label="Menú móvil">{enlaces}</nav>}
    </header>
  )
}

function Manifiesto() {
  const [ref, p] = useAvance((r, h) => (h * 0.85 - r.top) / (r.height + h * 0.3))
  const total = c.manifiesto.flat().join(' ').split(' ').length
  let n = 0
  return (
    <section className="manifiesto" ref={ref}>
      {c.manifiesto.map((partes) => (
        <p key={partes[0]}>
          {partes.map((frase, j) => frase.split(' ').map((w) => {
            const i = n++
            return <span key={i} className={j < 2 ? 'fuerte' : ''} style={{ opacity: Math.min(1, Math.max(0.16, p * (total + 6) - i)) }}>{w} </span>
          }))}
        </p>
      ))}
    </section>
  )
}

const suave = (x) => x * x * (3 - 2 * x)
function Carpeta() {
  const [ref, p] = useAvance((r, h) => -r.top / (r.height - h))
  const n = c.herramientas.length
  const dentro = c.herramientas.filter((_, i) => p * 1.25 > (i + 1) / n).length
  return (
    <section className="caida" ref={ref} id="como-funciona">
      <div className="fijo">
        <h2>Todo lo de una asignatura, <em>en su carpeta</em></h2>
        <div className="pista">
          {c.herramientas.map((h, i) => {
            const k = suave(Math.min(1, Math.max(0, (p * 1.25 - i / n) * n)))
            const x = i - (n - 1) / 2
            return (
              <div className="cae" key={h} style={{ transform: `translate(calc(-50% + ${x} * (1 - ${k} * var(--junta)) * var(--paso)), calc(${k} * var(--caida))) rotate(${x * 3 * k}deg)` }}>
                <i className="hilo" style={{ opacity: 1 - k * 3 }} /><Ficha n={h} /><small style={{ opacity: 1 - k * 3 }}>{c.nombres[h]}</small>
              </div>
            )
          })}
          <div className="carpeta-fondo" />
          <div className="carpeta"><b>Biología</b><span>{dentro === 1 ? '1 herramienta' : `${dentro} herramientas`}</span></div>
        </div>
      </div>
    </section>
  )
}

const Bloque = ({ n, titulo, texto, ancho, children }) => (
  <Aparece className={`bloque ${ancho ? 'ancho' : ''}`}>
    <div className="lienzo">{children}</div>
    <div className="pie-bloque"><Ficha n={n} /><div><h3>{titulo}</h3><p>{texto}</p></div></div>
  </Aparece>
)

function Precios() {
  const [anual, setAnual] = useState(true)
  return (
    <section className="seccion" id="precios">
      <Aparece className="titular"><h2>Empieza gratis, <em>amplía si te hace falta</em></h2>
        <div className="pestanas" role="group" aria-label="Forma de pago"><button aria-pressed={!anual} onClick={() => setAnual(false)}>Mensual</button><button aria-pressed={anual} onClick={() => setAnual(true)}>Anual</button></div>
      </Aparece>
      <div className="planes">
        {c.planes.map((p) => (
          <article key={p.nombre} className={p.destacado ? 'destacado' : ''}>
            <h3>{p.nombre}</h3><p>{p.texto}</p>
            <p className="precio"><b>{anual ? p.anual : p.mes} €</b> al mes</p>
            <small>{p.mes === 0 ? 'Sin tarjeta' : anual ? `${p.anual * 12} € en un pago al año` : 'Se cobra cada mes'}</small>
            <a className={`boton ${p.destacado ? '' : 'claro'}`} href="#objetivo">Probar con mi examen</a>
            <ul>{p.incluye.map((x) => <li key={x}><Icono n="check" t={18} />{x}</li>)}</ul>
          </article>
        ))}
      </div>
      {c.avisoPrecios && <p className="aviso">{c.avisoPrecios}</p>}
    </section>
  )
}

export default function App() {
  const [bajada, setBajada] = useState(false)
  const [lejos, setLejos] = useState(false)
  const [objetivo, setObjetivo] = useState(leerObjetivo(c.hero.ejemplos[0]))
  const [creado, setCreado] = useState(0)
  useEffect(() => {
    const f = () => {
      setBajada(scrollY > 40)
      setLejos(scrollY > innerHeight && scrollY + innerHeight < document.documentElement.scrollHeight - 700)
    }
    f()
    addEventListener('scroll', f, { passive: true })
    return () => removeEventListener('scroll', f)
  }, [])
  const crear = (texto) => {
    setObjetivo(leerObjetivo(texto))
    setCreado((n) => n + 1)
    document.activeElement?.blur()
    scrollTo({ top: 0, behavior: sinMovimiento() ? 'auto' : 'smooth' })
  }
  return (
    <>
      <a className="saltar" href="#contenido">Saltar al contenido</a>
      <Cabecera bajada={bajada} />
      <main id="contenido">
        <div className="hoja">
          <Hero objetivo={objetivo} onCrear={crear} creado={creado} />
          <div className="cinta"><b>Sirve para</b><div className="ventana"><ul>{[...c.materias, ...c.materias].map((m, i) => <li key={i} aria-hidden={i >= c.materias.length}>{m}</li>)}</ul></div></div>
        </div>
        <Manifiesto />
        <Carpeta />
        <section className="seccion">
          <Aparece className="titular"><h2>Entra tu caos, <em>sale un plan</em></h2></Aparece>
          <div className="flujo">
            <ul>{c.entradas.map(([a, b], i) => <li key={a}><Aparece retraso={i * 60}><small>{a}</small><b>{b}</b></Aparece></li>)}</ul>
            <div className="nucleo" aria-hidden="true">
              <svg viewBox="0 0 300 300" preserveAspectRatio="none">{[38, 112, 188, 262].map((y) => <path key={y} d={`M0 ${y}C90 ${y} 70 150 150 150`} />)}{[50, 150, 250].map((y) => <path key={y} d={`M150 150C230 150 210 ${y} 300 ${y}`} />)}</svg>
              <span><Icono n="simulacro" t={54} /></span>
            </div>
            <ul className="sale">{c.salidas.map(([a, b], i) => <li key={a}><Aparece retraso={200 + i * 60}><b>{a}</b><small>{b}</small></Aparece></li>)}</ul>
          </div>
        </section>
        <section className="seccion" id="herramientas">
          <Aparece className="titular"><h2>Pruébalas <em>aquí mismo</em></h2><p>Son demos de verdad: responde, gira y escribe.</p></Aparece>
          <div className="rejilla">
            <Bloque n="test" titulo="Tests" texto="Descubre lo que no sabes antes del examen." ancho><Test /></Bloque>
            <Bloque n="vf" titulo="Verdadero o falso" texto="Dos minutos para pillar los matices."><VF /></Bloque>
            <Bloque n="flashcards" titulo="Flashcards" texto="Las que fallas vuelven antes."><Flashcard /></Bloque>
            <Bloque n="abiertas" titulo="Preguntas abiertas" texto="Escribe como en el examen y mira qué te falta." ancho><Abierta /></Bloque>
            <Bloque n="audio" titulo="Audio" texto="Tu temario, para cuando no puedes leer." ancho><Audio /></Bloque>
            <Bloque n="mapas" titulo="Mapas" texto="Cómo encaja todo, de un vistazo."><Mapa /></Bloque>
          </div>
        </section>
        <Precios />
        <section className="seccion estrecha" id="preguntas">
          <Aparece className="titular"><h2>Lo que <em>suelen preguntar</em></h2></Aparece>
          {c.preguntas.map(([q, a]) => <details key={q}><summary>{q}<Icono n="mas" /></summary><p>{a}</p></details>)}
        </section>
      </main>
      <footer>
        <p className="lema">El examen tiene fecha.<br />Tu plan, también.</p>
        <a className="boton" href="#objetivo">Crear mi plan</a>
        <div className="base"><Logo /><nav aria-label="Pie">{c.nav.map(([t, h]) => <a key={h} href={h}>{t}</a>)}</nav><small>© {new Date().getFullYear()} Fokus</small></div>
      </footer>
      <div className={`muelle ${lejos ? 'on' : ''}`} inert={!lejos}><Buscador id="objetivo-flotante" flotante onCrear={crear} /></div>
    </>
  )
}
