// Estado de la app, guardado en localStorage de este navegador.
import { useEffect, useState, useSyncExternalStore } from 'react'
import { VACIO, hoyISO, validar } from './logica.js'

const CLAVE = 'fokus:v1'
let aviso = ''
function leer() {
  let crudo = null
  try {
    crudo = localStorage.getItem(CLAVE)
    return crudo ? validar(JSON.parse(crudo)) : VACIO
  } catch {
    // Si los datos están dañados se aparta una copia antes de que nada los pise.
    try { if (crudo) localStorage.setItem(`${CLAVE}:danado`, crudo) } catch { /* sin espacio */ }
    aviso = crudo ? 'No se han podido leer tus datos guardados. Restaura una copia desde Ajustes.' : 'Este navegador no deja guardar datos: lo que hagas se perderá al cerrar.'
    return VACIO
  }
}
let actual = { datos: leer(), aviso }
const oyentes = new Set()
const emitir = () => oyentes.forEach((f) => f())

// La nube escucha aquí los cambios hechos en este dispositivo.
let alCambiar = () => {}
export const escucharCambios = (f) => { alCambiar = f }
export const datosActuales = () => actual.datos

export function cambiar(fn) {
  const datos = structuredClone(actual.datos)
  fn(datos)
  reemplazar(datos)
}
export function reemplazar(datos) {
  guardar(datos)
  alCambiar()
}
export function guardar(datos) {
  let a = ''
  try { localStorage.setItem(CLAVE, JSON.stringify(datos)) } catch { a = 'No se ha podido guardar el último cambio. Descarga una copia desde Ajustes.' }
  actual = { datos, aviso: a }
  emitir()
}
// Otra pestaña ha guardado: se adopta lo suyo para no pisarlo.
addEventListener('storage', (e) => { if (e.key === CLAVE) { actual = { datos: leer(), aviso: '' }; emitir(); alCambiar() } })

export const useDatos = () => useSyncExternalStore((f) => { oyentes.add(f); return () => oyentes.delete(f) }, () => actual)
export const hayDatos = () => actual.datos.asignaturas.length > 0

// La fecha de hoy, al día aunque la pestaña quede abierta toda la noche.
export function useHoy() {
  const [hoy, setHoy] = useState(hoyISO)
  useEffect(() => {
    const f = () => setHoy(hoyISO())
    const id = setInterval(f, 60000)
    document.addEventListener('visibilitychange', f)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', f) }
  }, [])
  return hoy
}
export const hecho = (d, aid, tipo) => { const h = hoyISO(); d.hechas[`${h}|${aid}|${tipo}`] = true; d.dias[h] = true }
