import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { apiRequest } from '../../services/api'
import { saveLocalSession } from '../../services/identity'
import './public-site.css'

export function LandingPage() {
  return (
    <main className="bv-public">
      <header className="bv-public-nav">
        <Link className="bv-public-brand" to="/landing"><span>BV</span><b>BODYVISION <i>IA</i></b></Link>
        <nav><a href="#plataforma">Plataforma</a><a href="#capacidades">Capacidades</a><Link className="bv-nav-login" to="/login">Acceso profesional <span>↗</span></Link></nav>
      </header>
      <section className="bv-hero">
        <div className="bv-hero-copy">
          <p className="bv-kicker"><span/> PLATAFORMA DE ANÁLISIS CORPORAL</p>
          <h1>Datos precisos.<br/><em>Decisiones mejor</em><br/>informadas.</h1>
          <p className="bv-hero-lead">Una plataforma para organizar expedientes, registrar mediciones y explorar herramientas de análisis visual en un entorno profesional.</p>
          <div className="bv-hero-actions"><Link className="bv-primary-cta" to="/login">Acceder a la plataforma <span>→</span></Link><a className="bv-secondary-cta" href="#plataforma">Conocer la plataforma</a></div>
          <div className="bv-trust-row"><span>01 / EXPEDIENTES</span><span>02 / MEDICIONES</span><span>03 / ANÁLISIS VISUAL</span></div>
        </div>
        <div className="bv-hero-visual" aria-label="Visualización abstracta de datos anatómicos">
          <div className="bv-orbit bv-orbit-one"/><div className="bv-orbit bv-orbit-two"/>
          <div className="bv-visual-core"><div className="bv-core-ring"/><div className="bv-core-dot"/><span>BV / 01</span></div>
          <div className="bv-float-card bv-card-top"><small>ANÁLISIS</small><b>Visualización 3D</b><span>Entorno interactivo</span></div>
          <div className="bv-float-card bv-card-bottom"><small>PLATAFORMA</small><b>Gestión centralizada</b><span>Datos organizados</span></div>
          <div className="bv-visual-index">BODYVISION IA <span>—</span> 2026</div>
        </div>
      </section>
      <section className="bv-capabilities" id="plataforma">
        <div><p className="bv-kicker">UNA VISIÓN INTEGRADA</p><h2>Herramientas conectadas<br/>en un mismo espacio.</h2></div>
        <p>BodyVision IA reúne flujos de trabajo para la gestión de expedientes, el registro de mediciones y la exploración de información visual.</p>
      </section>
      <section className="bv-feature-grid" id="capacidades">
        <article><span>01</span><h3>Expedientes</h3><p>Organización de perfiles y seguimiento de información registrada.</p></article>
        <article><span>02</span><h3>Mediciones</h3><p>Historial estructurado con unidades, métodos y fechas de registro.</p></article>
        <article><span>03</span><h3>Visualización</h3><p>Exploración interactiva de modelos anatómicos y herramientas visuales.</p></article>
      </section>
      <footer className="bv-public-footer"><Link className="bv-public-brand" to="/landing"><span>BV</span><b>BODYVISION <i>IA</i></b></Link><p>Herramientas de apoyo profesional. No sustituye la evaluación de un especialista.</p><Link to="/login">Acceso profesional →</Link></footer>
    </main>
  )
}

type LoginResponse = {access_token:string; token_type:string; expires_in:number; user:{role:string}}
export function LoginPage() {
  const [dni,setDni]=useState('')
  const [password,setPassword]=useState('')
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const navigate=useNavigate()
  const location=useLocation()
  const message=(location.state as {message?:string}|null)?.message
  async function submit(event:FormEvent) {
    event.preventDefault();setBusy(true);setError('')
    try {
      const result=await apiRequest<LoginResponse>('/auth/login',{method:'POST',body:JSON.stringify({dni,password})})
      saveLocalSession(result.access_token,result.expires_in)
      navigate('/',{replace:true})
    } catch(e) {setError(e instanceof Error?e.message:'No se pudo iniciar sesión.')}
    finally {setBusy(false)}
  }
  return (
    <main className="bv-login-shell">
      <aside className="bv-login-aside">
        <Link className="bv-public-brand" to="/landing"><span>BV</span><b>BODYVISION <i>IA</i></b></Link>
        <div className="bv-login-message"><p className="bv-kicker"><span/> ESPACIO PROFESIONAL</p><h1>Tu trabajo,<br/><em>en un solo lugar.</em></h1><p>Acceso centralizado a las herramientas de BodyVision IA.</p></div>
        <small>BODYVISION IA · ENTORNO PROFESIONAL</small>
      </aside>
      <section className="bv-login-main">
        <Link className="bv-back-link" to="/landing">← Volver al inicio</Link>
        <form className="bv-login-card" onSubmit={submit}>
          <div className="bv-login-symbol">BV</div>
          <p className="bv-kicker">ACCESO SEGURO</p>
          <h2>Iniciar sesión</h2>
          <p className="bv-login-description">Ingresa con las credenciales asignadas por el administrador.</p>
          {(error||message) && <div className="bv-auth-notice" role="alert"><b>No se pudo acceder</b><p>{error||message}</p></div>}
          <label htmlFor="bv-dni">DNI<input id="bv-dni" value={dni} onChange={e=>setDni(e.target.value.replace(/\D/g,'').slice(0,9))} inputMode="numeric" autoComplete="username" minLength={8} maxLength={9} required placeholder="Ingresa tu DNI"/></label>
          <label htmlFor="bv-password">Contraseña<input id="bv-password" value={password} onChange={e=>setPassword(e.target.value)} type="password" autoComplete="current-password" required placeholder="Ingresa tu contraseña"/></label>
          <button className="bv-login-submit" disabled={busy}>{busy?'Verificando…':'Iniciar sesión'} <span>→</span></button>
          <p className="bv-login-foot">¿Necesitas una cuenta? Solicítala al Superadministrador.</p>
        </form>
        <small className="bv-login-copyright">© 2026 BODYVISION IA · Todos los derechos reservados</small>
      </section>
    </main>
  )
}
