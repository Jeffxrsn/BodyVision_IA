import { useEffect, useState } from 'react'
import { Link, Navigate, Route, Routes, useParams } from 'react-router-dom'
import { apiRequest, setTokenProvider } from '../../services/api'
import { accessToken, clearLocalSession } from '../../services/identity'
import Profiles from '../profiles/Profiles'
import Measurements from '../measurements/Measurements'
import Reports from '../reports/Reports'
import Simulations from '../simulations/Simulations'
import Capture from '../capture/Capture'
import FaceCamera from '../studio/FaceCamera'
import { StudioProvider, useStudio } from '../studio/session'
import { ConsentGuard } from './ConsentGuard'
import AccountAdministration from '../admin/AccountAdministration'

const purposes = { measurements: 'Registro de mediciones', body_capture: 'Captura corporal', face_capture: 'Captura facial' } as const
type Purpose = keyof typeof purposes
type Consent = { id:string; purpose:string; policy_version:string; revoked_at:string|null }

function ConsentPage() {
  const { id = '' } = useParams()
  const [items,setItems] = useState<Consent[]>([])
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const studio = useStudio()
  const base = '/profiles/'+encodeURIComponent(id)+'/consents'
  useEffect(()=>{
    let active=true
    apiRequest<Consent[]>(base).then(rows=>{if(active)setItems(rows)}).catch(e=>{if(active)setError(e.message)})
    return ()=>{active=false}
  },[base])
  async function change(purpose:Purpose, current?:Consent) {
    setBusy(true);setError('')
    try {
      const row=await apiRequest<Consent>(current ? base+'/'+current.id+'/revoke' : base, {
        method:'POST', body:current ? undefined : JSON.stringify({purpose,policy_version:'1.0'})
      })
      setItems(list=>[...list.filter(item=>item.id!==row.id),row])
      if(current) studio.clear(id)
    } catch(e) {setError(e instanceof Error ? e.message : 'Error al guardar el consentimiento.')}
    finally {setBusy(false)}
  }
  return <section className="panel"><h1>Consentimientos del expediente</h1><p>Registra cada finalidad únicamente tras recibir la autorización de la persona. Versión 1.0.</p>
    {error && <p role="alert">{error}</p>}
    {Object.entries(purposes).map(([key,label])=>{
      const purpose=key as Purpose
      const last=items.filter(row=>row.purpose===purpose).at(-1)
      const current=last && !last.revoked_at && last.policy_version==='1.0' ? last : undefined
      return <article key={key}><h2>{label}</h2><button className="button" disabled={busy} onClick={()=>change(purpose,current)}>{current?'Revocar':'Registrar autorización'}</button>
        {current && <Link className="button" to={purpose==='measurements' ? '/profiles/'+id+'/measurements' : '/'+(purpose==='body_capture'?'capture':'face')+'/'+id}>Abrir módulo</Link>}
      </article>
    })}
  </section>
}

function AuthorizedCapture({face=false}: {face?:boolean}) {
  const {profileId=''} = useParams()
  const purpose = face ? 'face_capture' : 'body_capture'
  return <ConsentGuard key={purpose+profileId} purpose={purpose} id={profileId}>
    {face ? <FaceCamera enterprise/> : <Capture enterprise/>}
  </ConsentGuard>
}

function ProductionRoutes() {
  const {id=''}=useParams()
  return <ConsentPage key={id}/>
}

export default function Production() {
  const [signed,setSigned]=useState(false)
  const [ready,setReady]=useState(false)
  const [role,setRole]=useState('')
  const [error,setError]=useState('')
  useEffect(()=>{
    const token=accessToken()
    if(!token){setSigned(false);setReady(true);return}
    setTokenProvider(async ()=>{
      const current=accessToken()
      if(!current){setSigned(false);throw Error('La sesión venció. Inicia sesión nuevamente.')}
      return current
    })
    apiRequest<{role:string}>('/auth/me').then(data=>{setRole(data.role);setSigned(true);setReady(true)}).catch(e=>{
      clearLocalSession();setTokenProvider(undefined);setSigned(false);setError(e.message);setReady(true)
    })
    return ()=>setTokenProvider(undefined)
  },[])
  if(!ready) return <main className="panel"><p>Verificando sesión…</p></main>
  if(!signed) return <Navigate to="/login" replace state={{message:error}}/>
  return <StudioProvider><div className="app-shell"><aside className="sidebar"><div className="brand">BODYVISION</div><nav>
    <Link to="/">Expedientes</Link><Link to="/reports">Reportes</Link><Link to="/simulations">Simulador</Link>
    {['SUPERADMIN','ADMIN'].includes(role) && <Link to="/admin">Administración</Link>}
    <button className="button" onClick={()=>{clearLocalSession();setTokenProvider(undefined);setSigned(false)}}>Cerrar sesión</button>
  </nav></aside>
  <main className="main-content"><Routes>
    <Route path="/" element={<Profiles demoMode={false}/>}/>
    <Route path="/profiles" element={<Profiles demoMode={false}/>}/>
    <Route path="/profiles/:id/consents" element={<ProductionRoutes/>}/>
    <Route path="/profiles/:id/measurements" element={<Measurements demoMode={false}/>}/>
    <Route path="/capture/:profileId" element={<AuthorizedCapture/>}/>
    <Route path="/face/:profileId" element={<AuthorizedCapture face/>}/>
    <Route path="/simulations/:profileId?" element={<Simulations enterprise/>}/>
    <Route path="/reports" element={<Reports/>}/>
    <Route path="/admin" element={(role === "SUPERADMIN" || role === "ADMIN") ? <AccountAdministration/> : <Navigate to="/" replace/>}/>
    <Route path="*" element={<Navigate to="/" replace/>}/>
  </Routes></main></div></StudioProvider>
}
