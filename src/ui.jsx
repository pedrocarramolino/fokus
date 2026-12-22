import { useEffect, useRef, useState } from 'react'

export const sinMovimiento = () => matchMedia('(prefers-reduced-motion: reduce)').matches

const TRAZOS = {
  test: 'M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M12 6h8M12 12h8M12 18h8',
  flashcards: 'M7 8h13v11H7zM4 15V5h12',
  vf: 'M3 12l3 3 5-6M15 9l6 6M21 9l-6 6',
  abiertas: 'M4 20l1-4L16 5l3 3L8 19zM13 20h7',
  apuntes: 'M6 3h9l4 4v14H6zM9 11h7M9 15h7',
  mapas: 'M9 12h3M12 6v12M12 6h3M12 18h3M3 9h6v6H3zM15 3h6v6h-6zM15 15h6v6h-6z',
  audio: 'M4 10v4M8 6v12M12 9v6M16 4v16M20 10v4',
  simulacro: 'M12 8v5l3 2M9 2h6M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16z',
  flecha: 'M12 19V5M6 11l6-6 6 6',
  mas: 'M12 5v14M5 12h14',
  menu: 'M4 8h16M4 16h16',
  cerrar: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12l5 5L20 7',
  play: 'M8 5l11 7-11 7z',
  atras: 'M18 6l-8 6 8 6zM6 6v12',
  adelante: 'M6 6l8 6-8 6zM18 6v12',
  pausa: 'M8 5v14M16 5v14',
}
export const Icono = ({ n, t = 20 }) => (
  <svg width={t} height={t} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={TRAZOS[n]} /></svg>
)
export const Ficha = ({ n }) => <span className="ficha"><Icono n={n} t={26} /></span>

export const Logo = ({ a = '#inicio' }) => (
  <a className="logo" href={a} aria-label="Fokus, inicio">
    <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true"><path d="M4 12V8a4 4 0 0 1 4-4h4M20 4h4a4 4 0 0 1 4 4v4M28 20v4a4 4 0 0 1-4 4h-4M12 28H8a4 4 0 0 1-4-4v-4" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" /><circle cx="16" cy="16" r="5" fill="#1554f0" /></svg>
    fokus
  </a>
)

// Avance (0 a 1) del scroll dentro de un elemento.
export function useAvance(calcular) {
  const ref = useRef(null)
  const [p, setP] = useState(0)
  useEffect(() => {
    let id = 0
    const medir = () => {
      id = 0
      if (ref.current) setP(Math.min(1, Math.max(0, calcular(ref.current.getBoundingClientRect(), innerHeight))))
    }
    const pedir = () => { id ||= requestAnimationFrame(medir) }
    medir()
    addEventListener('scroll', pedir, { passive: true })
    addEventListener('resize', pedir)
    return () => { cancelAnimationFrame(id); removeEventListener('scroll', pedir); removeEventListener('resize', pedir) }
  }, [])
  return [ref, p]
}

export function Aparece({ children, className = '', retraso = 0 }) {
  const ref = useRef(null)
  const [visto, setVisto] = useState(false)
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisto(true); o.disconnect() } }, { rootMargin: '0px 0px -8% 0px' })
    o.observe(ref.current)
    return () => o.disconnect()
  }, [])
  return <div ref={ref} className={`aparece ${visto ? 'visto' : ''} ${className}`} style={{ transitionDelay: `${retraso}ms` }}>{children}</div>
}
