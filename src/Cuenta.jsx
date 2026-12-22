import { useState } from 'react'
import { entrar, recuperar, registrar, salir, useNube } from './nube.js'

const TEXTO = { guardado: 'Guardado', guardando: 'Guardando…', sinred: 'Sin conexión', error: 'No se guarda' }
export function EstadoNube() {
  const n = useNube()
  if (n.fase === 'local' || n.fase === 'cargando') return null
  if (n.fase === 'fuera') return <a className="nube aviso-nube" href="#/ajustes">Entrar</a>
  return <a className={`nube ${n.sinc}`} href="#/ajustes" role="status"><i />{TEXTO[n.sinc]}</a>
}

const DETALLE = {
  guardado: 'Todo está guardado en la nube.',
  guardando: 'Subiendo los últimos cambios.',
  sinred: 'Sin conexión: puedes seguir y se subirá al volver.',
  error: 'La nube no responde. Tus cambios siguen en este navegador.',
}
export default function Cuenta() {
  const n = useNube()
  const [msg, setMsg] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const haz = async (f, bien = '') => { setOcupado(true); setMsg(''); const e = await f(); setOcupado(false); setMsg(e || bien) }
  if (n.fase === 'local') return <section className="panel formulario"><h2>Dónde se guarda</h2><p>En este navegador, automáticamente. Todavía no está conectada la nube, así que descarga una copia de vez en cuando.</p></section>
  if (n.fase === 'cargando') return <section className="panel"><p className="gris">Conectando…</p></section>
  if (n.fase === 'dentro') return (
    <section className="panel formulario"><h2>Tu cuenta</h2><p>{n.correo}<br /><span className="gris">{DETALLE[n.sinc]}</span></p>
      <div className="acciones"><button className="boton chico claro" disabled={ocupado} onClick={() => haz(salir)}>Salir</button></div>{msg && <p className="error" role="alert">{msg}</p>}</section>
  )
  const enviar = (e) => {
    e.preventDefault()
    const f = new FormData(e.target), correo = f.get('correo').trim(), clave = f.get('clave'), accion = e.nativeEvent.submitter?.value
    if (accion === 'olvido') return correo ? haz(() => recuperar(correo), 'Si la cuenta existe, te llegará un correo para cambiar la contraseña.') : setMsg('Escribe tu correo.')
    if (!correo || !clave) return setMsg('Escribe el correo y la contraseña.')
    haz(() => (accion === 'nueva' ? registrar : entrar)(correo, clave))
  }
  return (
    <form className="panel formulario" onSubmit={enviar} noValidate><h2>Guardar en la nube</h2>
      <p>Entra para tener lo mismo en todos tus dispositivos. Lo que ya has creado aquí se sube a tu cuenta.</p>
      <label>Correo<input name="correo" type="email" autoComplete="email" /></label>
      <label>Contraseña<input name="clave" type="password" autoComplete="current-password" /></label>
      {msg && <p role="alert">{msg}</p>}
      <div className="acciones"><button className="boton chico" value="entrar" disabled={ocupado}>Entrar</button><button className="boton chico claro" value="nueva" disabled={ocupado}>Crear cuenta</button><button className="enlace" value="olvido" disabled={ocupado}>He olvidado la contraseña</button></div>
    </form>
  )
}
