import { useEffect, useState, type FormEvent } from 'react'
import { apiRequest } from '../../services/api'

type Account={id:string;dni_masked:string;display_name:string;role:string;active:boolean;created_at:string}
const roles=[['PROFESIONAL','Profesional'],['SUPERVISOR','Supervisor'],['ADMIN','Administrador'],['SUPERADMIN','Superadministrador']]
export default function AccountAdministration(){
 const [rows,setRows]=useState<Account[]>([])
 const [role,setRole]=useState('PROFESIONAL')
 const [dni,setDni]=useState('')
 const [name,setName]=useState('')
 const [password,setPassword]=useState('')
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 const [busy,setBusy]=useState(false)
 async function refresh(){const data=await apiRequest<Account[]>('/auth/accounts');setRows(data)}
 useEffect(()=>{refresh().catch(e=>setError(e.message))},[])
 async function create(e:FormEvent){e.preventDefault();setBusy(true);setError('');setNotice('');try{await apiRequest('/auth/accounts',{method:'POST',body:JSON.stringify({dni,display_name:name,password,role})});setDni('');setName('');setPassword('');setNotice('Cuenta creada correctamente.');await refresh()}catch(e){setError(e instanceof Error?e.message:'No se pudo crear la cuenta.')}finally{setBusy(false)}}
 async function update(row:Account,patch:Record<string,unknown>){setError('');setNotice('');try{await apiRequest('/auth/accounts/'+row.id,{method:'PATCH',body:JSON.stringify(patch)});setNotice('Cuenta actualizada.');await refresh()}catch(e){setError(e instanceof Error?e.message:'No se pudo actualizar la cuenta.')}}
 async function disable(row:Account){if(!confirm('¿Desactivar la cuenta de '+row.display_name+'?'))return;setError('');try{await apiRequest('/auth/accounts/'+row.id,{method:'DELETE'});setNotice('Cuenta desactivada.');await refresh()}catch(e){setError(e instanceof Error?e.message:'No se pudo desactivar la cuenta.')}}
 return <div><header className="page-header"><div><p className="eyebrow">CONTROL DE ACCESO</p><h1>Administración de cuentas</h1><p>Gestiona usuarios, roles y estado de acceso.</p></div></header>
 {error&&<div className="alert error" role="alert">{error}</div>}{notice&&<div className="alert" role="status">{notice}</div>}
 <section className="panel"><h2>Crear cuenta</h2><form onSubmit={create} className="admin-grid">
 <label>DNI<input required inputMode="numeric" minLength={8} maxLength={9} value={dni} onChange={e=>setDni(e.target.value.replace(/\D/g,'').slice(0,9))}/></label>
 <label>Nombre completo<input required minLength={2} maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></label>
 <label>Contraseña temporal<input required type="password" minLength={12} maxLength={128} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
 <label>Rol<select value={role} onChange={e=>setRole(e.target.value)}>{roles.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
 <button className="button primary" disabled={busy}>{busy?'Creando…':'Crear cuenta'}</button></form></section>
 <section className="panel"><h2>Cuentas registradas ({rows.length})</h2>
 <div className="table-wrap"><table><thead><tr><th>Usuario</th><th>DNI</th><th>Rol</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>
 {rows.map(row=><tr key={row.id}><td>{row.display_name}</td><td>{row.dni_masked}</td><td><select aria-label={'Rol de '+row.display_name} value={row.role} onChange={e=>update(row,{role:e.target.value})}>{roles.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></td><td>{row.active?'Activo':'Desactivado'}</td><td><button className="button" disabled={!row.active} onClick={()=>{const next=prompt('Nombre completo:',row.display_name);if(next)update(row,{display_name:next})}}>Editar nombre</button> <button className="button" disabled={!row.active} onClick={()=>{const next=prompt('Nueva contraseña (mínimo 12 caracteres):');if(next)update(row,{password:next})}}>Restablecer contraseña</button> <button className="button" disabled={!row.active} onClick={()=>disable(row)}>Desactivar</button></td></tr>)}
 {rows.length===0&&<tr><td colSpan={5}>No hay cuentas registradas.</td></tr>}
 </tbody></table></div></section></div>
}
