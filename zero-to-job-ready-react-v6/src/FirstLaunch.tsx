import { Input } from './components/ui/input'
import { Checkbox } from "./components/ui/checkbox"
import { Progress } from './components/ui/progress'
import { Button } from './components/ui/button'
import {useEffect,useMemo,useState} from 'react'
import {ArrowLeft,ArrowRight,CalendarDays,Check,Camera,Clock3,GraduationCap,ShieldCheck,Trash2,UserRound} from 'lucide-react'
import curriculum from './curriculum.json'
import type {Phase,Topic,TrackId} from './types'
import {processPhoto,photoErrorText} from './photo'

type TopicRow={topic:Topic}
type PlannedSession={id:string;title:string;date:string;startTime:string;minutes:number;topicCode:string;topicId:string;trackId:TrackId;done:false;custom:false;createdAt:number;status:'upcoming'}
export type FirstLaunchPlan={name:string;dailyMinutes:number;availableDays:number[];restDays:number[];startDate:string;targetDate:string;targetOptional:boolean;includeExt:boolean;activeTracks:TrackId[];entryMethod:'demo'|'signin'|'signup';photo?:string;trackAllocation:Record<TrackId,number>}
type Props={onConfirm:(plan:FirstLaunchPlan,sessions:PlannedSession[])=>void;onSkip:()=>void}
type Draft={step:number;entryMethod:FirstLaunchPlan['entryMethod'];name:string;photo?:string;dailyHours:number;availableDays:number[];startDate:string;targetDate:string;includeExt:boolean;activeTracks:TrackId[];trackAllocation:Record<TrackId,number>}
const KEY='zero-job-ready-onboarding-draft-v1'
const DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
const ALLOC_DEFAULTS:Record<TrackId,number>={fullstack:60,dsa:20,'generative-ai':10,'system-design':10,career:0}
const TRACKS:{id:TrackId;name:string;kind:string}[]=[
 {id:'fullstack',name:'Full-Stack Development',kind:'Main Track'},
 {id:'dsa',name:'Data Structures & Algorithms',kind:'Side Track'},
 {id:'generative-ai',name:'Generative AI',kind:'Side Track'},
 {id:'system-design',name:'System Design',kind:'Side Track'},
 {id:'career',name:'Career & Engineering Practice',kind:'Side Track'},
]
const iso=(date:Date)=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`
const today=()=>{const f=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Dhaka',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const x=(t:string)=>f.find(a=>a.type===t)?.value||'';return `${x('year')}-${x('month')}-${x('day')}`}
const defaultDraft=():Draft=>({step:0,entryMethod:'demo',name:'',photo:undefined,dailyHours:3,availableDays:[1,2,3,4,5],startDate:today(),targetDate:'',includeExt:false,activeTracks:['fullstack','dsa','generative-ai','system-design'],trackAllocation:{...ALLOC_DEFAULTS}})
function readDraft():Draft{
 try{
  const x=JSON.parse(localStorage.getItem(KEY)||'null')
  if(!x||typeof x!=='object')return defaultDraft()
  const d={...defaultDraft(),...x,step:Math.min(4,Math.max(0,Number(x.step)||0))} as Draft
  if(typeof d.name!=='string')d.name=''
  if(typeof d.photo!=='string'||!d.photo.startsWith('data:image/')||d.photo.length>60000)d.photo=undefined
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d.startDate)||d.startDate!==iso(new Date(`${d.startDate}T12:00:00`)))d.startDate=today()
  if(d.targetDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(d.targetDate)||d.targetDate!==iso(new Date(`${d.targetDate}T12:00:00`))))d.targetDate=''
  const dailyHours=Number(d.dailyHours);d.dailyHours=Number.isFinite(dailyHours)&&dailyHours>=0.5&&dailyHours<=8?dailyHours:3
  d.includeExt=Boolean(d.includeExt)
  d.entryMethod=['demo','signin','signup'].includes(d.entryMethod)?d.entryMethod:'demo'
  d.availableDays=Array.isArray(d.availableDays)?d.availableDays.filter((v:any)=>Number.isInteger(v)&&v>=0&&v<=6):defaultDraft().availableDays
  d.activeTracks=Array.isArray(d.activeTracks)?d.activeTracks.filter((id:any)=>['fullstack','dsa','generative-ai','system-design','career'].includes(id)):[...defaultDraft().activeTracks]
  if(!d.activeTracks.includes('fullstack'))d.activeTracks.unshift('fullstack')
  const alloc={...ALLOC_DEFAULTS,...(d.trackAllocation&&typeof d.trackAllocation==='object'?d.trackAllocation:{})}
  for(const t of TRACKS)alloc[t.id]=Math.max(0,Math.min(80,Math.round((Number(alloc[t.id])||0)/5)*5))
  d.trackAllocation=alloc
  return d
 }catch{return defaultDraft()}
}
function previewPlan(d:Draft){
 const phases=curriculum as unknown as Phase[]
 const trackOf=(p:Phase):TrackId=>p.trackId||(p.track==='side'?(p.name.toLowerCase().includes('system design')?'system-design':p.name.toLowerCase().includes('generative ai')?'generative-ai':'career'):p.track==='parallel'?(p.name.toLowerCase().includes('dsa')?'dsa':'career'):'fullstack')
 const priority:TrackId[]=['fullstack','dsa','generative-ai','system-design','career']
 const queues=new Map<TrackId,Array<{topic:Topic;trackId:TrackId}>>()
 for(const id of priority)queues.set(id,phases.filter(p=>(d.includeExt||!p.extension)&&trackOf(p)===id).flatMap(p=>p.modules.flatMap(m=>m.topics.map(topic=>({topic,trackId:id})))))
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
const STEP_TITLES=['','Your profile','Learning preferences','Study preferences','Review & start']

export default function FirstLaunch({onConfirm,onSkip}:Props){
 const [draft,setDraft]=useState<Draft>(readDraft)
 const [errors,setErrors]=useState<string[]>([])
 const [photoError,setPhotoError]=useState('')
 const preview=useMemo(()=>previewPlan(draft),[draft])
 useEffect(()=>{localStorage.setItem(KEY,JSON.stringify(draft))},[draft])
 const set=(patch:Partial<Draft>)=>setDraft(current=>({...current,...patch}))
 const enter=(method:Draft['entryMethod'])=>set({entryMethod:method,step:1})
 const back=()=>set({step:Math.max(0,draft.step-1)})
 const pickPhoto=async(file?:File)=>{
  setPhotoError('');if(!file)return
  const result=await processPhoto(file)
  if(!result.ok){setPhotoError(photoErrorText(result.error));return}
  set({photo:result.data})
 }
 const next=()=>{
  const nextErrors:string[]=[]
  if(draft.step===1&&!draft.name.trim())nextErrors.push('Enter a display name to continue.')
  if(draft.step===2&&!draft.activeTracks.includes('fullstack'))nextErrors.push('Keep the Main Track active; side tracks run alongside it.')
  if(draft.step===3&&!draft.availableDays.length)nextErrors.push('Choose at least one study day.')
  if(draft.step===3&&!draft.startDate)nextErrors.push('Choose a start date.')
  if(draft.step===3&&draft.targetDate&&draft.targetDate<draft.startDate)nextErrors.push('Target completion must be on or after your start date.')
  setErrors(nextErrors);if(nextErrors.length)return;set({step:Math.min(4,draft.step+1)})
 }
 const confirm=()=>{
  if(!preview.length){setErrors(['No sessions fit this week. Add a study day or increase your daily hours.']);return}
  const restDays=DAYS.map((_,i)=>i).filter(i=>!draft.availableDays.includes(i))
  onConfirm({name:draft.name.trim(),dailyMinutes:Math.round(draft.dailyHours*60),availableDays:draft.availableDays,restDays,startDate:draft.startDate,targetDate:draft.targetDate||'',targetOptional:!draft.targetDate,includeExt:draft.includeExt,activeTracks:draft.activeTracks,entryMethod:draft.entryMethod,photo:draft.photo,trackAllocation:draft.trackAllocation},preview)
  localStorage.removeItem(KEY)
 }
 const progress=draft.step===0?0:draft.step/4
 const initials=draft.name.trim()?draft.name.trim().split(/\s+/).filter(Boolean).map(w=>w[0]).slice(0,2).join('').toUpperCase():''
 return <div className="first-launch-screen"><div className="first-launch-glow"/><div className="first-launch-panel">
  <div className="first-launch-brand"><span><GraduationCap size={21}/></span><div><b>Zero to Job Ready</b></div></div>
  {draft.step===0?<>
   <div className="welcome-copy"><h1>Plan your learning week.</h1></div>
   <div className="welcome-choices">
    <Button variant="ghost" className="welcome-choice primary" onClick={()=>enter('signup')}><span><b>Create account</b><small>New learner · set up your plan</small></span><ArrowRight size={17}/></Button>
    <Button variant="ghost" className="welcome-choice" onClick={()=>enter('signin')}><span><b>Sign in</b><small>Returning learner on this device</small></span><ArrowRight size={17}/></Button>
   </div>
   <p className="local-only-note"><ShieldCheck size={14}/> Accounts are local to this browser. No cloud sync.</p><button className="skip-setup-link" onClick={onSkip}>Skip setup · use the 39-week plan</button>
  </>:<>
   <div className="onboarding-progress"><div><span>STEP {draft.step} OF 4</span><b>{STEP_TITLES[draft.step]}</b></div><Progress className="onboarding-progress-track" aria-label="Setup progress" value={progress*100}/></div>
   {draft.step===1&&<section className="onboarding-step">
    <label className="onboarding-label" htmlFor="onboardName">Display name <b>Required</b></label>
    <Input id="onboardName" className="onboarding-input" placeholder="Your name" maxLength={48} value={draft.name} onChange={e=>set({name:e.target.value})} aria-describedby={errors.length?'onboard-name-error':undefined}/>
    <div className="photo-picker">
     <span className="photo-preview">{draft.photo?<img src={draft.photo} alt="Profile preview"/>:initials?<b>{initials}</b>:<UserRound size={20}/>}</span>
     <div className="photo-actions">
      <label className="quiet-pill photo-button"><Camera size={14}/> {draft.photo?'Change photo':'Add photo'}<input id="onboardPhoto" type="file" accept="image/png,image/jpeg,image/webp" aria-label="Profile photo" onChange={e=>{pickPhoto(e.target.files?.[0]);e.target.value=''}}/></label>
      {draft.photo&&<button type="button" className="quiet-pill photo-button" onClick={()=>set({photo:undefined})}><Trash2 size={14}/> Remove</button>}
      <small>Optional · PNG, JPEG or WebP up to 10 MB</small>
     </div>
    </div>
    {photoError&&<p className="field-error" role="alert">{photoError}</p>}
   </section>}
   {draft.step===2&&<section className="onboarding-step">
    <div className="onboarding-label">Learning tracks <small>Main Track is always active. Pause Side Tracks anytime without losing progress.</small></div>
    <div className="onboarding-track-choice track-choice-compact">{TRACKS.map(t=>{const active=draft.activeTracks.includes(t.id);return <div className={`track-pick${active?' selected':''}`} key={t.id}>
     <label><Checkbox checked={active} disabled={t.id==='fullstack'} onCheckedChange={()=>set({activeTracks:active?draft.activeTracks.filter(x=>x!==t.id):[...draft.activeTracks,t.id]})}/><span><b>{t.name}</b><small>{t.kind}</small></span></label>
     {active&&<label className="track-allocation">Allocation <b>{draft.trackAllocation[t.id]||0}%</b><input aria-label={`${t.name} plan allocation`} type="range" min="0" max="80" step="5" value={draft.trackAllocation[t.id]||0} onChange={e=>set({trackAllocation:{...draft.trackAllocation,[t.id]:Number(e.target.value)}})}/></label>}
    </div>})}</div>
   </section>}
   {draft.step===3&&<section className="onboarding-step">
    <label className="onboarding-label" htmlFor="onboardHours">Daily study hours <b>{draft.dailyHours} h</b></label>
    <Input id="onboardHours" className="onboarding-range" type="range" min="0.5" max="8" step="0.5" value={draft.dailyHours} onChange={e=>set({dailyHours:Number(e.target.value)})}/>
    <div className="range-ends"><span>30 min</span><span>8 hours</span></div>
    <div className="onboarding-label">Available study days <small>Auto-plan skips days you leave off.</small></div>
    <div className="onboard-days">{DAYS.map((day,index)=><button key={day} className={draft.availableDays.includes(index)?'selected':''} aria-pressed={draft.availableDays.includes(index)} onClick={()=>set({availableDays:draft.availableDays.includes(index)?draft.availableDays.filter(x=>x!==index):[...draft.availableDays,index].sort()})}>{day}</button>)}</div>
    <div className="onboarding-date-grid">
     <label className="onboarding-label" htmlFor="onboardStart">Start date<Input id="onboardStart" className="onboarding-input" type="date" value={draft.startDate} onChange={e=>set({startDate:e.target.value})}/></label>
     <label className="onboarding-label" htmlFor="onboardTarget">Target completion <small>Optional</small><Input id="onboardTarget" className="onboarding-input" type="date" min={draft.startDate} value={draft.targetDate} onChange={e=>set({targetDate:e.target.value})}/></label>
    </div>
    <div className="onboarding-toggle"><Checkbox checked={draft.includeExt} onCheckedChange={e=>set({includeExt:e===true})}/><span><b>52-week program</b><small>Include optional extensions (13 extra weeks). Off = 39-week core.</small></span></div>
   </section>}
   {draft.step===4&&<section className="onboarding-step">
    <div className="review-summary">
     <div className="review-identity">{draft.photo?<img src={draft.photo} alt=""/>:initials?<span className="photo-preview"><b>{initials}</b></span>:<span className="photo-preview"><UserRound size={18}/></span>}<b>{draft.name.trim()||'Learner'}</b></div>
     <dl className="summary-rows">
      <div><dt>Program</dt><dd>{draft.includeExt?'52-week extension':'39-week core'}</dd></div>
      <div><dt>Daily study</dt><dd>{draft.dailyHours} h · {draft.availableDays.length} day{draft.availableDays.length===1?'':'s'}/week</dd></div>
      <div><dt>Study days</dt><dd>{draft.availableDays.map(d=>DAYS[d]).join(', ')||'None selected'}</dd></div>
      <div><dt>Start date</dt><dd>{draft.startDate}</dd></div>
      <div><dt>Target</dt><dd>{draft.targetDate||'Suggested (start + 9 months)'}</dd></div>
      <div><dt>Main Track</dt><dd>Full-Stack Development</dd></div>
      <div><dt>Side Tracks</dt><dd>{TRACKS.filter(t=>t.id!=='fullstack'&&draft.activeTracks.includes(t.id)).map(t=>t.name).join(', ')||'None'}</dd></div>
     </dl>
     <p className="summary-note">First week: <b>{preview.length}</b> study block{preview.length===1?'':'s'} scheduled. Nothing is saved until you confirm.</p>
   </div>
   </section>}
   {errors.length>0&&<div className="onboarding-errors" role="alert">{errors.map(e=><p key={e}>{e}</p>)}</div>}
   <div className="onboarding-actions"><Button variant="ghost" className="onboarding-back" onClick={back}><ArrowLeft size={16}/> Back</Button>{draft.step<4?<Button variant="ghost" size="action" className="onboarding-next" onClick={next}>Continue <ArrowRight size={16}/></Button>:<Button variant="ghost" size="action" className="onboarding-next" onClick={confirm}>Start learning <Check size={16}/></Button>}</div>
  </>}
 </div></div>
}
