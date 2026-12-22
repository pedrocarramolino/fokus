import { textoDePaginas } from './logica.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import * as l from './logica.js'

const HOY = '2027-01-30'
const asig = (n, dias, visto = []) => ({ id: 'a', creado: 1, nombre: 'X', examen: l.sumar(HOY, dias), temas: Array.from({ length: n }, (_, i) => ({ id: `t${i}`, nombre: `T${i}`, apuntes: '', visto: visto[i] ?? null })) })
const carta = (id, extra = {}) => ({ ...l.nuevaTarjeta('a', 't0', `P${id}`, `R${id}`, HOY), id, ...extra })

test('fechas: cambio de mes, año, bisiesto y horario de verano', () => {
  assert.equal(l.sumar('2027-02-28', 1), '2027-03-01')
  assert.equal(l.sumar('2028-02-28', 1), '2028-02-29')
  assert.equal(l.sumar('2026-12-31', 1), '2027-01-01')
  assert.equal(l.faltan('2027-03-27', '2027-03-29'), 2)
  assert.ok(!l.esFecha('2027-02-30') && !l.esFecha('hola') && l.esFecha(HOY))
})

test('repaso: los aciertos se espacian, el fallo vuelve hoy y nada pasa del examen', () => {
  let t = carta('1')
  const pasos = []
  for (let i = 0; i < 4; i++) { t = l.calificar(t, 2, HOY, l.sumar(HOY, 365)); pasos.push(t.intervalo) }
  assert.deepEqual(pasos, [1, 3, 7, 16])
  const f = l.calificar(t, 0, HOY)
  assert.equal(f.proxima, HOY); assert.equal(f.fallos, 1)
  for (const n of [1, 2, 3]) for (let d = 2; d < 20; d++) {
    const r = l.calificar(t, n, HOY, l.sumar(HOY, d))
    assert.ok(r.proxima > HOY && r.proxima < l.sumar(HOY, d))
  }
})

test('plan: cada tema pendiente sale una vez, antes del examen', () => {
  for (const n of [0, 1, 3, 12, 40]) for (const d of [1, 2, 3, 7, 30, 120]) {
    const cal = l.calendario(asig(n, d), [], HOY)
    const ids = cal.flatMap((x) => x.tareas.filter((t) => t.tipo === 'tema').map((t) => t.tid))
    assert.equal(new Set(ids).size, n); assert.equal(ids.length, n)
    assert.equal(cal.at(-1).tareas[0].tipo, 'examen')
    if (n && d >= 3) assert.ok(cal.some((x) => x.tareas.some((t) => t.tipo === 'simulacro')))
  }
})

test('plan: marcar un tema hoy no añade otro a hoy', () => {
  const deHoy = (a) => l.calendario(a, [], HOY)[0].tareas.filter((t) => t.tipo === 'tema').map((t) => t.tid)
  const antes = deHoy(asig(12, 6))
  assert.deepEqual(deHoy(asig(12, 6, antes.map(() => HOY))), antes)
})

test('plan: examen hoy y pasado', () => {
  assert.deepEqual(l.calendario(asig(2, 0), [carta('1')], HOY)[0].tareas.map((t) => t.tipo), ['repaso', 'examen'])
  assert.deepEqual(l.calendario(asig(2, -1), [], HOY), [])
})

test('apuntes: saca tarjetas de «término: definición»', () => {
  assert.deepEqual(l.tarjetasDeApuntes('# Tema: uno\n- Ósmosis: paso de agua\nTexto suelto\nósmosis: repetida\nhttps://x.es\nHora 10:30'), [{ frente: 'Ósmosis', dorso: 'paso de agua' }])
})

test('material: lee todos los formatos y señala líneas malas', () => {
  const m = l.leerMaterial('¿Capital? | París\nT: 2+2 | 4 | 5 | 6\nV: El agua moja\nF: La Tierra es plana | Es un geoide\nA: Explica X | Porque sí\n\nmal\nT: sola | una')
  assert.equal(m.tarjetas.length, 1)
  assert.deepEqual(m.preguntas.map((q) => q.tipo), ['test', 'vf', 'vf', 'abierta'])
  assert.deepEqual([m.preguntas[1].verdadero, m.preguntas[2].verdadero], [true, false])
  assert.deepEqual(m.errores, [7, 8])
})

test('test: la correcta siempre está entre opciones sin repetir', () => {
  const tarjetas = Array.from({ length: 6 }, (_, i) => carta(String(i)))
  const preguntas = l.leerMaterial('T: x | bien | mal\nF: y\nA: z | modelo').preguntas.map((q, i) => ({ ...q, id: `q${i}`, aid: 'a', tid: 't0' }))
  for (let i = 0; i < 50; i++) {
    const t = l.crearTest({ tarjetas, preguntas }, 'a', { max: 8 })
    assert.equal(t.length, 8)
    for (const q of t.filter((x) => x.opciones)) { assert.ok(q.opciones.includes(q.correcta)); assert.equal(new Set(q.opciones).size, q.opciones.length) }
  }
  assert.ok(l.crearTest({ tarjetas, preguntas }, 'a', { abiertas: false }).every((q) => q.tipo !== 'abierta'))
  assert.equal(l.crearTest({ tarjetas: tarjetas.slice(0, 2), preguntas: [] }, 'a').length, 0)
})

test('racha: cuenta hasta hoy o ayer', () => {
  const d = { [HOY]: true, [l.sumar(HOY, -1)]: true, [l.sumar(HOY, -3)]: true }
  assert.equal(l.racha(d, HOY), 2); assert.equal(l.racha(d, l.sumar(HOY, 1)), 2); assert.equal(l.racha(d, l.sumar(HOY, 2)), 0)
})

test('copia: conserva lo válido, limpia lo roto y rechaza otros archivos', () => {
  const buena = { ...l.VACIO, asignaturas: [asig(1, 5)], tarjetas: [carta('1')] }
  assert.deepEqual(l.validar(JSON.parse(JSON.stringify(buena)), HOY), buena)
  const rota = l.validar({ version: 1, asignaturas: [asig(1, 5), { id: 'z' }, null], tarjetas: [carta('1', { proxima: 'x' }), carta('2', { aid: 'no' })], preguntas: 'no' }, HOY)
  assert.equal(rota.asignaturas.length, 1); assert.equal(rota.tarjetas.length, 1); assert.equal(rota.tarjetas[0].proxima, HOY)
  for (const x of [null, [], {}, { version: 2, asignaturas: [] }]) assert.throws(() => l.validar(x))
})

test('nube: partir y juntar no pierde nada', () => {
  const a = asig(3, 9); a.temas[1].apuntes = 'Hola\n- x: y'
  const d = { ...l.VACIO, asignaturas: [a], tarjetas: [carta('1'), carta('2')], preguntas: [{ id: 'q/1', creado: 5, aid: 'a', tid: 't0', tipo: 'vf', enunciado: 'e', explicacion: '', verdadero: true }], hechas: { [`${HOY}|a|test`]: true }, dias: { [HOY]: true, '2027-01-01': true }, simulacros: [{ id: 's', aid: 'a', fecha: HOY, nota: 5 }] }
  const docs = l.aplanar(d)
  assert.deepEqual(l.juntar(docs), d)
  assert.ok([...docs.keys()].every((k) => !k.includes('/')))
  // Firestore devuelve los campos en otro orden: no debe contar como cambio.
  const vuelta = new Map([...docs].map(([k, v]) => [k, Object.fromEntries(Object.entries(v).reverse())]))
  assert.deepEqual(l.diferencias(docs, l.aplanar(l.juntar(vuelta))), [])
})

test('nube: dos dispositivos cambian cosas distintas y se conserva todo', () => {
  const base = l.aplanar({ ...l.VACIO, asignaturas: [asig(2, 9)], tarjetas: [carta('1'), carta('2'), carta('3')] })
  const aqui = new Map(base), alli = new Map(base)
  aqui.set('t_1', { ...base.get('t_1'), fallos: 4 }); aqui.delete('t_2')
  alli.set('t_3', { ...base.get('t_3'), fallos: 7 }); alli.set('t_9', { ...base.get('t_1'), id: '9' })
  const r = l.fundir(base, aqui, alli)
  assert.equal(r.get('t_1').fallos, 4); assert.equal(r.get('t_3').fallos, 7); assert.ok(r.has('t_9')); assert.ok(!r.has('t_2'))
  assert.deepEqual(l.diferencias(alli, r).map(([k, v]) => [k, v === null]).sort(), [['t_1', false], ['t_2', true]])
})

test('texto de PDF: títulos, frases partidas, cabeceras y números de página', () => {
  const l = (t, alto = 10) => ({ t, alto })
  const p = (n, ...x) => [l('Biología 2.º'), ...x, l(`Página ${n} de 4`)]
  const t = textoDePaginas([
    p(1, l('La membrana', 16), l('Ósmosis: paso de agua por una mem-'), l('brana que separa dos medios.'), l('• Difusión: paso de solutos')),
    p(2, l('El ADN está en el núcleo.')), p(3, l('En 1953 se'), l('describió la doble hélice.')), p(4, l('Fin.')),
  ])
  assert.equal(t, '# La membrana\nÓsmosis: paso de agua por una membrana que separa dos medios.\n- Difusión: paso de solutos\nEl ADN está en el núcleo.\nEn 1953 se describió la doble hélice.\nFin.')
  assert.equal(textoDePaginas([]), '')
})

test('podcast: guion a dos voces con títulos, definiciones, prosa y preguntas', () => {
  const t = { id: 't0', nombre: 'La célula', apuntes: '# Membrana\n- Ósmosis: paso de agua\nLa célula es la unidad. Tiene partes' }
  const g = l.crearGuion({ nombre: 'Bio' }, t, [{ frente: '¿ADN?', dorso: 'Núcleo', fallos: 2 }])
  assert.ok(g.some((x) => x.v === 'A' && /Membrana/.test(x.t)) && g.some((x) => x.v === 'B' && x.t === 'Paso de agua.'))
  assert.ok(g.some((x) => x.t === 'La célula es la unidad. Tiene partes.') && g.some((x) => x.t === '¿ADN?' && x.pausa))
  assert.ok(!l.crearGuion({ nombre: 'Bio' }, t, [], true).some((x) => /unidad/.test(x.t)))
  assert.deepEqual(l.crearGuion({ nombre: 'Bio' }, { nombre: 'x', apuntes: '' }), [])
  assert.deepEqual(l.leerGuion('Claro:\n**A:** Hola\nsigue\nB: Adiós'), [{ v: 'A', t: 'Hola sigue' }, { v: 'B', t: 'Adiós' }])
  const largo = 'palabra '.repeat(100).trim()
  assert.ok(l.partirFrases(largo).every((x) => x.length <= 220)); assert.equal(l.partirFrases(largo).join(' '), largo)
  assert.deepEqual(l.partirFrases('Mide 3.5 cm. ¿Sí? Vale'), ['Mide 3.5 cm.', '¿Sí?', 'Vale'])
})
test('nube: el guion del podcast va y vuelve en su propio documento', () => {
  const a = asig(2, 9); a.temas[0].guion = 'A: uno\nB: dos'
  const m = l.aplanar({ ...l.VACIO, asignaturas: [a] })
  assert.equal([...m.values()].find((x) => x.clase === 'g').texto, 'A: uno\nB: dos'); assert.ok(!JSON.stringify(m.get('a_a')).includes('uno'))
  assert.equal(l.juntar(m).asignaturas[0].temas[0].guion, 'A: uno\nB: dos')
})
