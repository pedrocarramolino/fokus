// Reglas de estudio, sin interfaz ni almacenamiento.
// Las fechas son cadenas 'AAAA-MM-DD' en hora local.
const dos = (n) => String(n).padStart(2, '0')
export const aISO = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`
export const hoyISO = () => aISO(new Date())
export const esFecha = (s) => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && sumar(s, 0) === s
export function sumar(iso, dias) {
  const [a, m, d] = iso.split('-').map(Number)
  return aISO(new Date(a, m - 1, d + dias))
}
export const faltan = (desde, hasta) => Math.round((Date.parse(hasta) - Date.parse(desde)) / 864e5)
export const nuevoId = () => globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2)

// Orden de creación: siempre crece, aunque se creen cien cosas en el mismo milisegundo.
let ultimo = 0
export const marca = () => (ultimo = Math.max(ultimo + 1, Date.now()))

// ---------- Tarjetas: repaso espaciado ----------
export const nuevaTarjeta = (aid, tid, frente, dorso, hoy) => ({ id: nuevoId(), creado: marca(), aid, tid, frente, dorso, intervalo: 0, facilidad: 2.3, proxima: hoy, fallos: 0, vistas: 0 })

// nota: 0 no la sé · 1 difícil · 2 bien · 3 fácil
export function calificar(t, nota, hoy, examen) {
  const f = Math.min(3, Math.max(1.3, t.facilidad + [-0.2, -0.15, 0, 0.1][nota]))
  const i = t.intervalo
  let intervalo = [0, Math.max(1, Math.round(i * 1.2)), i === 0 ? 1 : i === 1 ? 3 : Math.round(i * f), i === 0 ? 3 : Math.round(i * f * 1.3)][nota]
  // Ningún repaso cae el día del examen ni después.
  const quedan = examen ? faltan(hoy, examen) : 0
  if (quedan > 0) intervalo = Math.min(intervalo, Math.max(nota ? 1 : 0, quedan - 1))
  return { ...t, facilidad: f, intervalo, proxima: sumar(hoy, intervalo), vistas: t.vistas + 1, fallos: t.fallos + (nota === 0 ? 1 : 0) }
}
export const pendientes = (tarjetas, aid, hoy) => tarjetas.filter((t) => t.aid === aid && t.proxima <= hoy)

// ---------- Plan: se recalcula cada día con lo que queda ----------
export function calendario(a, tarjetas, hoy) {
  const D = faltan(hoy, a.examen)
  if (D < 0) return []
  const repaso = (d, fecha) => {
    const n = tarjetas.filter((t) => t.aid === a.id && (d === 0 ? t.proxima <= hoy : t.proxima === fecha)).length
    return n ? [{ tipo: 'repaso', n }] : []
  }
  if (D === 0) return [{ fecha: hoy, tareas: [...repaso(0, hoy), { tipo: 'examen' }] }]
  // Lo estudiado hoy cuenta como parte de hoy: marcar un tema no trae otro nuevo.
  const porVer = [...a.temas.filter((t) => t.visto === hoy), ...a.temas.filter((t) => !t.visto)]
  const simulacros = D >= 3 ? Math.max(1, Math.floor(D / 5)) : 0
  const U = D - simulacros
  const L = Math.min(porVer.length, Math.max(1, Math.ceil(U * 0.6)))
  const dias = Array.from({ length: D }, (_, d) => ({ fecha: sumar(hoy, d), tareas: [] }))
  porVer.forEach((t, i) => dias[Math.floor((i * L) / porVer.length)].tareas.push({ tipo: 'tema', tid: t.id }))
  dias.forEach((dia, d) => {
    dia.tareas.push(...repaso(d, dia.fecha))
    if (!a.temas.length) return
    if (d >= U && (d - U) % 2 === 0) dia.tareas.push({ tipo: 'simulacro' })
    else if (d >= L) dia.tareas.push({ tipo: 'test', tid: a.temas[faltan(dia.fecha, a.examen) % a.temas.length].id })
  })
  dias.push({ fecha: a.examen, tareas: [{ tipo: 'examen' }] })
  return dias
}

// ---------- Crear material a partir de texto ----------
export function tarjetasDeApuntes(texto) {
  const vistas = new Set()
  return texto.split('\n').flatMap((l) => {
    const m = l.match(/^\s*(?:[-*•]\s*)?([^#:|]{2,90}?)\s*:\s+(\S.{2,})$/)
    if (!m || vistas.has(m[1].toLowerCase())) return []
    vistas.add(m[1].toLowerCase())
    return [{ frente: m[1].trim(), dorso: m[2].trim() }]
  })
}

/* Una línea por elemento:
   pregunta | respuesta                       -> tarjeta
   T: enunciado | correcta | mala | mala…     -> test
   V: enunciado | explicación                 -> verdadero   (F: falso)
   A: enunciado | respuesta modelo            -> abierta */
export function leerMaterial(texto) {
  const tarjetas = [], preguntas = [], errores = []
  texto.split('\n').forEach((cruda, i) => {
    const linea = cruda.trim()
    if (!linea || /^```/.test(linea)) return
    const m = linea.match(/^([TVFA])\s*:\s*(.*)$/i)
    const p = (m ? m[2] : linea).split('|').map((x) => x.trim())
    const tipo = m?.[1].toUpperCase()
    if (tipo === 'T' && p[0] && new Set(p.slice(1).filter(Boolean)).size >= 2) {
      preguntas.push({ tipo: 'test', enunciado: p[0], opciones: [...new Set(p.slice(1).filter(Boolean))], explicacion: '' })
    } else if ((tipo === 'V' || tipo === 'F') && p[0]) {
      preguntas.push({ tipo: 'vf', enunciado: p[0], verdadero: tipo === 'V', explicacion: p.slice(1).join(' | ') })
    } else if (tipo === 'A' && p[0] && p[1]) {
      preguntas.push({ tipo: 'abierta', enunciado: p[0], explicacion: p.slice(1).join(' | ') })
    } else if (!tipo && p[0] && p[1]) {
      tarjetas.push({ frente: p[0], dorso: p.slice(1).join(' | ') })
    } else errores.push(i + 1)
  })
  return { tarjetas, preguntas, errores }
}

// ---------- Tests ----------
export function mezclar(lista, azar = Math.random) {
  const l = [...lista]
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [l[i], l[j]] = [l[j], l[i]] }
  return l
}
// En test y vf, `correcta` es el texto de la opción buena. Con tarjetas suficientes crea preguntas de opciones.
export function crearTest({ tarjetas, preguntas }, aid, { tid, max = 10, abiertas = true, azar = Math.random } = {}) {
  const mias = preguntas.filter((q) => q.aid === aid && (!tid || q.tid === tid) && (abiertas || q.tipo !== 'abierta')).map((q) => ({
    clave: q.id, qid: q.id, tipo: q.tipo, enunciado: q.enunciado, explicacion: q.explicacion,
    opciones: q.tipo === 'test' ? mezclar(q.opciones, azar) : q.tipo === 'vf' ? ['Verdadero', 'Falso'] : null,
    correcta: q.tipo === 'test' ? q.opciones[0] : q.tipo === 'vf' ? (q.verdadero ? 'Verdadero' : 'Falso') : null,
  }))
  const todas = tarjetas.filter((t) => t.aid === aid)
  const deTarjetas = todas.filter((t) => !tid || t.tid === tid).flatMap((t) => {
    const cerca = mezclar(todas.filter((o) => o.tid === t.tid), azar), lejos = mezclar(todas.filter((o) => o.tid !== t.tid), azar)
    const malas = [...new Set([...cerca, ...lejos].map((o) => o.dorso))].filter((d) => d !== t.dorso).slice(0, 3)
    return malas.length < 2 ? [] : [{ clave: t.id, cid: t.id, tipo: 'test', enunciado: t.frente, explicacion: '', opciones: mezclar([t.dorso, ...malas], azar), correcta: t.dorso }]
  })
  const propias = mezclar(mias, azar).slice(0, max)
  return mezclar([...propias, ...mezclar(deTarjetas, azar).slice(0, max - propias.length)], azar)
}

// ---------- Mapa y racha ----------
// Un título (#) o un guion (-) de los apuntes es una rama del tema.
export const ramas = (apuntes) => apuntes.split('\n').flatMap((l) => {
  const m = l.match(/^\s*(?:#+|[-*•])\s*(.+)$/)
  return m ? [m[1].split(/:\s/)[0].trim().slice(0, 60)] : []
})
export function racha(dias, hoy) {
  let d = dias[hoy] ? hoy : sumar(hoy, -1), n = 0
  while (dias[d]) { n++; d = sumar(d, -1) }
  return n
}

// ---------- Datos guardados ----------
export const VACIO = { version: 1, asignaturas: [], tarjetas: [], preguntas: [], hechas: {}, dias: {}, simulacros: [] }
const txt = (x) => (typeof x === 'string' ? x : '')
const lista = (x) => (Array.isArray(x) ? x.filter((y) => y && typeof y === 'object') : [])
const num = (x, def) => (Number.isFinite(x) && x >= 0 ? x : def)
const marcas = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).filter(([, v]) => v).map(([k]) => [k, true])) : {})

// Comprueba una copia: lanza error si no es de Fokus y descarta lo que esté roto.
export function validar(d, hoy = hoyISO()) {
  if (!d || typeof d !== 'object' || d.version !== 1 || !Array.isArray(d.asignaturas)) throw new Error('El archivo no es una copia de Fokus.')
  const asignaturas = lista(d.asignaturas).filter((a) => txt(a.id) && txt(a.nombre) && esFecha(a.examen)).map((a) => ({
    id: a.id, creado: num(a.creado, 0), nombre: a.nombre, examen: a.examen,
    temas: lista(a.temas).filter((t) => txt(t.id) && txt(t.nombre)).map((t) => ({ id: t.id, nombre: t.nombre, apuntes: txt(t.apuntes), visto: esFecha(t.visto) ? t.visto : null, ...(txt(t.guion) && { guion: t.guion }) })),
  }))
  const temas = new Map(asignaturas.map((a) => [a.id, new Set(a.temas.map((t) => t.id))]))
  const suyo = (x) => txt(x.id) && temas.get(x.aid)?.has(x.tid)
  return {
    version: 1, asignaturas,
    tarjetas: lista(d.tarjetas).filter((t) => suyo(t) && txt(t.frente) && txt(t.dorso)).map((t) => ({ id: t.id, creado: num(t.creado, 0), aid: t.aid, tid: t.tid, frente: t.frente, dorso: t.dorso, intervalo: num(t.intervalo, 0), facilidad: Math.min(3, Math.max(1.3, num(t.facilidad, 2.3))), proxima: esFecha(t.proxima) ? t.proxima : hoy, fallos: num(t.fallos, 0), vistas: num(t.vistas, 0) })),
    preguntas: lista(d.preguntas).filter((q) => suyo(q) && txt(q.enunciado) && (q.tipo === 'vf' || (q.tipo === 'abierta' && txt(q.explicacion)) || (q.tipo === 'test' && Array.isArray(q.opciones) && q.opciones.length > 1 && q.opciones.every(txt)))).map((q) => ({ id: q.id, creado: num(q.creado, 0), aid: q.aid, tid: q.tid, tipo: q.tipo, enunciado: q.enunciado, explicacion: txt(q.explicacion), ...(q.tipo === 'test' && { opciones: q.opciones }), ...(q.tipo === 'vf' && { verdadero: !!q.verdadero }) })),
    hechas: marcas(d.hechas), dias: marcas(d.dias),
    simulacros: lista(d.simulacros).filter((s) => temas.has(s.aid) && esFecha(s.fecha) && Number.isFinite(s.nota)).map((s, i) => ({ id: txt(s.id) || `${s.aid}-${s.fecha}-${i}`, aid: s.aid, fecha: s.fecha, nota: s.nota })),
  }
}

// ---------- Nube: los datos partidos en documentos pequeños ----------
// Un documento por asignatura, apuntes de un tema, tarjeta, pregunta, simulacro y día.
// Así cada cambio sube solo lo suyo y dos dispositivos no se pisan.
export function aplanar(datos) {
  const d = validar(datos), m = new Map()
  const pon = (clase, id, x) => m.set(encodeURIComponent(`${clase}_${id}`), { ...x, clase })
  for (const a of d.asignaturas) {
    pon('a', a.id, { ...a, temas: a.temas.map(({ apuntes, guion, ...t }) => t) })
    for (const t of a.temas) if (t.apuntes) pon('n', t.id, { id: t.id, texto: t.apuntes })
    for (const t of a.temas) if (t.guion) pon('g', t.id, { id: t.id, texto: t.guion })
  }
  for (const t of d.tarjetas) pon('t', t.id, t)
  for (const q of d.preguntas) pon('q', q.id, q)
  for (const s of d.simulacros) pon('s', s.id, s)
  const dias = {}
  for (const f of Object.keys(d.dias)) dias[f] = []
  for (const h of Object.keys(d.hechas).sort()) { const f = h.slice(0, 10); if (esFecha(f)) (dias[f] ??= []).push(h) }
  for (const f of Object.keys(dias)) pon('d', f, { id: f, activo: !!d.dias[f], hechas: dias[f] })
  return m
}
export function juntar(docs) {
  const de = (clase) => [...docs.values()].filter((x) => x.clase === clase).sort((x, y) => (x.creado ?? 0) - (y.creado ?? 0) || (x.fecha ?? '').localeCompare(y.fecha ?? '') || String(x.id).localeCompare(String(y.id)))
  const notas = new Map(de('n').map((n) => [n.id, n.texto])), guiones = new Map(de('g').map((n) => [n.id, n.texto]))
  return validar({
    version: 1,
    asignaturas: de('a').map((a) => ({ ...a, temas: lista(a.temas).map((t) => ({ ...t, apuntes: notas.get(t.id) ?? '', guion: guiones.get(t.id) })) })),
    tarjetas: de('t'), preguntas: de('q'), simulacros: de('s'),
    dias: Object.fromEntries(de('d').filter((x) => x.activo).map((x) => [x.id, true])),
    hechas: Object.fromEntries(de('d').flatMap((x) => (Array.isArray(x.hechas) ? x.hechas : [])).map((h) => [h, true])),
  })
}
const igual = (x, y) => JSON.stringify(x) === JSON.stringify(y)
// Qué hay que escribir para pasar de `antes` a `despues`; null significa borrar.
export function diferencias(antes, despues) {
  const r = []
  for (const [k, v] of despues) if (!igual(antes.get(k), v)) r.push([k, v])
  for (const k of antes.keys()) if (!despues.has(k)) r.push([k, null])
  return r
}
// Mezcla a tres bandas: gana lo de aquí solo en lo que aquí ha cambiado desde `base`.
export function fundir(base, local, remoto) {
  const m = new Map()
  for (const k of new Set([...local.keys(), ...remoto.keys()])) {
    const v = igual(local.get(k), base.get(k)) ? remoto.get(k) : local.get(k)
    if (v) m.set(k, v)
  }
  return m
}

// ---------- Texto sacado de un PDF ----------
// paginas: una lista por página de { t: texto, alto: tamaño de letra }.
// Marca los títulos con #, junta las frases partidas y quita números de página y cabeceras repetidas.
export function textoDePaginas(paginas) {
  const sinNumeros = (l) => l.t.replace(/\d+/g, '').trim().toLowerCase()
  const pesos = {}, veces = {}
  for (const p of paginas) {
    for (const l of p) { const a = Math.round(l.alto * 2) / 2; pesos[a] = (pesos[a] ?? 0) + l.t.length }
    for (const k of new Set([p[0], p.at(-1)].filter(Boolean).map(sinNumeros))) veces[k] = (veces[k] ?? 0) + 1
  }
  const base = Number(Object.entries(pesos).sort((x, y) => y[1] - x[1])[0]?.[0] ?? 0)
  const salida = []
  for (const p of paginas) {
    p.forEach((l, i) => {
      const t = l.t.replace(/\s+/g, ' ').trim(), borde = i === 0 || i === p.length - 1
      if (!t || (borde && /^[-–\s]*(p[aá]g(ina|\.)?\s*)?\d+(\s*(de|\/)\s*\d+)?[-–\s]*$/i.test(t))) return
      if (borde && l.alto <= base * 1.15 && paginas.length > 3 && veces[sinNumeros(l)] > paginas.length / 2) return
      if (base && l.alto > base * 1.15 && t.length < 100 && !/^[-•*]/.test(t)) return salida.push(`# ${t}`)
      const antes = salida.at(-1)
      if (antes && !antes.startsWith('#') && /^\p{Ll}/u.test(t) && !/[.!?]$/.test(antes)) {
        salida[salida.length - 1] = /\p{L}-$/u.test(antes) ? antes.slice(0, -1) + t : `${antes} ${t}`
      } else salida.push(t.replace(/^[•▪●◦·]\s*/, '- '))
    })
  }
  return salida.join('\n')
}

// ---------- Podcast: un guion a dos voces a partir de los apuntes ----------
// Cada línea del guion es { v: 'A' | 'B', t: texto, pausa?: segundos para pensar }.
export function partirFrases(texto, max = 220) {
  const trozos = texto.replace(/\s+/g, ' ').trim().match(/.+?(?:[.!?…]+(?=\s|$)|$)/g) ?? []
  // Las voces de algunos navegadores se cortan con textos largos: se parte por comas o espacios.
  return trozos.flatMap((f) => {
    const r = []
    let s = f.trim()
    while (s.length > max) {
      const c = Math.max(s.lastIndexOf(', ', max), s.lastIndexOf('; ', max)), e = s.lastIndexOf(' ', max)
      const corte = c > max / 2 ? c + 1 : e > 0 ? e : max
      r.push(s.slice(0, corte).trim()); s = s.slice(corte).trim()
    }
    return s ? [...r, s] : r
  })
}
const punto = (s) => { const t = /^\p{Ll}{2}/u.test(s) ? s[0].toUpperCase() + s.slice(1) : s; return /[.!?…:]$/.test(t) ? t : `${t}.` }
const PASO = [(x) => `Vamos con esto: ${x}.`, (x) => `Pasamos a otro punto: ${x}.`, (x) => `Siguiente apartado: ${x}.`]
const PIDE = [(x) => `Explícame esto: ${x}.`, (x) => `¿Y qué me dices de esto? ${x}.`, (x) => `Otro concepto: ${x}.`, (x) => `Apunta este: ${x}.`]

export function crearGuion(asignatura, tema, tarjetas = [], corto = false) {
  const cuerpo = []
  let paso = 0, pide = 0, prosa = [], turno = 0
  const di = (v, t, pausa) => cuerpo.push(pausa ? { v, t, pausa } : { v, t })
  const suelta = () => {
    const f = partirFrases(prosa.join(' '))
    for (let i = 0; i < f.length; i += 3) di(turno++ % 2 ? 'A' : 'B', f.slice(i, i + 3).join(' '))
    prosa = []
  }
  for (const cruda of tema.apuntes.split('\n')) {
    const l = cruda.replace(/\*\*|__|`/g, '').trim()
    if (!l) { suelta(); continue }
    const titulo = l.match(/^#+\s*(.+)$/), limpia = l.replace(/^(?:[-*•]|\d+[.)])\s+/, '')
    const def = limpia.match(/^([^#:|]{2,90}?)\s*:\s+(\S.{2,})$/)
    if (titulo) { suelta(); di('A', PASO[paso++ % PASO.length](titulo[1].replace(/[.:]+$/, ''))) }
    else if (def) { suelta(); di('A', PIDE[pide++ % PIDE.length](def[1])); di('B', punto(def[2])) }
    else if (!corto) prosa.push(punto(limpia))
  }
  suelta()
  const orden = [...tarjetas].sort((x, y) => (y.fallos ?? 0) - (x.fallos ?? 0))
  // Sin apuntes, el episodio es una ronda con todas las tarjetas.
  const examen = cuerpo.length ? orden.slice(0, 5) : orden
  if (!cuerpo.length && !examen.length) return []
  const guion = [{ v: 'A', t: `Hola. Hoy toca ${asignatura.nombre}: ${punto(tema.nombre)}` }]
  if (cuerpo.length) guion.push({ v: 'B', t: examen.length ? 'Empezamos por lo importante y, al final, unas preguntas para ver qué se te ha quedado.' : 'Vamos a repasar lo importante.' }, ...cuerpo)
  if (examen.length) {
    guion.push({ v: 'A', t: 'Ahora te toca a ti. Yo pregunto, tú piensas la respuesta y después la oyes.' })
    for (const c of examen) guion.push({ v: 'A', t: punto(c.frente), pausa: 4 }, { v: 'B', t: punto(c.dorso) })
  }
  guion.push({ v: 'B', t: 'Y hasta aquí este tema. Si algo no te ha sonado, vuelve a escucharlo mañana.' })
  return guion
}

// Guion escrito por una IA o a mano: líneas «A: …» y «B: …».
export function leerGuion(texto) {
  const r = []
  for (const cruda of texto.split('\n')) {
    const l = cruda.replace(/\*\*|__|`/g, '').trim(), m = l.match(/^([AB])\s*[:.-]\s*(.+)$/i)
    if (m) r.push({ v: m[1].toUpperCase(), t: m[2].trim() })
    else if (l && r.length) r.at(-1).t += ` ${l}`
  }
  return r
}
// Minutos aproximados a velocidad normal.
export const minutos = (guion) => Math.max(1, Math.round(guion.reduce((s, l) => s + l.t.split(/\s+/).length / 150 + (l.pausa ?? 0) / 60, 0)))
