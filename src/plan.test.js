import test from 'node:test'
import assert from 'node:assert/strict'
import { crearPlan, leerObjetivo } from './plan.js'

test('extrae materia y plazo', () => {
  const casos = [
    ['Tengo un examen de Biología en 5 días', 'Biología', 5],
    ['derecho civil en dos semanas', 'Derecho civil', 14],
    ['Examen de Historia mañana', 'Historia', 1],
    ['Química', 'Química', 3],
    ['en 4 días', 'Tu examen', 4],
    ['Latín en 900 días', 'Latín', 90],
    ['Física en 0 días', 'Física', 1],
    ['  ', 'Tu examen', 3],
  ]
  for (const [texto, materia, dias] of casos) assert.deepEqual(leerObjetivo(texto), { materia, dias }, texto)
})

test('el plan cubre todos los días sin huecos', () => {
  for (let dias = 1; dias <= 90; dias++) {
    const plan = crearPlan({ dias })
    let siguiente = 1
    for (const f of plan) {
      assert.equal(f.desde, siguiente)
      assert.ok(f.hasta >= f.desde)
      siguiente = f.hasta + 1
    }
    assert.equal(siguiente, dias + 1)
  }
})
