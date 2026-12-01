import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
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

export function LoginPage() {
  const navigate = useNavigate()
  const [dni, setDni] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (dni.trim() !== '00000001' || password !== 'BodyVisionDemo2026!') {
      setError('Las credenciales de demostración no coinciden.')
      return
    }
    sessionStorage.setItem('bv-demo-superadmin-session', 'active')
    navigate('/app', { replace: true })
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
          <p className="bv-kicker">ACCESO DE DEMOSTRACIÓN</p>
          <h2>Iniciar sesión</h2>
          <p className="bv-login-description">Ingresa con la cuenta ficticia de Superadmin para explorar el dashboard.</p>
          <div className="bv-auth-notice" role="note"><b>Cuenta de demostración · Superadmin</b><p>DNI: <strong>00000001</strong><br/>Contraseña: <strong>BodyVisionDemo2026!</strong></p><p>Cuenta pública de demostración: no es una identidad real ni protege datos.</p></div>
          <label>DNI<input value={dni} onChange={(event) => setDni(event.target.value)} inputMode="numeric" maxLength={8} autoComplete="username" placeholder="Ingresa el DNI de demostración" required/></label>
          <label>Contraseña<input value={password} onChange={(event) => setPassword(event.target.value)} type="password" autoComplete="current-password" placeholder="Ingresa la contraseña" required/></label>
          {error && <p className="bv-login-error" role="alert">{error}</p>}
          <button className="bv-login-submit" type="submit">Ingresar como Superadmin <span>→</span></button>
          <p className="bv-login-foot">Modo demostración: no se crea ningún usuario en Render ni se modifica la base de datos.</p>
        </form>
        <small className="bv-login-copyright">© 2026 BODYVISION IA · Todos los derechos reservados</small>
      </section>
    </main>
  )
}
