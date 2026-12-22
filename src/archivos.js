// Saca el texto de los archivos en el propio dispositivo: no se envían a ningún sitio.
import { textoDePaginas } from './logica.js'

export const ACEPTA = '.pdf,.docx,.pptx,.odt,.txt,.md,.csv,.doc,.ppt,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation,image/*'
const MAX_MB = 100
class Fallo extends Error {}
const falla = (m) => { throw new Fallo(m) }
const lector = (r) => new URL(`lectores/${r}`, document.baseURI).href
const parar = (s) => s.throwIfAborted()

// señal: AbortSignal para cancelar. avisa: recibe el progreso en texto.
export async function leerArchivo(archivo, señal, avisa) {
  const ext = archivo.name.split('.').pop().toLowerCase()
  try {
    if (archivo.size > MAX_MB * 1e6) falla(`Pesa más de ${MAX_MB} MB.`)
    if (['doc', 'ppt'].includes(ext)) falla(`Es un formato antiguo. Guárdalo como .${ext}x o PDF y súbelo otra vez.`)
    let texto
    if (ext === 'pdf' || archivo.type === 'application/pdf') texto = await pdf(archivo, señal, avisa)
    else if (['docx', 'pptx', 'odt'].includes(ext)) texto = await oficina(archivo, ext)
    else if (archivo.type.startsWith('image/') || ['heic', 'heif'].includes(ext)) texto = await foto(archivo, señal, avisa)
    else if (archivo.type.startsWith('text/') || ['txt', 'md', 'csv'].includes(ext)) texto = plano(await archivo.arrayBuffer())
    else falla('No es un tipo de archivo que Fokus pueda leer.')
    parar(señal)
    texto = texto.replace(/\r\n?/g, '\n').replace(/\0/g, '').replace(/\n{3,}/g, '\n\n').trim()
    return texto || falla('No tiene texto que se pueda leer.')
  } catch (e) {
    if (señal.aborted || e instanceof Fallo) throw e
    console.error(e)
    if (e?.name === 'PasswordException') falla('Tiene contraseña. Quítasela y súbelo otra vez.')
    if (/fetch|import|network/i.test(e?.message ?? '')) falla('No se ha podido cargar el lector. Revisa la conexión y recarga la página.')
    falla('No se puede abrir. Puede que esté dañado.')
  }
}

function plano(datos) {
  const b = new Uint8Array(datos)
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b)
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b) } catch { return new TextDecoder('windows-1252').decode(b) }
}

// ---------- Word, PowerPoint y OpenDocument: XML dentro de un zip ----------
async function oficina(archivo, ext) {
  const { unzip, strFromU8 } = await import('fflate')
  const quiero = { docx: /^word\/document\.xml$/, pptx: /^ppt\/slides\/slide\d+\.xml$/, odt: /^content\.xml$/ }[ext]
  const datos = new Uint8Array(await archivo.arrayBuffer())
  const partes = await new Promise((si, no) => unzip(datos, { filter: (f) => quiero.test(f.name) }, (e, r) => (e ? no(e) : si(r))))
  const nombres = Object.keys(partes).sort((x, y) => x.localeCompare(y, 'en', { numeric: true }))
  if (!nombres.length) falla('No se puede abrir. Puede que esté dañado.')
  return nombres.map((n) => {
    const xml = new DOMParser().parseFromString(strFromU8(partes[n]), 'application/xml')
    return { docx: word, pptx: diapositiva, odt }[ext](xml)
  }).join('\n\n')
}
const todos = (x, n) => [...x.getElementsByTagName(n)]
const padre = (x, n) => { let p = x.parentNode; while (p && p.nodeName !== n) p = p.parentNode; return p }
// Una fila de dos celdas se lee como «término: definición».
const fila = (celdas) => { const c = celdas.filter(Boolean); return c.join(c.length === 2 ? ': ' : ' · ') }

function word(xml) {
  const parrafo = (p) => {
    let t = ''
    for (const x of p.getElementsByTagName('*')) {
      if (padre(x, 'w:p') !== p || padre(x, 'mc:Fallback')) continue
      if (x.nodeName === 'w:t') t += x.textContent
      else if (x.nodeName === 'w:tab' && x.parentNode.nodeName === 'w:r') t += ' '
      else if (x.nodeName === 'w:br') t += '\n'
    }
    t = t.trim()
    if (!t) return ''
    const estilo = todos(p, 'w:pStyle')[0]?.getAttribute('w:val') ?? ''
    if (/^(heading|title|t.{0,2}tulo)\s*\d*$/i.test(estilo)) return `# ${t}`
    return todos(p, 'w:numPr').length || /^list|^prrafodelista/i.test(estilo) ? `- ${t}` : t
  }
  const lineas = []
  for (const x of xml.getElementsByTagName('*')) {
    if (x.nodeName === 'w:p' && !padre(x, 'w:tbl') && !padre(x, 'mc:Fallback')) lineas.push(parrafo(x))
    else if (x.nodeName === 'w:tr') lineas.push(fila(todos(x, 'w:tc').map((c) => todos(c, 'w:p').map(parrafo).join(' ').replace(/^[#-] /, '').trim())))
  }
  return lineas.filter(Boolean).join('\n')
}

function diapositiva(xml) {
  const texto = (x) => todos(x, 'a:p').map((p) => [...p.getElementsByTagName('*')].map((y) => (y.nodeName === 'a:t' ? y.textContent : y.nodeName === 'a:br' ? ' ' : '')).join('').trim()).filter(Boolean)
  const lineas = []
  for (const x of xml.getElementsByTagName('*')) {
    if (x.nodeName === 'p:sp') {
      const tipo = todos(x, 'p:ph')[0]?.getAttribute('type')
      if (['sldNum', 'dt', 'ftr'].includes(tipo)) continue
      const t = texto(x)
      if (['title', 'ctrTitle'].includes(tipo)) { if (t.length) lineas.unshift(`# ${t.join(' ')}`) } else lineas.push(...t.map((l) => `- ${l}`))
    } else if (x.nodeName === 'a:tr') lineas.push(fila(todos(x, 'a:tc').map((c) => texto(c).join(' '))))
  }
  return lineas.filter(Boolean).join('\n')
}

function odt(xml) {
  return [...xml.getElementsByTagName('*')].flatMap((x) => {
    if (x.nodeName === 'table:table-row') return [fila(todos(x, 'table:table-cell').map((c) => c.textContent.trim()))]
    if (!['text:h', 'text:p'].includes(x.nodeName) || padre(x, 'table:table')) return []
    const t = x.textContent.trim()
    return t ? [x.nodeName === 'text:h' ? `# ${t}` : padre(x, 'text:list-item') ? `- ${t}` : t] : []
  }).filter(Boolean).join('\n')
}

// ---------- PDF ----------
async function pdf(archivo, señal, avisa) {
  const P = await import('pdfjs-dist/legacy/build/pdf.min.mjs')
  P.GlobalWorkerOptions.workerSrc = lector('pdf.worker.min.mjs')
  const carga = P.getDocument({ data: new Uint8Array(await archivo.arrayBuffer()), wasmUrl: lector('wasm/'), standardFontDataUrl: lector('fuentes/'), cMapUrl: lector('cmaps/'), cMapPacked: true })
  let ocr
  try {
    const doc = await carga.promise, paginas = []
    for (let n = 1; n <= doc.numPages; n++) {
      parar(señal)
      avisa(`página ${n} de ${doc.numPages}`)
      const pagina = await doc.getPage(n), lineas = []
      let t = '', alto = 0
      const cierra = () => { if (t.trim()) lineas.push({ t, alto }); t = ''; alto = 0 }
      for (const x of (await pagina.getTextContent()).items) {
        t += x.str ?? ''
        if (x.str?.trim()) alto = Math.max(alto, x.height)
        if (x.hasEOL) cierra()
      }
      cierra()
      // Casi sin texto: es una página escaneada y se lee como una foto.
      if (lineas.reduce((s, l) => s + l.t.trim().length, 0) < 20) {
        const uno = pagina.getViewport({ scale: 1 })
        const viewport = pagina.getViewport({ scale: Math.min(3, 2400 / Math.max(uno.width, uno.height)) })
        const canvas = Object.assign(document.createElement('canvas'), { width: Math.ceil(viewport.width), height: Math.ceil(viewport.height) })
        await pagina.render({ canvas, viewport }).promise
        ocr ??= await crearOcr()
        const leidas = (await reconocer(ocr, canvas, señal)).split('\n').filter((l) => l.trim())
        if (leidas.length) lineas.splice(0, lineas.length, ...leidas.map((l) => ({ t: l, alto: 0 })))
        canvas.width = 0
      }
      paginas.push(lineas)
      pagina.cleanup()
    }
    return textoDePaginas(paginas)
  } finally { ocr?.terminate(); carga.destroy() }
}

// ---------- Fotos ----------
async function crearOcr() {
  const { createWorker } = (await import('tesseract.js')).default
  return createWorker('spa', 1, { workerPath: lector('ocr.worker.min.js'), corePath: lector('').replace(/\/$/, ''), langPath: lector('').replace(/\/$/, '') })
}
// Al cancelar no se espera a que termine la página: quien llama cierra el lector.
const reconocer = (ocr, imagen, señal) => new Promise((si, no) => {
  señal.addEventListener('abort', () => no(señal.reason), { once: true })
  ocr.recognize(imagen).then((r) => si(r.data.text), no)
})
async function foto(archivo, señal, avisa) {
  avisa('leyendo el texto de la foto')
  let mapa
  try { mapa = await createImageBitmap(archivo) } catch { falla('Este navegador no puede abrir esa foto. Pásala a JPG o PNG.') }
  const escala = Math.min(1, 3000 / Math.max(mapa.width, mapa.height))
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(mapa.width * escala), height: Math.round(mapa.height * escala) })
  canvas.getContext('2d').drawImage(mapa, 0, 0, canvas.width, canvas.height)
  mapa.close()
  const ocr = await crearOcr()
  try { return textoDePaginas([(await reconocer(ocr, canvas, señal)).split('\n').filter((l) => l.trim()).map((t) => ({ t, alto: 0 }))]) } finally { ocr.terminate() }
}
