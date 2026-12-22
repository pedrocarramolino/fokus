// Convierte una frase ("Examen de Biología en 5 días") en un reparto de días.
// Es una demo local: no llama a ningún servidor ni a ninguna IA.
const PALABRAS = { un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10 }
const NUM = `\\d+|${Object.keys(PALABRAS).join('|')}`
const PLAZO = new RegExp(`(?:^|\\s)(?:(?:en|dentro de|para dentro de)\\s+)?(${NUM})\\s*(d[ií]as?|semanas?)(?![\\p{L}])`, 'iu')
const MANANA = /(?:^|\s)(?:para\s+)?mañana(?!\p{L})/iu

export function leerObjetivo(texto) {
  let resto = texto.trim()
  let dias = 3
  const m = resto.match(PLAZO)
  if (m) {
    const n = PALABRAS[m[1].toLowerCase()] ?? Number(m[1])
    dias = n * (/^s/i.test(m[2]) ? 7 : 1)
    resto = resto.replace(m[0], ' ')
  } else if (MANANA.test(resto)) {
    dias = 1
    resto = resto.replace(MANANA, ' ')
  }
  dias = Math.min(90, Math.max(1, dias))
  const materia = resto
    .replace(/^(?:(?:tengo|quiero|necesito|preparar|estudiar|aprobar|un|una|el|la|mi|examen|parcial|final|de|del)\s+)+/iu, '')
    .replace(/[\s.,;:!¡¿?]+$/u, '')
    .replace(/\s+/g, ' ')
    .trim()
  const nombre = materia || 'Tu examen'
  return { materia: nombre[0].toUpperCase() + nombre.slice(1), dias }
}

export function crearPlan({ dias }) {
  if (dias === 1) return [{ fase: 'Repaso', desde: 1, hasta: 1, tareas: ['Lo esencial del temario', 'Test corto y fallos'] }]
  const aprende = Math.max(1, Math.floor(dias / 2))
  const simulacro = dias >= 3 ? Math.max(1, Math.floor(dias / 5)) : 0
  const practica = dias - aprende - simulacro
  const fases = [
    ['Aprende', aprende, ['Esquema del temario', 'Conceptos clave']],
    ['Practica', practica, ['Tests por tema', 'Flashcards de fallos']],
    ['Simulacro', simulacro, ['Examen completo', 'Último repaso']],
  ]
  let dia = 1
  return fases.filter(([, n]) => n > 0).map(([fase, n, tareas]) => {
    const tramo = { fase, desde: dia, hasta: dia + n - 1, tareas }
    dia += n
    return tramo
  })
}
