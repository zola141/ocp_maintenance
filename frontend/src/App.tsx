import { FormEvent, useEffect, useRef, useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { BarChart3, Boxes, ClipboardCheck, LayoutDashboard, LogOut, Settings, Truck, Users, Wrench, BrainCircuit, FileText, Bell } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis, PieChart, Pie, Cell } from 'recharts'
import axios from 'axios'
import { api } from './services/api'
import './forms.css'

type Dashboard = {
  total_machines:number; operational_machines:number; machines_under_maintenance:number; machines_stopped:number;
  open_interventions:number; daily_reports:number; spare_parts_available:number; low_stock_alerts:number;
  machine_availability:{status:string;value:number}[]; monthly_breakdowns:{month:string;value:number}[]; demo_notice:string
}
type MachineOption = { id:number; code:string; name:string }
type UserOption = { id:number; full_name:string; role:string }
type SparePart = { id:number; reference:string; name:string; category:string|null; quantity:number; minimum_stock:number; unit:string; status:string }
type DowntimeFormRow = { time:string; duration_minutes:string; cause:string; category:string; action:string }
type ParameterFormRow = { name:string; value:string; unit:string; status:string }
const defaultTechnicalParameters:ParameterFormRow[]=[
  {name:'Température moteur',value:'',unit:'°C',status:''},
  {name:'Pression hydraulique',value:'',unit:'bar',status:''},
  {name:"Niveau d'huile",value:'',unit:'%',status:''},
  {name:'Intensité électrique',value:'',unit:'A',status:''},
  {name:'Tension électrique',value:'',unit:'V',status:''},
  {name:'Vibrations',value:'',unit:'mm/s',status:''},
  {name:'Pression / débit',value:'',unit:'',status:''},
  {name:'Roulements et moteurs',value:'',unit:'',status:''},
]

function apiError(error:unknown,fallback:string) {
  if(axios.isAxiosError(error)) {
    const detail=error.response?.data?.detail
    if(typeof detail==='string')return detail
    if(Array.isArray(detail))return detail.map((item:{msg?:string})=>item.msg).filter(Boolean).join(', ')||fallback
  }
  return fallback
}

function FormDialog({title,onClose,children}:{title:string;onClose:()=>void;children:React.ReactNode}) {
  return <div className="modal-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget)onClose()}}>
    <section className="form-dialog" role="dialog" aria-modal="true" aria-label={title} onKeyDown={event=>{if(event.key==='Escape')onClose()}}>
      <div className="form-dialog-heading"><h2>{title}</h2><button type="button" className="dialog-close" onClick={onClose} aria-label="Fermer">×</button></div>
      {children}
    </section>
  </div>
}

const nav = [
  ['/', 'Tableau de bord', LayoutDashboard], ['/machines','Équipements',Truck], ['/reports','Rapports journaliers',ClipboardCheck],
  ['/warehouse','Magasin',Boxes], ['/interventions','Interventions',Wrench], ['/plans','Maintenance préventive',Settings],
  ['/ai','Maintenance prédictive',BrainCircuit], ['/documents','Documents',FileText]
] as const

function Login({onLogin}:{onLogin:(role:string,name:string)=>void}) {
  const [email,setEmail]=useState('admin@ocp.demo'); const [password,setPassword]=useState('Admin123!'); const [error,setError]=useState('')
  const submit=async(e:FormEvent)=>{e.preventDefault();try{const {data}=await api.post('/auth/login',{email,password});localStorage.setItem('ocp_token',data.access_token);onLogin(data.role,data.full_name)}catch(error){setError(apiError(error,'Impossible de contacter le serveur. Vérifiez la connexion à l’API et réessayez.'))}}
  return <div className="login"><div className="login-brand"><div className="brand-mark">OCP</div><h1>Smart Maintenance</h1><p>Plateforme industrielle de maintenance</p></div><form onSubmit={submit}><h2>Connexion sécurisée</h2>{error&&<div className="error">{error}</div>}<label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label>Mot de passe<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required/></label><button>Se connecter</button><small>Démonstration : admin@ocp.demo / Admin123!</small></form></div>
}

function Shell({name,role,onLogout}:{name:string;role:string;onLogout:()=>void}) {
  const loc=useLocation()
  const [alertsOpen,setAlertsOpen]=useState(false)
  const [summary,setSummary]=useState<Pick<Dashboard,'open_interventions'|'low_stock_alerts'>|null>(null)
  const [alertError,setAlertError]=useState('')
  useEffect(()=>{
    api.get('/dashboard').then(({data})=>setSummary(data)).catch(()=>setAlertError('Impossible de charger les alertes.'))
  },[])
  const alertCount=(summary?.open_interventions||0)+(summary?.low_stock_alerts||0)
  const initials=name.split(/\s+/).map(part=>part[0]).slice(0,2).join('').toUpperCase()
  return <div className="shell"><aside><div className="side-brand"><div className="brand-mark small">OCP</div><div><b>Smart</b><span>Maintenance</span></div></div><nav>{nav.map(([path,label,Icon])=>{const active=loc.pathname===path;return <Link className={active?'active':''} key={path} to={path}><Icon size={19}/><span>{label}</span></Link>})}</nav><button className="logout" onClick={onLogout}><LogOut size={18}/>Déconnexion</button></aside><main><header><div className="breadcrumbs">OCP / <b>{nav.find(n=>n[0]===loc.pathname)?.[1]||'Application'}</b></div><div className="top-actions"><div className="notification-wrap"><button className="icon-button" aria-label="Afficher les alertes" aria-expanded={alertsOpen} onClick={()=>setAlertsOpen(open=>!open)}><Bell size={19}/>{alertCount>0&&<i>{alertCount}</i>}</button>{alertsOpen&&<div className="notification-panel"><h3>Alertes</h3>{alertError?<p role="alert">{alertError}</p>:!summary?<p>Chargement…</p>:alertCount===0?<p>Aucune alerte pour le moment.</p>:<>{summary.low_stock_alerts>0&&<p>{summary.low_stock_alerts} alerte(s) de stock bas</p>}{summary.open_interventions>0&&<p>{summary.open_interventions} intervention(s) ouverte(s)</p>}</>}</div>}</div><div className="avatar">{initials}</div><div><b>{name}</b><span>{role}</span></div></div></header><div className="content"><Routes><Route path="/" element={<Dashboard/>}/><Route path="/machines" element={<Machines/>}/><Route path="/reports" element={<Reports/>}/><Route path="/warehouse" element={<Warehouse/>}/><Route path="/interventions" element={<Interventions/>}/><Route path="/plans" element={<Plans/>}/><Route path="/ai" element={<AI/>}/><Route path="/documents" element={<Documents/>}/><Route path="*" element={<Navigate to="/" replace/>}/></Routes></div></main></div>
}

function Stat({label,value,color}:{label:string;value:number;color:string}){return <div className="stat"><div className="stat-icon" style={{background:color+'18',color}}><BarChart3 size={21}/></div><div><span>{label}</span><strong>{value}</strong></div></div>}

function exportDashboardReport(data:Dashboard) {
  const rows = [
    ['Rapport OCP Smart Maintenance'],
    ['Généré le', new Date().toLocaleString('fr-FR')],
    [],
    ['Indicateur', 'Valeur'],
    ['Équipements', data.total_machines],
    ['Opérationnels', data.operational_machines],
    ['Sous maintenance', data.machines_under_maintenance],
    ['Arrêtés', data.machines_stopped],
    ['Interventions ouvertes', data.open_interventions],
    ['Rapports journaliers', data.daily_reports],
    ['Pièces disponibles', data.spare_parts_available],
    ['Alertes de stock bas', data.low_stock_alerts],
    [],
    ['Disponibilité des équipements', 'Nombre'],
    ...data.machine_availability.map(item => [item.status, item.value]),
    [],
    ['Pannes mensuelles', 'Nombre'],
    ...data.monthly_breakdowns.map(item => [item.month, item.value])
  ]
  const csv = rows
    .map(row => row.map(value => `"${String(value ?? '').replace(/"/g, '""')}"`).join(';'))
    .join('\r\n')
  const file = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = `rapport-maintenance-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function Dashboard(){
  const [d,setD]=useState<Dashboard|null>(null)
  useEffect(()=>{api.get('/dashboard').then(r=>setD(r.data)).catch(()=>setD({total_machines:2,operational_machines:1,machines_under_maintenance:1,machines_stopped:0,open_interventions:0,daily_reports:0,spare_parts_available:0,low_stock_alerts:0,machine_availability:[{status:'Opérationnels',value:1},{status:'Maintenance',value:1}],monthly_breakdowns:[{month:'Jan',value:4},{month:'Fév',value:3},{month:'Mar',value:5}],demo_notice:'Données DEMO'}))},[])
  if(!d)return <div className="loading">Chargement...</div>
  const colors=['#16a34a','#f59e0b','#ef4444']
  return <><div className="page-title"><div><h1>Tableau de bord</h1><p>Vue d'ensemble des opérations de maintenance</p></div><button className="primary" onClick={()=>exportDashboardReport(d)}>Exporter le rapport</button></div><div className="stats"><Stat label="Équipements" value={d.total_machines} color="#1d4ed8"/><Stat label="Opérationnels" value={d.operational_machines} color="#16a34a"/><Stat label="Sous maintenance" value={d.machines_under_maintenance} color="#f59e0b"/><Stat label="Interventions ouvertes" value={d.open_interventions} color="#ef4444"/><Stat label="Rapports journaliers" value={d.daily_reports} color="#6366f1"/><Stat label="Pièces disponibles" value={d.spare_parts_available} color="#0d9488"/></div><div className="demo">{d.demo_notice}</div><div className="grid2"><section className="panel"><h3>Disponibilité des équipements</h3><ResponsiveContainer width="100%" height={230}><PieChart><Pie data={d.machine_availability} dataKey="value" nameKey="status" innerRadius={55} outerRadius={82}>{d.machine_availability.map((_,i)=><Cell key={i} fill={colors[i]}/>)}</Pie><Tooltip/><Legend/></PieChart></ResponsiveContainer></section><section className="panel"><h3>Pannes mensuelles — données DEMO</h3><ResponsiveContainer width="100%" height={230}><BarChart data={d.monthly_breakdowns}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="month"/><YAxis/><Tooltip/><Bar dataKey="value" fill="#1e3a5f" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></section></div></>
}

function Machines(){
  const [rows,setRows]=useState<any[]>([])
  const [formOpen,setFormOpen]=useState(false)
  const [saving,setSaving]=useState(false)
  const [formError,setFormError]=useState('')
  const [loadError,setLoadError]=useState('')
  useEffect(()=>{api.get('/machines').then(r=>setRows(r.data)).catch(()=>setLoadError('Impossible de charger les équipements.'))},[])
  const createMachine=async(e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault()
    setSaving(true)
    setFormError('')
    const form=new FormData(e.currentTarget)
    const payload={
      code:String(form.get('code')).trim(),
      name:String(form.get('name')).trim(),
      machine_type:String(form.get('machine_type')).trim(),
      manufacturer:String(form.get('manufacturer')).trim()||null,
      model:String(form.get('model')).trim()||null,
      serial_number:String(form.get('serial_number')).trim()||null,
      department:String(form.get('department')).trim()||null,
      location:String(form.get('location')).trim()||null,
      installation_date:String(form.get('installation_date'))||null,
      operating_hours:Number(form.get('operating_hours')),
      status:String(form.get('status')),
      technical_specs:String(form.get('technical_specs')).trim()||null
    }
    try{
      const {data}=await api.post('/machines',payload)
      setRows(current=>[...current,data])
      setFormOpen(false)
      setLoadError('')
    }catch(error){
      setFormError(apiError(error,'Échec de la création de l’équipement.'))
    }finally{
      setSaving(false)
    }
  }
  return <ActionPage title="Équipements" action="Ajouter un équipement" onAction={()=>{setFormOpen(true);setFormError('')}}>
    {formOpen&&<FormDialog title="Ajouter un équipement" onClose={()=>{setFormOpen(false);setFormError('')}}>
      <form onSubmit={createMachine}>
        <div className="form-grid">
          <label className="form-field">Code *<input name="code" required autoFocus/></label>
          <label className="form-field">Nom *<input name="name" required/></label>
          <label className="form-field">Type *<input name="machine_type" required/></label>
          <label className="form-field">Fabricant<input name="manufacturer"/></label>
          <label className="form-field">Modèle<input name="model"/></label>
          <label className="form-field">N° de série<input name="serial_number"/></label>
          <label className="form-field">Département<input name="department"/></label>
          <label className="form-field">Emplacement<input name="location"/></label>
          <label className="form-field">Date d’installation<input name="installation_date" type="date"/></label>
          <label className="form-field">Heures de fonctionnement<input name="operating_hours" type="number" min="0" step="0.1" defaultValue="0"/></label>
          <label className="form-field">État<select name="status" defaultValue="Operational"><option value="Operational">Opérationnel</option><option value="Under maintenance">En maintenance</option><option value="Stopped">Arrêté</option><option value="Out of service">Hors service</option></select></label>
          <label className="form-field">Spécifications techniques<textarea name="technical_specs"/></label>
        </div>
        {formError&&<div className="form-error" role="alert">{formError}</div>}
        <div className="form-actions">
          <button className="button-secondary" type="button" onClick={()=>{setFormOpen(false);setFormError('')}}>Annuler</button>
          <button className="primary" type="submit" disabled={saving}>{saving?'Enregistrement…':'Enregistrer l’équipement'}</button>
        </div>
      </form>
    </FormDialog>}
    {loadError&&<p className="form-error" role="alert">{loadError}</p>}
    <div className="table-wrap"><table><thead><tr><th>Code</th><th>Équipement</th><th>Type</th><th>Département</th><th>État</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.code}</td><td><b>{r.name}</b><small>{r.manufacturer} {r.model}</small></td><td>{r.machine_type}</td><td>{r.department||'—'}</td><td><span className={'badge '+(r.status==='Operational'?'green':'orange')}>{r.status}</span></td></tr>)}</tbody></table></div>
  </ActionPage>
}
function Reports(){
  const [rows,setRows]=useState<any[]>([])
  const [machines,setMachines]=useState<MachineOption[]>([])
  const [users,setUsers]=useState<UserOption[]>([])
  const [open,setOpen]=useState(false)
  const [selected,setSelected]=useState<any|null>(null)
  const [saving,setSaving]=useState(false)
  const [error,setError]=useState('')
  const [kpiValues,setKpiValues]=useState({scheduled_hours:'24',operating_hours:'0',production_actual:'0',production_target:'0'})
  const [downtimeRows,setDowntimeRows]=useState<DowntimeFormRow[]>([])
  const [parameterRows,setParameterRows]=useState<ParameterFormRow[]>(defaultTechnicalParameters)
  useEffect(()=>{
    Promise.all([api.get('/reports'),api.get('/machines'),api.get('/auth/users')])
      .then(([reports,machineList,userList])=>{setRows(reports.data);setMachines(machineList.data);setUsers(userList.data)})
      .catch(()=>setError('Impossible de charger les rapports ou les listes nécessaires.'))
  },[])
  const updateDowntime=(index:number,field:keyof DowntimeFormRow,value:string)=>{
    setDowntimeRows(current=>current.map((row,rowIndex)=>rowIndex===index?{...row,[field]:value}:row))
  }
  const updateParameter=(index:number,field:keyof ParameterFormRow,value:string)=>{
    setParameterRows(current=>current.map((row,rowIndex)=>rowIndex===index?{...row,[field]:value}:row))
  }
  const createReport=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault()
    setSaving(true)
    setError('')
    const form=new FormData(event.currentTarget)
    const hoursStart=Number(form.get('hours_start'))
    const hoursEnd=Number(form.get('hours_end'))
    if(hoursEnd<hoursStart){setError('Les heures de fin doivent être supérieures ou égales aux heures de début.');setSaving(false);return}
    const downtimeEntries=downtimeRows
      .filter(row=>row.time||row.duration_minutes||row.cause.trim()||row.action.trim())
      .map(row=>({time:row.time||null,duration_minutes:Number(row.duration_minutes)||0,cause:row.cause.trim()||'Cause non précisée',category:row.category||null,action:row.action.trim()||null}))
    const technicalParameters=parameterRows
      .filter(row=>row.name.trim()&&row.value.trim())
      .map(row=>({name:row.name.trim(),value:row.value.trim(),unit:row.unit.trim()||null,status:row.status||null}))
    const downtimeTotal=downtimeEntries.reduce((total,row)=>total+row.duration_minutes,0)
    const safetyFollowed=String(form.get('safety_instructions_followed'))
    const ppeWorn=String(form.get('ppe_worn'))
    const payload={
      report_number:`RPT-${Date.now()}`,
      report_date:String(form.get('report_date')),
      shift:String(form.get('shift')),
      machine_id:Number(form.get('machine_id')),
      technician_id:Number(form.get('technician_id')),
      hours_start:hoursStart,
      hours_end:hoursEnd,
      machine_status:String(form.get('machine_status')),
      downtime_minutes:downtimeTotal,
      department:String(form.get('department')).trim()||null,
      observations:String(form.get('observations')).trim()||null,
      activities:[],
      details:{
        site_zone:String(form.get('site_zone')).trim()||null,
        operator_name:String(form.get('operator_name')).trim()||null,
        shift_leader:String(form.get('shift_leader')).trim()||null,
        scheduled_hours:Number(form.get('scheduled_hours')),
        operating_hours:Number(form.get('operating_hours')),
        machine_start_time:String(form.get('machine_start_time'))||null,
        machine_stop_time:String(form.get('machine_stop_time'))||null,
        production_actual:Number(form.get('production_actual')),
        production_target:Number(form.get('production_target')),
        production_unit:String(form.get('production_unit')),
        production_cycles:Number(form.get('production_cycles'))||0,
        downtime_entries:downtimeEntries,
        maintenance_work:String(form.get('maintenance_work')).trim()||null,
        parts_replaced:String(form.get('parts_replaced')).trim()||null,
        anomalies_detected:String(form.get('anomalies_detected')).trim()||null,
        mechanical_interventions:String(form.get('mechanical_interventions')).trim()||null,
        electrical_interventions:String(form.get('electrical_interventions')).trim()||null,
        lubrication:String(form.get('lubrication')).trim()||null,
        critical_equipment_state:String(form.get('critical_equipment_state')).trim()||null,
        technical_parameters:technicalParameters,
        safety_incidents:Number(form.get('safety_incidents'))||0,
        dangerous_situations:String(form.get('dangerous_situations')).trim()||null,
        safety_instructions_followed:safetyFollowed===''?null:safetyFollowed==='true',
        ppe_worn:ppeWorn===''?null:ppeWorn==='true',
        hse_anomalies:String(form.get('hse_anomalies')).trim()||null,
        hse_corrective_actions:String(form.get('hse_corrective_actions')).trim()||null,
        fuel_consumption:Number(form.get('fuel_consumption'))||0,
        fuel_unit:String(form.get('fuel_unit')),
        electricity_consumption_kwh:Number(form.get('electricity_consumption_kwh'))||0,
        lubricant_consumption:Number(form.get('lubricant_consumption'))||0,
        lubricant_unit:String(form.get('lubricant_unit')),
        consumables_used:String(form.get('consumables_used')).trim()||null,
        problems_encountered:String(form.get('problems_encountered')).trim()||null,
        probable_causes:String(form.get('probable_causes')).trim()||null,
        corrective_actions:String(form.get('corrective_actions')).trim()||null,
        next_shift_recommendations:String(form.get('next_shift_recommendations')).trim()||null,
        planned_work:String(form.get('planned_work')).trim()||null,
        operator_signature:String(form.get('operator_signature')).trim()||null,
        shift_leader_signature:String(form.get('shift_leader_signature')).trim()||null,
        maintenance_manager_signature:String(form.get('maintenance_manager_signature')).trim()||null,
        production_manager_signature:String(form.get('production_manager_signature')).trim()||null
      }
    }
    try{
      const {data}=await api.post('/reports',payload)
      const machine=machines.find(item=>item.id===payload.machine_id)
      setRows(current=>[{id:data.id,...payload,details:data.details,machine_code:machine?.code,machine_name:machine?.name,status:data.status},...current])
      setOpen(false)
    }catch(error){setError(apiError(error,'Échec de la création du rapport.'))}
    finally{setSaving(false)}
  }
  const availability=Number(kpiValues.scheduled_hours)>0?(Number(kpiValues.operating_hours)/Number(kpiValues.scheduled_hours)*100).toFixed(1):'—'
  const productionAchievement=Number(kpiValues.production_target)>0?(Number(kpiValues.production_actual)/Number(kpiValues.production_target)*100).toFixed(1):'—'
  const productionVariance=(Number(kpiValues.production_actual)-Number(kpiValues.production_target)).toFixed(1)
  return <ActionPage title="Rapports journaliers" action="Nouveau rapport" onAction={()=>{setOpen(true);setError('');setDowntimeRows([{time:'',duration_minutes:'',cause:'',category:'',action:''}]);setParameterRows(defaultTechnicalParameters.map(row=>({...row})));setKpiValues({scheduled_hours:'24',operating_hours:'0',production_actual:'0',production_target:'0'})}}>
    {open&&<FormDialog title="Nouveau rapport journalier" onClose={()=>{setOpen(false);setError('')}}>
      <form onSubmit={createReport}>
        <section className="report-form-section"><h3>1. Informations générales</h3><div className="form-grid">
          <label className="form-field">Date *<input name="report_date" type="date" defaultValue={new Date().toISOString().slice(0,10)} required/></label>
          <label className="form-field">Site / zone<input name="site_zone" placeholder="Mine, usine, atelier…"/></label>
          <label className="form-field">Département<input name="department"/></label>
          <label className="form-field">Machine OCP *<select name="machine_id" required defaultValue=""><option value="" disabled>Choisir une machine</option>{machines.map(machine=><option key={machine.id} value={machine.id}>{machine.code} — {machine.name}</option>)}</select></label>
          <label className="form-field">Opérateur<input name="operator_name"/></label>
          <label className="form-field">Technicien responsable *<select name="technician_id" required defaultValue=""><option value="" disabled>Choisir un responsable</option>{users.map(user=><option key={user.id} value={user.id}>{user.full_name} ({user.role})</option>)}</select></label>
          <label className="form-field">Chef d’équipe<input name="shift_leader"/></label>
          <label className="form-field">Shift *<select name="shift" defaultValue="DAY" required><option value="DAY">Jour</option><option value="NIGHT">Nuit</option></select></label>
        </div></section>
        <section className="report-form-section"><h3>2. Fonctionnement et disponibilité</h3><div className="form-grid">
          <label className="form-field">État général *<select name="machine_status" defaultValue="Operational"><option value="Operational">En marche</option><option value="Under maintenance">En maintenance</option><option value="Stopped">À l’arrêt</option></select></label>
          <label className="form-field">Démarrage<input name="machine_start_time" type="time"/></label>
          <label className="form-field">Arrêt<input name="machine_stop_time" type="time"/></label>
          <label className="form-field">Compteur début (h) *<input name="hours_start" type="number" min="0" step="0.1" defaultValue="0" required/></label>
          <label className="form-field">Compteur fin (h) *<input name="hours_end" type="number" min="0" step="0.1" defaultValue="0" required/></label>
          <label className="form-field">Heures prévues<input name="scheduled_hours" type="number" min="0" step="0.1" value={kpiValues.scheduled_hours} onChange={event=>setKpiValues(current=>({...current,scheduled_hours:event.target.value}))}/></label>
          <label className="form-field">Heures de fonctionnement<input name="operating_hours" type="number" min="0" step="0.1" value={kpiValues.operating_hours} onChange={event=>setKpiValues(current=>({...current,operating_hours:event.target.value}))}/></label>
        </div><div className="report-kpis"><div><span>Disponibilité calculée</span><strong>{availability}{availability==='—'?'':'%'}</strong></div><div><span>Arrêt total détaillé</span><strong>{downtimeRows.reduce((total,row)=>total+(Number(row.duration_minutes)||0),0)} min</strong></div></div></section>
        <section className="report-form-section"><h3>3. Production journalière</h3><div className="form-grid">
          <label className="form-field">Production réalisée<input name="production_actual" type="number" min="0" step="0.1" value={kpiValues.production_actual} onChange={event=>setKpiValues(current=>({...current,production_actual:event.target.value}))}/></label>
          <label className="form-field">Objectif journalier<input name="production_target" type="number" min="0" step="0.1" value={kpiValues.production_target} onChange={event=>setKpiValues(current=>({...current,production_target:event.target.value}))}/></label>
          <label className="form-field">Unité<select name="production_unit" defaultValue="tonnes"><option value="tonnes">Tonnes</option><option value="heures">Heures</option><option value="unités">Unités</option><option value="m³">m³</option></select></label>
          <label className="form-field">Cycles réalisés<input name="production_cycles" type="number" min="0" step="1" defaultValue="0"/></label>
        </div><div className="report-kpis"><div><span>Écart à l’objectif</span><strong>{productionVariance}</strong></div><div><span>Réalisation calculée</span><strong>{productionAchievement}{productionAchievement==='—'?'':'%'}</strong></div></div></section>
        <section className="report-form-section"><h3>4. Suivi des arrêts</h3>{downtimeRows.map((row,index)=><div className="repeatable-report-row" key={`downtime-${index}`}>
          <label className="form-field">Heure<input type="time" value={row.time} onChange={event=>updateDowntime(index,'time',event.target.value)}/></label>
          <label className="form-field">Durée (min)<input type="number" min="0" value={row.duration_minutes} onChange={event=>updateDowntime(index,'duration_minutes',event.target.value)}/></label>
          <label className="form-field">Cause<input value={row.cause} onChange={event=>updateDowntime(index,'cause',event.target.value)} placeholder="Panne mécanique…"/></label>
          <label className="form-field">Catégorie<select value={row.category} onChange={event=>updateDowntime(index,'category',event.target.value)}><option value="">Choisir</option><option value="mechanical">Mécanique</option><option value="electrical">Électrique</option><option value="production">Attente production</option><option value="maintenance">Maintenance</option><option value="other">Autre</option></select></label>
          <label className="form-field">Action réalisée<input value={row.action} onChange={event=>updateDowntime(index,'action',event.target.value)}/></label>
          <button className="button-secondary remove-row" type="button" onClick={()=>setDowntimeRows(current=>current.filter((_,rowIndex)=>rowIndex!==index))}>Supprimer</button>
        </div>)}<button className="button-secondary add-row" type="button" onClick={()=>setDowntimeRows(current=>[...current,{time:'',duration_minutes:'',cause:'',category:'',action:''}])}>Ajouter un arrêt</button></section>
        <section className="report-form-section"><h3>5. Maintenance et interventions</h3><div className="form-grid">
          <label className="form-field">Travaux réalisés<textarea name="maintenance_work"/></label>
          <label className="form-field">Pièces remplacées<textarea name="parts_replaced"/></label>
          <label className="form-field">Anomalies détectées<textarea name="anomalies_detected"/></label>
          <label className="form-field">Interventions mécaniques<textarea name="mechanical_interventions"/></label>
          <label className="form-field">Interventions électriques<textarea name="electrical_interventions"/></label>
          <label className="form-field">Lubrification et graissage<textarea name="lubrication"/></label>
          <label className="form-field">État des équipements critiques<textarea name="critical_equipment_state"/></label>
        </div></section>
        <section className="report-form-section"><h3>6. Paramètres techniques</h3><p className="form-hint">Renseignez les paramètres pertinents pour la machine sélectionnée; les autres peuvent rester vides.</p>{parameterRows.map((row,index)=><div className="repeatable-report-row parameter-row" key={`parameter-${index}`}>
          <label className="form-field">Paramètre<input value={row.name} onChange={event=>updateParameter(index,'name',event.target.value)}/></label>
          <label className="form-field">Valeur<input value={row.value} onChange={event=>updateParameter(index,'value',event.target.value)}/></label>
          <label className="form-field">Unité<input value={row.unit} onChange={event=>updateParameter(index,'unit',event.target.value)}/></label>
          <label className="form-field">État<select value={row.status} onChange={event=>updateParameter(index,'status',event.target.value)}><option value="">Non renseigné</option><option value="normal">Normal</option><option value="warning">À surveiller</option><option value="critical">Critique</option></select></label>
          <button className="button-secondary remove-row" type="button" onClick={()=>setParameterRows(current=>current.filter((_,rowIndex)=>rowIndex!==index))}>Supprimer</button>
        </div>)}<button className="button-secondary add-row" type="button" onClick={()=>setParameterRows(current=>[...current,{name:'',value:'',unit:'',status:''}])}>Ajouter un paramètre</button></section>
        <section className="report-form-section"><h3>7. Sécurité (HSE)</h3><div className="form-grid">
          <label className="form-field">Incidents / accidents<input name="safety_incidents" type="number" min="0" step="1" defaultValue="0"/></label>
          <label className="form-field">Consignes de sécurité respectées ?<select name="safety_instructions_followed" defaultValue=""><option value="">Non renseigné</option><option value="true">Oui</option><option value="false">Non</option></select></label>
          <label className="form-field">Port des EPI ?<select name="ppe_worn" defaultValue=""><option value="">Non renseigné</option><option value="true">Oui</option><option value="false">Non</option></select></label>
          <label className="form-field">Situations dangereuses<textarea name="dangerous_situations"/></label>
          <label className="form-field">Anomalies HSE<textarea name="hse_anomalies"/></label>
          <label className="form-field">Actions correctives HSE<textarea name="hse_corrective_actions"/></label>
        </div></section>
        <section className="report-form-section"><h3>8. Consommations</h3><div className="form-grid">
          <label className="form-field">Carburant<input name="fuel_consumption" type="number" min="0" step="0.1" defaultValue="0"/></label>
          <label className="form-field">Unité carburant<input name="fuel_unit" defaultValue="L"/></label>
          <label className="form-field">Électricité (kWh)<input name="electricity_consumption_kwh" type="number" min="0" step="0.1" defaultValue="0"/></label>
          <label className="form-field">Lubrifiants<input name="lubricant_consumption" type="number" min="0" step="0.1" defaultValue="0"/></label>
          <label className="form-field">Unité lubrifiant<input name="lubricant_unit" defaultValue="L"/></label>
          <label className="form-field">Pièces et consommables utilisés<textarea name="consumables_used"/></label>
        </div></section>
        <section className="report-form-section"><h3>9. Problèmes et recommandations</h3><div className="form-grid">
          <label className="form-field">Problèmes rencontrés<textarea name="problems_encountered"/></label>
          <label className="form-field">Causes probables<textarea name="probable_causes"/></label>
          <label className="form-field">Actions correctives<textarea name="corrective_actions"/></label>
          <label className="form-field">Recommandations prochain shift<textarea name="next_shift_recommendations"/></label>
          <label className="form-field">Travaux à prévoir<textarea name="planned_work"/></label>
          <label className="form-field">Observations générales<textarea name="observations"/></label>
        </div></section>
        <section className="report-form-section"><h3>10. Validation et signatures</h3><div className="form-grid">
          <label className="form-field">Opérateur<input name="operator_signature"/></label>
          <label className="form-field">Chef d’équipe<input name="shift_leader_signature"/></label>
          <label className="form-field">Responsable maintenance<input name="maintenance_manager_signature"/></label>
          <label className="form-field">Responsable production<input name="production_manager_signature"/></label>
        </div></section>
        {error&&<div className="form-error" role="alert">{error}</div>}
        <div className="form-actions"><button className="button-secondary" type="button" onClick={()=>{setOpen(false);setError('')}}>Annuler</button><button className="primary" type="submit" disabled={saving}>{saving?'Enregistrement…':'Enregistrer le rapport complet'}</button></div>
      </form>
    </FormDialog>}
    {error&&!open&&<p className="form-error" role="alert">{error}</p>}
    {selected&&<ReportDetailsModal report={selected} onClose={()=>setSelected(null)}/>}
    <div className="table-wrap"><table><thead><tr><th>Numéro</th><th>Date</th><th>Équipement</th><th>Shift</th><th>Temps d'arrêt</th><th>Statut</th><th>Détails</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td><b>{r.report_number}</b></td><td>{r.report_date}</td><td>{machines.find(machine=>machine.id===r.machine_id)?.code||r.machine_id}</td><td>{r.shift}</td><td>{r.downtime_minutes} min</td><td><span className="badge orange">{r.status}</span></td><td><button className="button-secondary" type="button" onClick={()=>setSelected(r)}>Consulter</button></td></tr>)}</tbody></table></div>
  </ActionPage>
}

function ReportDetailsModal({report,onClose}:{report:any;onClose:()=>void}){
  const details=report.details
  const yesNo=(value:boolean|null|undefined)=>value===true?'Oui':value===false?'Non':'—'
  return <FormDialog title={`Rapport ${report.report_number}`} onClose={onClose}>
    {!details?<p>Aucun détail opérationnel n’a été enregistré pour ce rapport.</p>:<>
      <ReportDetailSection title="1. Informations générales"><ReportDetailGrid items={[
        ['Date',report.report_date],['Site / zone',details.site_zone],['Département',report.department],
        ['Machine',report.machine_name||report.machine_id],['Opérateur',details.operator_name],['Chef d’équipe',details.shift_leader],['Shift',report.shift],
      ]}/></ReportDetailSection>
      <ReportDetailSection title="2. Fonctionnement et disponibilité"><ReportDetailGrid items={[
        ['État général',report.machine_status],['Compteur début',`${report.hours_start} h`],['Compteur fin',`${report.hours_end} h`],
        ['Démarrage',details.machine_start_time],['Arrêt',details.machine_stop_time],['Heures prévues',`${details.scheduled_hours} h`],
        ['Heures de fonctionnement',`${details.operating_hours} h`],['Temps d’arrêt',`${report.downtime_minutes} min`],['Disponibilité',details.availability_percent==null?'—':`${details.availability_percent}%`],
      ]}/></ReportDetailSection>
      <ReportDetailSection title="3. Production journalière"><ReportDetailGrid items={[
        ['Production réalisée',`${details.production_actual} ${details.production_unit}`],['Objectif',`${details.production_target} ${details.production_unit}`],
        ['Écart',`${details.production_variance} ${details.production_unit}`],['Réalisation',details.production_achievement_percent==null?'—':`${details.production_achievement_percent}%`],['Cycles',details.production_cycles],
      ]}/></ReportDetailSection>
      <ReportDetailSection title="4. Suivi des arrêts">{details.downtime_entries?.length?<div className="table-wrap"><table><thead><tr><th>Heure</th><th>Durée</th><th>Cause</th><th>Catégorie</th><th>Action</th></tr></thead><tbody>{details.downtime_entries.map((row:any,index:number)=><tr key={index}><td>{row.time||'—'}</td><td>{row.duration_minutes} min</td><td>{row.cause}</td><td>{row.category||'—'}</td><td>{row.action||'—'}</td></tr>)}</tbody></table></div>:<p>Aucun arrêt détaillé.</p>}</ReportDetailSection>
      <ReportDetailSection title="5. Maintenance et interventions"><ReportDetailGrid items={[
        ['Travaux réalisés',details.maintenance_work],['Pièces remplacées',details.parts_replaced],['Anomalies détectées',details.anomalies_detected],
        ['Interventions mécaniques',details.mechanical_interventions],['Interventions électriques',details.electrical_interventions],['Lubrification',details.lubrication],['Équipements critiques',details.critical_equipment_state],
      ]}/></ReportDetailSection>
      <ReportDetailSection title="6. Paramètres techniques">{details.technical_parameters?.length?<div className="table-wrap"><table><thead><tr><th>Paramètre</th><th>Valeur</th><th>Unité</th><th>État</th></tr></thead><tbody>{details.technical_parameters.map((row:any,index:number)=><tr key={index}><td>{row.name}</td><td>{row.value}</td><td>{row.unit||'—'}</td><td>{row.status||'—'}</td></tr>)}</tbody></table></div>:<p>Aucun paramètre renseigné.</p>}</ReportDetailSection>
      <ReportDetailSection title="7. Sécurité (HSE)"><ReportDetailGrid items={[
        ['Incidents / accidents',details.safety_incidents],['Consignes respectées',yesNo(details.safety_instructions_followed)],['Port des EPI',yesNo(details.ppe_worn)],
        ['Situations dangereuses',details.dangerous_situations],['Anomalies HSE',details.hse_anomalies],['Actions correctives HSE',details.hse_corrective_actions],
      ]}/></ReportDetailSection>
      <ReportDetailSection title="8. Consommations"><ReportDetailGrid items={[
        ['Carburant',`${details.fuel_consumption} ${details.fuel_unit}`],['Électricité',`${details.electricity_consumption_kwh} kWh`],
        ['Lubrifiants',`${details.lubricant_consumption} ${details.lubricant_unit}`],['Pièces / consommables',details.consumables_used],
      ]}/></ReportDetailSection>
      <ReportDetailSection title="9. Problèmes et recommandations"><ReportDetailGrid items={[
        ['Problèmes rencontrés',details.problems_encountered],['Causes probables',details.probable_causes],['Actions correctives',details.corrective_actions],
        ['Prochain shift',details.next_shift_recommendations],['Travaux à prévoir',details.planned_work],['Observations',report.observations],
      ]}/></ReportDetailSection>
      <ReportDetailSection title="10. Validation et signatures"><ReportDetailGrid items={[
        ['Opérateur',details.operator_signature],['Chef d’équipe',details.shift_leader_signature],['Responsable maintenance',details.maintenance_manager_signature],['Responsable production',details.production_manager_signature],
      ]}/></ReportDetailSection>
    </>}
    <div className="form-actions"><button className="button-secondary" type="button" onClick={onClose}>Fermer</button></div>
  </FormDialog>
}

function ReportDetailSection({title,children}:{title:string;children:React.ReactNode}){
  return <section className="report-detail-section"><h3>{title}</h3>{children}</section>
}

function ReportDetailGrid({items}:{items:[string,React.ReactNode][]}){
  return <dl className="report-detail-grid">{items.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value??'—'}</dd></div>)}</dl>
}
function Warehouse(){
  const [rows,setRows]=useState<SparePart[]>([])
  const [mode,setMode]=useState<'movement'|'part'|null>(null)
  const [saving,setSaving]=useState(false)
  const [error,setError]=useState('')
  useEffect(()=>{api.get('/warehouse/parts').then(r=>setRows(r.data)).catch(()=>setError('Impossible de charger le stock.'))},[])
  const createPart=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();setSaving(true);setError('')
    const form=new FormData(event.currentTarget)
    const payload={reference:String(form.get('reference')).trim(),name:String(form.get('name')).trim(),category:String(form.get('category')).trim()||null,quantity:Number(form.get('quantity')),minimum_stock:Number(form.get('minimum_stock')),unit:String(form.get('unit')).trim()||'piece',purchase_price:Number(form.get('purchase_price'))||0}
    try{
      const {data}=await api.post('/warehouse/parts',payload)
      const status=payload.quantity===0?'ZERO':payload.quantity<payload.minimum_stock?'LOW':'OK'
      setRows(current=>[...current,{...payload,...data,status}])
      setMode('movement')
    }catch(error){setError(apiError(error,'Échec de la création de la pièce.'))}
    finally{setSaving(false)}
  }
  const createMovement=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();setSaving(true);setError('')
    const form=new FormData(event.currentTarget)
    const sparePartId=Number(form.get('spare_part_id'))
    const quantity=Number(form.get('quantity'))
    try{
      const {data}=await api.post('/warehouse/movements',{spare_part_id:sparePartId,movement_type:'ENTRY',quantity,reference:String(form.get('reference')).trim()||null})
      setRows(current=>current.map(part=>part.id===sparePartId?{...part,quantity:data.quantity_available,status:data.quantity_available===0?'ZERO':data.quantity_available<part.minimum_stock?'LOW':'OK'}:part))
      setMode(null)
    }catch(error){setError(apiError(error,'Échec de l’entrée de stock.'))}
    finally{setSaving(false)}
  }
  return <ActionPage title="Magasin — Pièces de rechange" action="Entrée de stock" onAction={()=>{setMode('movement');setError('')}}>
    {mode==='movement'&&<FormDialog title="Enregistrer une entrée de stock" onClose={()=>{setMode(null);setError('')}}>
      {rows.length===0?<><p>Aucune pièce n’est encore enregistrée.</p><div className="form-actions"><button className="button-secondary" type="button" onClick={()=>setMode('part')}>Créer une pièce</button></div></>:<form onSubmit={createMovement}>
        <div className="form-grid">
          <label className="form-field">Pièce *<select name="spare_part_id" required defaultValue=""><option value="" disabled>Choisir une pièce</option>{rows.map(part=><option key={part.id} value={part.id}>{part.reference} — {part.name} (stock: {part.quantity})</option>)}</select></label>
          <label className="form-field">Quantité reçue *<input name="quantity" type="number" min="1" step="1" required/></label>
          <label className="form-field">Référence du mouvement<input name="reference"/></label>
        </div>
        {error&&<div className="form-error" role="alert">{error}</div>}
        <div className="form-actions"><button className="button-secondary" type="button" onClick={()=>{setMode('part');setError('')}}>Créer une pièce</button><button className="button-secondary" type="button" onClick={()=>{setMode(null);setError('')}}>Annuler</button><button className="primary" type="submit" disabled={saving}>{saving?'Enregistrement…':'Enregistrer l’entrée'}</button></div>
      </form>}
    </FormDialog>}
    {mode==='part'&&<FormDialog title="Ajouter une pièce" onClose={()=>{setMode(null);setError('')}}>
      <form onSubmit={createPart}><div className="form-grid">
        <label className="form-field">Référence *<input name="reference" required autoFocus/></label>
        <label className="form-field">Nom *<input name="name" required/></label>
        <label className="form-field">Catégorie<input name="category"/></label>
        <label className="form-field">Quantité initiale<input name="quantity" type="number" min="0" defaultValue="0"/></label>
        <label className="form-field">Stock minimum<input name="minimum_stock" type="number" min="0" defaultValue="0"/></label>
        <label className="form-field">Unité<input name="unit" defaultValue="piece"/></label>
        <label className="form-field">Prix d’achat<input name="purchase_price" type="number" min="0" step="0.01" defaultValue="0"/></label>
      </div>
      {error&&<div className="form-error" role="alert">{error}</div>}
      <div className="form-actions"><button className="button-secondary" type="button" onClick={()=>{setMode(rows.length?'movement':null);setError('')}}>Annuler</button><button className="primary" type="submit" disabled={saving}>{saving?'Enregistrement…':'Enregistrer la pièce'}</button></div></form>
    </FormDialog>}
    {error&&!mode&&<p className="form-error" role="alert">{error}</p>}
    <div className="table-wrap"><table><thead><tr><th>Référence</th><th>Nom</th><th>Catégorie</th><th>Quantité</th><th>Minimum</th><th>État</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.reference}</td><td><b>{r.name}</b></td><td>{r.category||'—'}</td><td>{r.quantity} {r.unit}</td><td>{r.minimum_stock}</td><td><span className={'badge '+(r.status==='OK'?'green':r.status==='ZERO'?'red':'orange')}>{r.status}</span></td></tr>)}</tbody></table></div>
  </ActionPage>
}
function Interventions(){
  const [rows,setRows]=useState<any[]>([])
  const [machines,setMachines]=useState<MachineOption[]>([])
  const [users,setUsers]=useState<UserOption[]>([])
  const [open,setOpen]=useState(false)
  const [saving,setSaving]=useState(false)
  const [error,setError]=useState('')
  useEffect(()=>{
    Promise.all([api.get('/interventions'),api.get('/machines'),api.get('/auth/users')])
      .then(([interventions,machineList,userList])=>{setRows(interventions.data);setMachines(machineList.data);setUsers(userList.data)})
      .catch(()=>setError('Impossible de charger les interventions ou les listes nécessaires.'))
  },[])
  const createIntervention=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();setSaving(true);setError('')
    const form=new FormData(event.currentTarget)
    const technician=String(form.get('technician_id'))
    const payload={
      intervention_number:`INT-${Date.now()}`,
      machine_id:Number(form.get('machine_id')),
      problem_description:String(form.get('problem_description')).trim(),
      fault_category:String(form.get('fault_category')),
      priority:String(form.get('priority')),
      technician_id:technician?Number(technician):null,
      start_date:new Date(String(form.get('start_date'))).toISOString(),
      actions_performed:String(form.get('actions_performed')).trim()||null
    }
    try{
      const {data}=await api.post('/interventions',payload)
      setRows(current=>[{id:data.id,...payload,status:data.status},...current])
      setOpen(false)
    }catch(error){setError(apiError(error,'Échec de la création de l’intervention.'))}
    finally{setSaving(false)}
  }
  const localNow=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,16)
  return <ActionPage title="Interventions" action="Nouvelle intervention" onAction={()=>{setOpen(true);setError('')}}>
    {open&&<FormDialog title="Créer une intervention" onClose={()=>{setOpen(false);setError('')}}>
      <form onSubmit={createIntervention}><div className="form-grid">
        <label className="form-field">Équipement *<select name="machine_id" required defaultValue=""><option value="" disabled>Choisir un équipement</option>{machines.map(machine=><option key={machine.id} value={machine.id}>{machine.code} — {machine.name}</option>)}</select></label>
        <label className="form-field">Date et heure de début *<input name="start_date" type="datetime-local" defaultValue={localNow} required/></label>
        <label className="form-field">Catégorie<select name="fault_category" defaultValue="CORRECTIVE"><option value="CORRECTIVE">Corrective</option><option value="PREVENTIVE">Préventive</option></select></label>
        <label className="form-field">Priorité<select name="priority" defaultValue="NORMAL"><option value="LOW">Basse</option><option value="NORMAL">Normale</option><option value="HIGH">Haute</option><option value="URGENT">Urgente</option></select></label>
        <label className="form-field">Technicien<select name="technician_id" defaultValue=""><option value="">Non assigné</option>{users.map(user=><option key={user.id} value={user.id}>{user.full_name}</option>)}</select></label>
        <label className="form-field">Problème constaté *<textarea name="problem_description" required/></label>
        <label className="form-field">Actions effectuées<textarea name="actions_performed"/></label>
      </div>
      {error&&<div className="form-error" role="alert">{error}</div>}
      <div className="form-actions"><button className="button-secondary" type="button" onClick={()=>{setOpen(false);setError('')}}>Annuler</button><button className="primary" type="submit" disabled={saving}>{saving?'Enregistrement…':'Créer l’intervention'}</button></div>
      </form>
    </FormDialog>}
    {error&&!open&&<p className="form-error" role="alert">{error}</p>}
    <div className="table-wrap"><table><thead><tr><th>Référence</th><th>Équipement</th><th>Problème</th><th>Priorité</th><th>Statut</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td><b>{r.intervention_number}</b></td><td>{r.machine_id}</td><td>{r.problem_description}</td><td>{r.priority}</td><td><span className="badge orange">{r.status}</span></td></tr>)}</tbody></table></div>
  </ActionPage>
}

function Plans(){
  const [rows,setRows]=useState<any[]>([])
  const [machines,setMachines]=useState<MachineOption[]>([])
  const [open,setOpen]=useState(false)
  const [saving,setSaving]=useState(false)
  const [error,setError]=useState('')
  useEffect(()=>{
    Promise.all([api.get('/plans'),api.get('/machines')])
      .then(([plans,machineList])=>{setRows(plans.data);setMachines(machineList.data)})
      .catch(()=>setError('Impossible de charger les plans ou les équipements.'))
  },[])
  const createPlan=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();setSaving(true);setError('')
    const form=new FormData(event.currentTarget)
    const hours=String(form.get('interval_hours'))
    const days=String(form.get('interval_days'))
    const dueDate=String(form.get('next_due_date'))
    const payload={
      machine_id:Number(form.get('machine_id')),
      title:String(form.get('title')).trim(),
      maintenance_type:String(form.get('maintenance_type')),
      interval_hours:hours?Number(hours):null,
      interval_days:days?Number(days):null,
      next_due_date:dueDate||null
    }
    try{
      const {data}=await api.post('/plans',payload)
      setRows(current=>[{id:data.id,...payload,status:'ACTIVE'},...current])
      setOpen(false)
    }catch(error){setError(apiError(error,'Échec de la création du plan.'))}
    finally{setSaving(false)}
  }
  return <ActionPage title="Maintenance préventive" action="Créer un plan" onAction={()=>{setOpen(true);setError('')}}>
    {open&&<FormDialog title="Créer un plan de maintenance" onClose={()=>{setOpen(false);setError('')}}>
      <form onSubmit={createPlan}><div className="form-grid">
        <label className="form-field">Équipement *<select name="machine_id" required defaultValue=""><option value="" disabled>Choisir un équipement</option>{machines.map(machine=><option key={machine.id} value={machine.id}>{machine.code} — {machine.name}</option>)}</select></label>
        <label className="form-field">Titre *<input name="title" required autoFocus/></label>
        <label className="form-field">Type de maintenance<select name="maintenance_type" defaultValue="PREVENTIVE"><option value="PREVENTIVE">Préventive</option><option value="INSPECTION">Inspection</option><option value="PREDICTIVE">Prédictive</option></select></label>
        <label className="form-field">Intervalle (heures)<input name="interval_hours" type="number" min="0" step="0.1"/></label>
        <label className="form-field">Intervalle (jours)<input name="interval_days" type="number" min="1" step="1"/></label>
        <label className="form-field">Prochaine échéance<input name="next_due_date" type="date"/></label>
      </div>
      {error&&<div className="form-error" role="alert">{error}</div>}
      <div className="form-actions"><button className="button-secondary" type="button" onClick={()=>{setOpen(false);setError('')}}>Annuler</button><button className="primary" type="submit" disabled={saving}>{saving?'Enregistrement…':'Créer le plan'}</button></div>
      </form>
    </FormDialog>}
    {error&&!open&&<p className="form-error" role="alert">{error}</p>}
    <div className="table-wrap"><table><thead><tr><th>Titre</th><th>Équipement</th><th>Type</th><th>Intervalle heures</th><th>Prochaine échéance</th><th>Statut</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td><b>{r.title}</b></td><td>{r.machine_id}</td><td>{r.maintenance_type}</td><td>{r.interval_hours||'—'}</td><td>{r.next_due_date||'—'}</td><td><span className="badge green">{r.status}</span></td></tr>)}</tbody></table></div>
  </ActionPage>
}
function AI(){
  const [rows,setRows]=useState<any[]>([])
  const [status,setStatus]=useState<any>(null)
  const [machines,setMachines]=useState<MachineOption[]>([])
  const [message,setMessage]=useState('')
  const [error,setError]=useState('')
  const [file,setFile]=useState<File|null>(null)
  const [model,setModel]=useState('random_forest')
  const [machineId,setMachineId]=useState('')
  const [sensor,setSensor]=useState({temperature:'',pressure:'',vibration:'',oil_condition:'',operating_hours:'',engine_load:''})
  const [prediction,setPrediction]=useState<any>(null)
  const [busy,setBusy]=useState(false)
  const fileInput=useRef<HTMLInputElement>(null)
  const refresh=async()=>{
    try{
      const [predictions,models]=await Promise.all([api.get('/ai/predictions'),api.get('/ai/status')])
      setRows(predictions.data)
      setStatus(models.data)
    }catch(loadError){setError(apiError(loadError,'Impossible de charger le statut IA et l’historique.'))}
  }
  useEffect(()=>{
    api.get('/machines').then(r=>setMachines(r.data)).catch(loadError=>setError(apiError(loadError,'Impossible de charger les équipements.')))
    void refresh()
  },[])
  const analyze=async()=>{if(!file)return setMessage('Sélectionnez un fichier CSV ou Excel.');const form=new FormData();form.append('file',file);try{const {data}=await api.post('/ai/analyze',form);setMessage(`Analyse DEMO/REAL: ${data.rows} lignes, ${data.outliers && Object.keys(data.outliers).length||0} colonnes avec valeurs atypiques.`)}catch(e:any){setMessage(e.response?.data?.detail||'Erreur d’analyse')}}
  const train=async()=>{if(!file)return setMessage('Sélectionnez un jeu de données contenant historical_failures.');const form=new FormData();form.append('file',file);try{const {data}=await api.post('/ai/train?target=historical_failures&model=random_forest',form);setMessage(`Modèle entraîné: précision ${Math.round(data.metrics.accuracy*100)}%. Ne pas utiliser sans validation industrielle réelle.`);refresh()}catch(e:any){setMessage(e.response?.data?.detail||'Entraînement impossible')}}
  const trainDemo=async()=>{
    setBusy(true);setError('');setMessage('')
    try{
      const {data}=await api.post(`/ai/train-demo?model=${model}`)
      setMessage(`Modèle ${data.model} entraîné sur ${data.training_rows} lignes synthétiques. Résultats DEMO uniquement.`)
      await refresh()
    }catch(trainingError){setError(apiError(trainingError,'Entraînement DEMO impossible.'))}
    finally{setBusy(false)}
  }
  const predict=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();setBusy(true);setError('');setPrediction(null)
    try{
      const values={
        temperature:Number(sensor.temperature),
        pressure:Number(sensor.pressure),
        vibration:Number(sensor.vibration),
        oil_condition:Number(sensor.oil_condition),
        operating_hours:Number(sensor.operating_hours),
        engine_load:Number(sensor.engine_load),
        model,
      }
      const {data}=await api.post(`/ai/predict?machine_id=${machineId}`,values)
      setPrediction(data)
      setMessage('')
      await refresh()
    }catch(predictionError){setError(apiError(predictionError,'Prédiction impossible. Entraînez d’abord un modèle.'))}
    finally{setBusy(false)}
  }
  return <ActionPage title="Maintenance prédictive" action="Choisir un fichier" onAction={()=>fileInput.current?.click()}>
    <div className="demo">Les historiques générés et les prédictions sont des simulations DEMO, non validées pour les décisions industrielles ou de sécurité. Vérifiez les mesures et suivez les procédures approuvées.</div>
    <section className="panel" style={{marginBottom:16}}>
      <h3>Historique d’entraînement</h3>
      <p>L’historique CSV synthétique fourni par défaut contient 500 mesures et des pannes simulées.</p>
      <label className="form-field" style={{maxWidth:280,marginBottom:12}}>Modèle IA
        <select value={model} onChange={event=>setModel(event.target.value)}><option value="random_forest">Random Forest</option><option value="decision_tree">Decision Tree</option></select>
      </label>
      <div style={{display:'flex',alignItems:'center',flexWrap:'wrap',gap:12}}>
        <button className="primary" onClick={trainDemo} disabled={busy}>{busy?'En cours…':'Entraîner avec l’historique DEMO par défaut'}</button>
        <a className="download-link" href={api.getUri({url:'/ai/demo-history'})}>Télécharger l’historique CSV</a>
      </div>
      <h3 style={{marginTop:20}}>Importer un historique existant</h3>
      <input ref={fileInput} type="file" accept=".csv,.xlsx" onChange={e=>setFile(e.target.files?.[0]||null)} style={{margin:'10px 0'}}/>
      <div style={{display:'flex',gap:8}}>
        <button className="primary" onClick={analyze}>Analyser</button>
        <button className="primary" onClick={train}>Entraîner Random Forest</button>
      </div>
      {message&&<p className="form-success" role="status">{message}</p>}
      {error&&<p className="form-error" role="alert">{error}</p>}
      {status?.trained_models?.length>0&&<p>Modèles entraînés: {status.trained_models.map((m:any)=><span className="badge orange" key={m.model} style={{marginRight:6}}>{m.model} · {m.data_source||'USER_PROVIDED'}</span>)}</p>}
      <p className="form-hint">{status?.demo_notice}</p>
    </section>
    <section className="panel" style={{marginBottom:16}}>
      <h3>Saisir les valeurs des capteurs</h3>
      <p>Entrez les mesures pour un équipement; le résultat est enregistré dans l’historique des prédictions.</p>
      <form onSubmit={predict}>
        <div className="form-grid">
          <label className="form-field">Équipement *
            <select value={machineId} onChange={event=>setMachineId(event.target.value)} required>
              <option value="">Choisir un équipement</option>{machines.map(machine=><option key={machine.id} value={machine.id}>{machine.code} — {machine.name}</option>)}
            </select>
          </label>
          <label className="form-field">Température (°C) *<input type="number" step="any" value={sensor.temperature} onChange={event=>setSensor({...sensor,temperature:event.target.value})} required/></label>
          <label className="form-field">Pression (bar) *<input type="number" min="0" step="any" value={sensor.pressure} onChange={event=>setSensor({...sensor,pressure:event.target.value})} required/></label>
          <label className="form-field">Vibrations (mm/s) *<input type="number" min="0" step="any" value={sensor.vibration} onChange={event=>setSensor({...sensor,vibration:event.target.value})} required/></label>
          <label className="form-field">État de l’huile (%) *<input type="number" min="0" max="100" step="any" value={sensor.oil_condition} onChange={event=>setSensor({...sensor,oil_condition:event.target.value})} required/></label>
          <label className="form-field">Heures de fonctionnement *<input type="number" min="0" step="any" value={sensor.operating_hours} onChange={event=>setSensor({...sensor,operating_hours:event.target.value})} required/></label>
          <label className="form-field">Charge moteur (%) *<input type="number" min="0" max="100" step="any" value={sensor.engine_load} onChange={event=>setSensor({...sensor,engine_load:event.target.value})} required/></label>
        </div>
        <div className="form-actions"><button className="primary" type="submit" disabled={busy||machines.length===0}>{busy?'Calcul…':'Calculer le risque indicatif'}</button></div>
      </form>
      {prediction&&<div className="report-detail-section" role="status" style={{marginTop:16}}>
        <h3>Résultat {prediction.model_data_source==='DEMO'?'DEMO':''}</h3>
        <dl className="report-detail-grid">
          <div><dt>Risque estimé</dt><dd>{Math.round(prediction.risk_score*100)}% — {prediction.risk_level}</dd></div>
          <div><dt>Modèle / source</dt><dd>{prediction.model} / {prediction.model_data_source}</dd></div>
          <div><dt>Recommandation</dt><dd>{prediction.recommendation}</dd></div>
        </dl>
      </div>}
    </section>
    <div className="table-wrap"><table><thead><tr><th>Équipement</th><th>Date</th><th>Risque</th><th>Niveau</th><th>Source capteur</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.machine_id}</td><td>{r.prediction_date}</td><td>{Math.round(r.risk_score*100)}%</td><td><span className="badge red">{r.risk_level}</span></td><td>{r.data_source}</td></tr>)}</tbody></table></div>
  </ActionPage>
}
function Documents(){
  const [rows,setRows]=useState<any[]>([])
  const [machines,setMachines]=useState<MachineOption[]>([])
  const [open,setOpen]=useState(false)
  const [saving,setSaving]=useState(false)
  const [error,setError]=useState('')
  useEffect(()=>{
    Promise.all([api.get('/documents'),api.get('/machines')])
      .then(([documents,machineList])=>{setRows(documents.data);setMachines(machineList.data)})
      .catch(()=>setError('Impossible de charger les documents ou les équipements.'))
  },[])
  const uploadDocument=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();setSaving(true);setError('')
    const form=new FormData(event.currentTarget)
    const file=form.get('file')
    if(!(file instanceof File)||!file.size){setError('Choisissez un fichier à téléverser.');setSaving(false);return}
    const title=String(form.get('title')).trim()
    const machineId=String(form.get('machine_id'))
    const params=new URLSearchParams({title})
    if(machineId)params.set('machine_id',machineId)
    const upload=new FormData()
    upload.append('file',file)
    try{
      const {data}=await api.post(`/documents?${params.toString()}`,upload)
      setRows(current=>[{...data,machine_id:machineId?Number(machineId):null,mime_type:file.type},...current])
      setOpen(false)
    }catch(error){setError(apiError(error,'Échec du téléversement.'))}
    finally{setSaving(false)}
  }
  const apiBase=import.meta.env.VITE_API_URL||'/api'
  return <ActionPage title="Documents" action="Téléverser" onAction={()=>{setOpen(true);setError('')}}>
    {open&&<FormDialog title="Téléverser un document" onClose={()=>{setOpen(false);setError('')}}>
      <form onSubmit={uploadDocument}><div className="form-grid">
        <label className="form-field">Titre *<input name="title" required autoFocus/></label>
        <label className="form-field">Équipement<select name="machine_id" defaultValue=""><option value="">Document général</option>{machines.map(machine=><option key={machine.id} value={machine.id}>{machine.code} — {machine.name}</option>)}</select></label>
        <label className="form-field">Fichier *<input name="file" type="file" required/></label>
      </div>
      {error&&<div className="form-error" role="alert">{error}</div>}
      <div className="form-actions"><button className="button-secondary" type="button" onClick={()=>{setOpen(false);setError('')}}>Annuler</button><button className="primary" type="submit" disabled={saving}>{saving?'Téléversement…':'Téléverser le document'}</button></div>
      </form>
    </FormDialog>}
    {error&&!open&&<p className="form-error" role="alert">{error}</p>}
    <div className="table-wrap"><table><thead><tr><th>Titre</th><th>Fichier</th><th>Équipement</th><th>Type</th><th>Action</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td><b>{r.title}</b></td><td>{r.filename}</td><td>{r.machine_id||'Général'}</td><td>{r.mime_type||'—'}</td><td><a className="download-link" href={`${apiBase}/documents/${r.id}/download`}>Télécharger</a></td></tr>)}</tbody></table></div>
  </ActionPage>
}
function ActionPage({title,action,onAction,children}:{title:string;action:string;onAction:()=>void;children:React.ReactNode}){return <><div className="page-title"><div><h1>{title}</h1><p>Gestion et suivi opérationnel</p></div><button className="primary" onClick={onAction}>{action}</button></div>{children}</>}

export default function App(){
  const [auth,setAuth]=useState(()=>!!localStorage.getItem('ocp_token'))
  const [profile,setProfile]=useState({name:'Administrateur DEMO',role:'ADMIN'})
  if(!auth)return <Login onLogin={(role,name)=>{setProfile({name,role});setAuth(true)}}/>
  return <Shell name={profile.name} role={profile.role} onLogout={()=>{localStorage.removeItem('ocp_token');setAuth(false)}}/>
}
