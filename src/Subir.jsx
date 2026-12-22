import { useEffect, useRef, useState } from 'react'
import { ACEPTA, leerArchivo } from './archivos.js'

export const MAX_APUNTES = 300000
export const nombreDe = (archivo) => archivo.replace(/\.[^.]+$/, '').replace(/[_\s]+/g, ' ').trim().slice(0, 120) || 'Apuntes'

// Botón para elegir archivos. Entrega el texto de cada uno: onTexto(nombre, texto) devuelve un aviso o nada.
export default function Subir({ children, onTexto, onOcupado }) {
  const [paso, setPaso] = useState('')
  const [lineas, setLineas] = useState([])
  const corte = useRef(null)
  useEffect(() => () => corte.current?.abort(), [])
  const elegir = async (e) => {
    const archivos = [...e.target.files].sort((x, y) => x.name.localeCompare(y.name, 'es', { numeric: true }))
    e.target.value = ''
    if (!archivos.length || corte.current) return
    const c = corte.current = new AbortController(), hechas = []
    setLineas([]); onOcupado?.(true)
    for (const [i, f] of archivos.entries()) {
      const di = (x) => setPaso(`${archivos.length > 1 ? `${i + 1} de ${archivos.length}. ` : ''}${f.name}${x ? `: ${x}` : ''}`)
      di('')
      try {
        const texto = await leerArchivo(f, c.signal, di)
        const aviso = onTexto(nombreDe(f.name), texto)
        hechas.push({ bien: !aviso, t: aviso ? `${f.name}: ${aviso}` : `${f.name}: añadido` })
      } catch (err) {
        if (c.signal.aborted) { hechas.push({ t: `${f.name}: cancelado` }); break }
        hechas.push({ t: `${f.name}: ${err.message}` })
      }
      setLineas([...hechas])
    }
    corte.current = null
    setLineas(hechas); setPaso(''); onOcupado?.(false)
  }
  return (
    <div className="subir">
      <div className="acciones">
        <label className={`boton chico claro archivo ${paso ? 'quieto' : ''}`}>{children}<input type="file" multiple accept={ACEPTA} disabled={!!paso} onChange={elegir} /></label>
        {paso ? <button type="button" className="boton chico claro" onClick={() => corte.current?.abort()}>Cancelar</button> : <small className="gris">PDF, Word, PowerPoint, texto o fotos</small>}
      </div>
      <div role="status">{paso && <p className="gris">Leyendo {paso}</p>}{lineas.map((l, i) => <p key={i} className={l.bien ? 'gris' : 'error'}>{l.t}</p>)}</div>
    </div>
  )
}
