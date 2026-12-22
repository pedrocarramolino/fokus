// Sincroniza los datos con Firestore. Sin configuración o sin cuenta, la app sigue en local.
import { useSyncExternalStore } from 'react'
import propia from './firebase-config.js'
import { datosActuales, escucharCambios, guardar } from './datos.js'
import { VACIO, aplanar, diferencias, fundir, juntar } from './logica.js'

const emulador = import.meta.env.VITE_EMULADOR === '1'
const config = emulador ? { projectId: 'demo-fokus', apiKey: 'demo' } : propia
const CUENTA = 'fokus:cuenta', PENDIENTE = 'fokus:pendiente'

// fase: local (sin configurar) · cargando · fuera · dentro
let estado = { fase: config ? 'cargando' : 'local', correo: '', sinc: 'guardando' }
const oyentes = new Set()
const pon = (x) => { estado = { ...estado, ...x }; oyentes.forEach((f) => f()) }
export const useNube = () => useSyncExternalStore((f) => { oyentes.add(f); return () => oyentes.delete(f) }, () => estado)

let A, F, auth, db, uid, cortar, reloj
let base = null // lo último que sabemos que hay en la nube
let ultima = null // última instantánea recibida
const enCamino = new Map() // escrituras enviadas que aún no hemos visto volver (null = borrado)
const igual = (x, y) => JSON.stringify(x) === JSON.stringify(y)
const poner = (m, k, v) => (v ? m.set(k, v) : m.delete(k))
const previsto = () => { const m = new Map(base); for (const [k, v] of enCamino) poner(m, k, v); return m }
const ruta = () => F.collection(db, 'usuarios', uid, 'datos')

export async function iniciarNube() {
  if (!config) return
  try {
    const [app, a, f] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')])
    A = a; F = f
    const ap = app.initializeApp(config)
    auth = A.getAuth(ap); auth.languageCode = 'es'
    db = F.initializeFirestore(ap, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) })
    if (emulador) { A.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); F.connectFirestoreEmulator(db, '127.0.0.1', 8080) }
    escucharCambios(() => {
      if (!uid) return
      localStorage.setItem(PENDIENTE, '1')
      pon({ sinc: 'guardando' })
      programar()
    })
    addEventListener('visibilitychange', () => { if (document.hidden) subir() })
    A.onAuthStateChanged(auth, (u) => {
      cortar?.(); base = ultima = null; enCamino.clear(); uid = u?.uid
      if (!u) return pon({ fase: 'fuera', correo: '' })
      pon({ fase: 'dentro', correo: u.email, sinc: 'guardando' })
      cortar = F.onSnapshot(ruta(), { includeMetadataChanges: true }, recibir, () => pon({ sinc: 'error' }))
    })
  } catch { pon({ fase: 'fuera', sinc: 'error' }) }
}

function recibir(snap) {
  ultima = snap
  const { fromCache, hasPendingWrites } = snap.metadata
  const cuenta = localStorage.getItem(CUENTA)
  // Una caché vacía no significa que la nube lo esté: hay que esperar al servidor.
  if (base === null && fromCache && (snap.empty || cuenta !== uid)) return pon({ sinc: navigator.onLine ? 'guardando' : 'sinred' })
  // Se normaliza: lo que aún no encaja (llega a medias) ni se muestra ni se borra.
  const remoto = aplanar(juntar(new Map(snap.docs.map((d) => [d.id, d.data()]))))
  const local = aplanar(datosActuales())
  let nuevo
  if (base) {
    const antes = new Map(base)
    for (const [k, v] of enCamino) if (igual(remoto.get(k) ?? null, v)) { poner(antes, k, v); enCamino.delete(k) }
    nuevo = fundir(antes, local, remoto)
    // Lo que sigue de camino manda sobre una instantánea anterior al envío.
    for (const k of enCamino.keys()) poner(nuevo, k, local.get(k))
  }
  else if (cuenta === uid) nuevo = !localStorage.getItem(PENDIENTE) ? remoto : fromCache ? local : new Map([...remoto, ...local])
  else nuevo = cuenta ? remoto : new Map([...local, ...remoto]) // primera vez aquí: se suma lo que ya había
  base = remoto
  if (diferencias(local, nuevo).length) guardar(juntar(nuevo))
  localStorage.setItem(CUENTA, uid)
  if (diferencias(previsto(), nuevo).length) { localStorage.setItem(PENDIENTE, '1'); pon({ sinc: 'guardando' }); return programar() }
  if (enCamino.size) return pon({ sinc: 'guardando' })
  localStorage.removeItem(PENDIENTE)
  pon({ sinc: fromCache ? 'sinred' : hasPendingWrites ? 'guardando' : 'guardado' })
}

const programar = () => { clearTimeout(reloj); reloj = setTimeout(subir, 1000) }
function subir() {
  clearTimeout(reloj)
  if (!base || !uid) return
  const cambios = diferencias(previsto(), aplanar(datosActuales()))
  if (!cambios.length) return ultima && recibir(ultima)
  for (let i = 0; i < cambios.length; i += 400) {
    const parte = cambios.slice(i, i + 400), lote = F.writeBatch(db), deQuien = uid
    for (const [k, v] of parte) { v ? lote.set(F.doc(ruta(), k), v) : lote.delete(F.doc(ruta(), k)); enCamino.set(k, v) }
    const cerrar = () => { if (deQuien === uid) for (const [k, v] of parte) if (enCamino.get(k) === v) enCamino.delete(k) }
    lote.commit().then(() => { cerrar(); if (base && ultima && deQuien === uid) recibir(ultima) }, () => { cerrar(); pon({ sinc: 'error' }) })
  }
}

const MENSAJES = {
  'auth/invalid-email': 'Ese correo no es válido.',
  'auth/invalid-credential': 'El correo o la contraseña no son correctos.',
  'auth/user-not-found': 'No hay ninguna cuenta con ese correo.',
  'auth/wrong-password': 'El correo o la contraseña no son correctos.',
  'auth/email-already-in-use': 'Ya hay una cuenta con ese correo. Pulsa «Entrar».',
  'auth/weak-password': 'La contraseña necesita al menos 6 caracteres.',
  'auth/network-request-failed': 'No hay conexión. Inténtalo cuando vuelva.',
  'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos.',
  'auth/operation-not-allowed': 'Falta activar el acceso con correo en Firebase.',
  'auth/admin-restricted-operation': 'No se admiten cuentas nuevas.',
}
const intentar = async (f) => { try { await f(); return '' } catch (e) { return MENSAJES[e.code] ?? 'No ha funcionado. Inténtalo otra vez.' } }
export const entrar = (correo, clave) => intentar(() => A.signInWithEmailAndPassword(auth, correo, clave))
export const registrar = (correo, clave) => intentar(() => A.createUserWithEmailAndPassword(auth, correo, clave))
export const recuperar = (correo) => intentar(() => A.sendPasswordResetEmail(auth, correo))

// Sale solo cuando todo está en la nube y limpia este navegador.
export async function salir() {
  subir()
  const listo = base && await Promise.race([F.waitForPendingWrites(db).then(() => true), new Promise((r) => setTimeout(r, 6000, false))])
  if (!listo || estado.sinc === 'error') return 'Quedan cambios sin subir. Conéctate a internet y vuelve a intentarlo.'
  cortar?.(); cortar = null; uid = null
  guardar(VACIO)
  localStorage.removeItem(CUENTA); localStorage.removeItem(PENDIENTE)
  await A.signOut(auth)
  await F.terminate(db)
  await F.clearIndexedDbPersistence(db).catch(() => {})
  location.reload()
  return ''
}
