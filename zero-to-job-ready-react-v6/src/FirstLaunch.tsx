import { Input } from './components/ui/input'
import { Checkbox } from "./components/ui/checkbox"
import { Progress } from './components/ui/progress'
import { Button } from './components/ui/button'
import {useEffect,useMemo,useState} from 'react'
import {ArrowLeft,ArrowRight,CalendarDays,Check,Clock3,GraduationCap,ShieldCheck} from 'lucide-react'
import curriculum from './curriculum.json'
import type {Phase,Topic,TrackId} from './types'

type TopicRow={topic:Topic}
type PlannedSession={id:string;title:string;date:string;startTime:string;minutes:number;topicCode:string;topicId:string;trackId:TrackId;done:false;custom:false;createdAt:number;status:'upcoming'}
export type FirstLaunchPlan={name:string;dailyMinutes:number;availableDays:number[];restDays:number[];startDate:string;targetDate:string;targetOptional:boolean;includeExt:boolean;activeTracks:TrackId[];entryMethod:'demo'|'signin'|'signup'}
type Props={onConfirm:(plan:FirstLaunchPlan,sessions:PlannedSession[])=>void;onSkip:()=>void}
type Draft={step:number;entryMethod:FirstLaunchPlan['entryMethod'];name:string;dailyHours:number;availableDays:number[];startDate:string;targetDate:string;includeExt:boolean;activeTracks:TrackId[]}
const KEY='zero-job-ready-onboarding-draft-v1'
const DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
const iso=(date:Date)=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`
const today=()=>{const f=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Dhaka',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const x=(t:string)=>f.find(a=>a.type===t)?.value||'';return `${x('year')}-${x('month')}-${x('day')}`}
const defaultDraft=():Draft=>({step:0,entryMethod:'demo',name:'',dailyHours:3,availableDays:[1,2,3,4,5],startDate:today(),targetDate:'',includeExt:false,activeTracks:['fullstack','dsa','generative-ai','system-design']})
function readDraft():Draft{
 try{
  const x=JSON.parse(localStorage.getItem(KEY)||'null')
  if(!x||typeof x!=='object')return defaultDraft()
  const d={...defaultDraft(),...x,step:Math.min(3,Math.max(0,Number(x.step)||0))} as Draft
  if(typeof d.name!=='string')d.name=''
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d.startDate)||d.startDate!==iso(new Date(`${d.startDate}T12:00:00`)))d.startDate=today()
  if(d.targetDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(d.targetDate)||d.targetDate!==iso(new Date(`${d.targetDate}T12:00:00`))))d.targetDate=''
  const dailyHours=Number(d.dailyHours);d.dailyHours=Number.isFinite(dailyHours)&&dailyHours>=0.5&&dailyHours<=8?dailyHours:3
  d.includeExt=Boolean(d.includeExt)
  d.entryMethod=['demo','signin','signup'].includes(d.entryMethod)?d.entryMethod:'demo'
  d.availableDays=Array.isArray(d.availableDays)?d.availableDays.filter((v:any)=>Number.isInteger(v)&&v>=0&&v<=6):defaultDraft().availableDays
  d.activeTracks=Array.isArray(d.activeTracks)?d.activeTracks.filter((id:any)=>['fullstack','dsa','generative-ai','system-design','career'].includes(id)):[...defaultDraft().activeTracks]
  if(!d.activeTracks.includes('fullstack'))d.activeTracks.unshift('fullstack')
  return d
 }catch{return defaultDraft()}
}
function previewPlan(d:Draft){
 const phases=curriculum as unknown as Phase[]
 const trackOf=(p:Phase):TrackId=>p.trackId||(p.track==='side'?(p.name.toLowerCase().includes('system design')?'system-design':p.name.toLowerCase().includes('generative ai')?'generative-ai':'career'):p.track==='parallel'?(p.name.toLowerCase().includes('dsa')?'dsa':'career'):'fullstack')
 const priority:TrackId[]=['fullstack','dsa','generative-ai','system-design','career']
 const queues=new Map<TrackId,Array<{topic:Topic;trackId:TrackId}>>()
 for(const id of priority)queues.set(id,phases.filter(p=>(d.includeExt||!p.extension)&&trackOf(p)===id).flatMap(p=>p.modules.flatMap(m=>m.topics.map(topic=>({topic,trackId:id})))));
 const cursors:Record<TrackId,number>={fullstack:0,dsa:0,'generative-ai':0,'system-design':0,career:0}
 const active=priority.filter(id=>d.activeTracks.includes(id));const base=new Date(`${d.startDate}T12:00:00`);const sessions:PlannedSession[]=[]
 for(let offset=0;offset<7;offset++){
  const date=new Date(base);date.setDate(base.getDate()+offset);if(!d.availableDays.includes(date.getDay()))continue
  let remaining=Math.max(30,Math.round(d.dailyHours*60));let slot=9*60
  const add=(id:TrackId,budget:number)=>{let left=Math.min(remaining,budget);while(left>=30&&cursors[id]<(queues.get(id)||[]).length){const row=queues.get(id)![cursors[id]++];const minutes=Math.min(90,left,Math.max(30,Math.round(row.topic.hours*60)));sessions.push({id:`preview-${row.topic.id}-${iso(date)}`,title:`Study · ${row.topic.title}`,date:iso(date),startTime:`${String(Math.floor(slot/60)).padStart(2,'0')}:${String(slot%60).padStart(2,'0')}`,minutes,topicCode:row.topic.code,topicId:row.topic.id,trackId:row.trackId,done:false,custom:false,createdAt:Date.now(),status:'upcoming'});remaining-=minutes;left-=minutes;slot+=minutes+15}}
  const mainBudget=active.includes('fullstack')?Math.min(remaining,Math.max(30,Math.round(d.dailyHours*60*.5))):0;if(mainBudget)add('fullstack',mainBudget)
  const side=active.filter(id=>id!=='fullstack'&&cursors[id]<(queues.get(id)||[]).length)
  const sideBudget=side.length?Math.max(30,Math.floor(d.dailyHours*60/(side.length*2))):0
  for(const id of side){if(remaining>=30)add(id,sideBudget)}
  for(const id of active){if(remaining<30)break;if(cursors[id]<(queues.get(id)||[]).length)add(id,remaining)}
 }
 return sessions
}

export default function FirstLaunch({onConfirm,onSkip}:Props){
 const [draft,setDraft]=useState<Draft>(readDraft)
 const [errors,setErrors]=useState<string[]>([])
 const preview=useMemo(()=>previewPlan(draft),[draft])
 useEffect(()=>{localStorage.setItem(KEY,JSON.stringify(draft))},[draft])
 const set=(patch:Partial<Draft>)=>setDraft(current=>({...current,...patch}))
 const enter=(method:Draft['entryMethod'])=>set({entryMethod:method,step:1})
 const back=()=>set({step:Math.max(0,draft.step-1)})
 const next=()=>{
  const nextErrors:string[]=[]
  if(draft.step===1&&!draft.availableDays.length)nextErrors.push('Choose at least one study day.')
  if(draft.step===1&&!draft.activeTracks.includes('fullstack'))nextErrors.push('Keep the Main Track active; side tracks run alongside it.')
  if(draft.step===2&&!draft.startDate)nextErrors.push('Choose a start date.')
  if(draft.step===2&&draft.targetDate&&draft.targetDate<draft.startDate)nextErrors.push('Target completion must be on or after your start date.')
  setErrors(nextErrors);if(nextErrors.length)return;set({step:Math.min(3,draft.step+1)})
 }
 const confirm=()=>{
  if(!preview.length){setErrors(['No sessions fit this week. Add a study day or increase your daily hours.']);return}
  const restDays=DAYS.map((_,i)=>i).filter(i=>!draft.availableDays.includes(i))
  onConfirm({name:draft.name.trim(),dailyMinutes:Math.round(draft.dailyHours*60),availableDays:draft.availableDays,restDays,startDate:draft.startDate,targetDate:draft.targetDate||'',targetOptional:!draft.targetDate,includeExt:draft.includeExt,activeTracks:draft.activeTracks,entryMethod:draft.entryMethod},preview)
  localStorage.removeItem(KEY)
 }
 const progress=draft.step===0?0:draft.step/3
 return <div className="first-launch-screen"><div className="first-launch-glow"/><div className="first-launch-panel">
  <div className="first-launch-brand"><span><GraduationCap size={21}/></span><div><b>Zero to Job Ready</b></div></div>
  {draft.step===0?<>
   <div className="welcome-copy"><h1>Plan your learning week.</h1><p>Set your study days and hours. No account needed.</p></div>
   <div className="welcome-choices"><Button variant="ghost" className="welcome-choice primary" onClick={()=>enter('demo')}><span><b>Start demo</b><small>Customize your schedule</small></span><ArrowRight size={17}/></Button><Button variant="ghost" className="welcome-choice" onClick={()=>enter('signin')}><span><b>Sign in</b></span><ArrowRight size={17}/></Button><Button variant="ghost" className="welcome-choice" onClick={()=>enter('signup')}><span><b>Sign up</b></span><ArrowRight size={17}/></Button></div>
   <p className="local-only-note"><ShieldCheck size={14}/> Sign-in and sign-up are demos. Data stays in this browser.</p><button className="skip-setup-link" onClick={onSkip}>Skip setup · use the 39-week plan</button>
  </>:<>
   <div className="onboarding-progress"><div><span>STEP {draft.step} OF 3</span><b>{draft.step===1?'Your weekly rhythm':draft.step===2?'Choose your timeline':'Preview your first week'}</b></div><Progress className="onboarding-progress-track" aria-label="Setup progress" value={progress*100}/></div>
   {draft.step===1&&<section className="onboarding-step"><p className="step-description">{draft.entryMethod==='demo'?'Demo setup · saved locally on this device':'Local demo setup · sign-in and account creation are not connected'} Set a pace you can repeat.</p><label className="onboarding-label" htmlFor="onboardName">What should we call you? <small>Optional</small></label><Input id="onboardName" className="onboarding-input" placeholder="Your name" maxLength={48} value={draft.name} onChange={e=>set({name:e.target.value})}/><label className="onboarding-label" htmlFor="onboardHours">Daily study hours <b>{draft.dailyHours} h</b></label><Input id="onboardHours" className="onboarding-range" type="range" min="0.5" max="8" step="0.5" value={draft.dailyHours} onChange={e=>set({dailyHours:Number(e.target.value)})}/><div className="range-ends"><span>30 min</span><span>8 hours</span></div><div className="onboarding-label">Available study days <small>Select every day you can usually study.</small></div><div className="onboard-days">{DAYS.map((day,index)=><button key={day} className={draft.availableDays.includes(index)?'selected':''} aria-pressed={draft.availableDays.includes(index)} onClick={()=>set({availableDays:draft.availableDays.includes(index)?draft.availableDays.filter(x=>x!==index):[...draft.availableDays,index].sort()})}>{day}</button>)}</div><div className="onboarding-track-choice"><div className="onboarding-label">Active learning tracks <small>Main Track takes priority. Pause Side Tracks without losing progress.</small></div>{[{id:'fullstack' as TrackId,name:'Full-Stack Development',kind:'Main Track'},{id:'dsa' as TrackId,name:'Data Structures & Algorithms',kind:'Side Track'},{id:'generative-ai' as TrackId,name:'Generative AI',kind:'Side Track'},{id:'system-design' as TrackId,name:'System Design',kind:'Side Track'},{id:'career' as TrackId,name:'Career & Engineering Practice',kind:'Side Track'}].map(t=><label key={t.id}><Checkbox checked={draft.activeTracks.includes(t.id)} disabled={t.id==='fullstack'} onCheckedChange={()=>set({activeTracks:draft.activeTracks.includes(t.id)?draft.activeTracks.filter(x=>x!==t.id):[...draft.activeTracks,t.id]})}/><span><b>{t.name}</b><small>{t.kind}</small></span></label>)}</div></section>}
   {draft.step===2&&<section className="onboarding-step"><p className="step-description">39 weeks for the core program, or 52 with extensions.</p><label className="onboarding-label" htmlFor="onboardStart">Start date</label><Input id="onboardStart" className="onboarding-input" type="date" value={draft.startDate} onChange={e=>set({startDate:e.target.value})}/><label className="onboarding-label" htmlFor="onboardTarget">Target completion <small>Optional</small></label><Input id="onboardTarget" className="onboarding-input" type="date" min={draft.startDate} value={draft.targetDate} onChange={e=>set({targetDate:e.target.value})}/><label className="onboard-toggle"><Checkbox checked={draft.includeExt} onCheckedChange={e=>set({includeExt:e===true})}/><span><b>Include optional extensions</b><small>Add advanced topics and career extras (13 additional weeks).</small></span></label></section>}
   {draft.step===3&&<section className="onboarding-step"><p className="step-description">First week preview. Nothing is scheduled until you confirm.</p><div className="preview-summary"><span><Clock3 size={15}/> {draft.dailyHours} h/day</span><span><CalendarDays size={15}/> {draft.availableDays.map(d=>DAYS[d]).join(', ')||'No days selected'}</span><span>{draft.includeExt?'52-week program':'39-week core program'}</span></div><div className="first-week-preview">{preview.length?preview.map((session,i)=><article key={session.id}><div className="preview-day"><b>{new Intl.DateTimeFormat(undefined,{weekday:'short'}).format(new Date(`${session.date}T12:00:00`))}</b><small>{session.date}</small></div><div><strong>{session.title.replace('Study · ','')}</strong><small>{session.trackId==='fullstack'?'Main · Full-Stack':session.trackId==='dsa'?'Side · DSA':session.trackId==='generative-ai'?'Side · Generative AI':session.trackId==='system-design'?'Side · System Design':'Side · Career'} · {session.startTime} · {session.minutes} min</small></div><span>{i+1}</span></article>):<div className="empty-inline">No study blocks fit in your first week. Change the days or hours.</div>}</div><p className="local-only-note"><ShieldCheck size={14}/> {draft.entryMethod==='demo'?'Demo · local-only':'Account path unavailable · continuing locally'} Your data is saved only in this browser.</p></section>}
   {errors.length>0&&<div className="onboarding-errors" role="alert">{errors.map(e=><p key={e}>{e}</p>)}</div>}
   <div className="onboarding-actions"><Button variant="ghost" className="onboarding-back" onClick={back}><ArrowLeft size={16}/> Back</Button>{draft.step<3?<Button variant="ghost" size="action" className="onboarding-next" onClick={next}>Continue <ArrowRight size={16}/></Button>:<Button variant="ghost" size="action" className="onboarding-next" onClick={confirm}>Confirm plan <Check size={16}/></Button>}</div>
  </>}
 </div></div>
}
