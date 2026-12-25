import { Input } from '../../components/ui/input'
import { Checkbox } from "../../components/ui/checkbox"
import { Button } from '../../components/ui/button'
import { GoogleMark } from '../../components/shared/provider-marks'
import {useEffect,useMemo,useRef,useState} from 'react'
import {ArrowLeft,ArrowRight,Camera,Check,Eye,EyeOff,GraduationCap,Github,Apple,UserRound} from 'lucide-react'
import { toast } from 'sonner'
import curriculum from '../../content/curriculum.json'
import type {Phase,Topic,TrackId} from '../../types'
import {processPhoto,photoErrorText} from '../../lib/photo'

type PlannedSession={id:string;title:string;date:string;startTime:string;minutes:number;topicCode:string;topicId:string;trackId:TrackId;done:false;custom:false;createdAt:number;status:'upcoming'}
export type FirstLaunchPlan={name:string;dailyMinutes:number;availableDays:number[];restDays:number[];startDate:string;targetDate:string;targetOptional:boolean;includeExt:boolean;activeTracks:TrackId[];entryMethod:'demo'|'signin'|'signup';photo?:string;trackAllocation:Record<TrackId,number>}
type Props={onConfirm:(plan:FirstLaunchPlan,sessions:PlannedSession[])=>true|string}
type Screen='welcome'|'signup'|'login'|'onboarding'|'complete'
type Draft={screen:Screen;step:1|2;entryMethod:FirstLaunchPlan['entryMethod'];name:string;photo?:string;availableDays:number[];startDate:string;targetDate:string;includeExt:boolean;activeTracks:TrackId[];trackAllocation:Record<TrackId,number>}
const KEY='zero-job-ready-onboarding-draft-v1'
let draftWriteFailed=false
const DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
const ALLOC_DEFAULTS:Record<TrackId,number>={fullstack:60,dsa:20,'generative-ai':10,'system-design':10,career:0}
// Existing scheduling capacity: AppState.profile.dailyMinutes defaults to 180 and the
// auto-plan/rebalance engine already distributes work within it. Onboarding no longer
// exposes a daily-hours input, so schedule generation and the completion estimate both
// reuse this existing default — no new workload assumption is introduced.
const SCHEDULE_DAILY_MINUTES=180
const CORE_PROGRAMME='Full-Stack Development'
const TRACKS:{id:TrackId;name:string;kind:string}[]=[
 {id:'fullstack',name:'Full-Stack Development',kind:'Main Track'},
 {id:'dsa',name:'Data Structures & Algorithms',kind:'Side Track'},
 {id:'generative-ai',name:'Generative AI',kind:'Side Track'},
 {id:'system-design',name:'System Design',kind:'Side Track'},
 {id:'career',name:'Career & Engineering Practice',kind:'Side Track'},
]
const phaseList=curriculum as unknown as Phase[]
const coreWeeks=Math.max(...phaseList.filter(p=>!p.extension).map(p=>p.weeks[1]))
const totalWeeks=Math.max(...phaseList.map(p=>p.weeks[1]))
const iso=(date:Date)=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`
const today=()=>{const f=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Dhaka',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const x=(t:string)=>f.find(a=>a.type===t)?.value||'';return `${x('year')}-${x('month')}-${x('day')}`}
const formatDate=(value:string)=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric'}).format(new Date(`${value}T12:00:00`))
const defaultDraft=():Draft=>({screen:'welcome',step:1,entryMethod:'signup',name:'',photo:undefined,availableDays:[1,2,3,4,5],startDate:today(),targetDate:'',includeExt:false,activeTracks:['fullstack','dsa','generative-ai','system-design'],trackAllocation:{...ALLOC_DEFAULTS}})
function readDraft():Draft{
 try{
  const x=JSON.parse(localStorage.getItem(KEY)||'null')
  if(!x||typeof x!=='object')return defaultDraft()
  const d={...defaultDraft(),...x} as Draft
  // Resume semantics: new drafts carry `screen`; drafts from the previous four-step
  // flow are mapped onto the approved two-step structure (the Learning tracks and
  // Review steps were removed).
  if(!['welcome','signup','login','onboarding','complete'].includes(d.screen)){
   const legacy=Number((x as {step?:number}).step)||0
   d.screen=legacy<=0?'welcome':legacy===1?'onboarding':'onboarding'
   d.step=legacy<=1?1:2
   if(legacy>=4)d.screen='complete'
  }
  if(d.screen==='onboarding'&&d.step!==2)d.step=1
  if(typeof d.name!=='string')d.name=''
  if(typeof d.photo!=='string'||!d.photo.startsWith('data:image/')||d.photo.length>60000)d.photo=undefined
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d.startDate)||d.startDate!==iso(new Date(`${d.startDate}T12:00:00`)))d.startDate=today()
  if(d.targetDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(d.targetDate)||d.targetDate!==iso(new Date(`${d.targetDate}T12:00:00`))))d.targetDate=''
  d.includeExt=Boolean(d.includeExt)
  d.entryMethod=['demo','signin','signup'].includes(d.entryMethod)?d.entryMethod:'signup'
  d.availableDays=Array.isArray(d.availableDays)?d.availableDays.filter((v:any)=>Number.isInteger(v)&&v>=0&&v<=6):defaultDraft().availableDays
  d.activeTracks=Array.isArray(d.activeTracks)?d.activeTracks.filter((id:any)=>['fullstack','dsa','generative-ai','system-design','career'].includes(id)):[...defaultDraft().activeTracks]
  if(!d.activeTracks.includes('fullstack'))d.activeTracks.unshift('fullstack')
  const alloc={...ALLOC_DEFAULTS,...(d.trackAllocation&&typeof d.trackAllocation==='object'?d.trackAllocation:{})}
  for(const t of TRACKS)alloc[t.id]=Math.max(0,Math.min(80,Math.round((Number(alloc[t.id])||0)/5)*5))
  d.trackAllocation=alloc
  return d
 }catch{return defaultDraft()}
}
// Phase → track, identical to App's trackForPhase (single source of eligibility).
const trackOf=(p:Phase):TrackId=>p.trackId||(p.track==='side'?(p.name.toLowerCase().includes('system design')?'system-design':p.name.toLowerCase().includes('generative ai')?'generative-ai':'career'):p.track==='parallel'?(p.name.toLowerCase().includes('dsa')?'dsa':'career'):'fullstack')
// Shared scheduler eligibility: a phase counts only when its extension scope matches
// the include-ext setting AND its track is active — the exact rule App's auto-plan
// queues topics with (activeTracks + includeExt filters on allTopics).
function eligiblePhases(d:{includeExt:boolean;activeTracks:TrackId[]}){
 const active=new Set(d.activeTracks)
 return phaseList.filter(p=>(d.includeExt||!p.extension)&&active.has(trackOf(p)))
}
function previewPlan(d:Draft){
 const priority:TrackId[]=['fullstack','dsa','generative-ai','system-design','career']
 const queues=new Map<TrackId,Array<{topic:Topic;trackId:TrackId}>>()
 const elig=eligiblePhases(d)
 for(const id of priority)queues.set(id,elig.filter(p=>trackOf(p)===id).flatMap(p=>p.modules.flatMap(m=>m.topics.map(topic=>({topic,trackId:id})))))
 const cursors:Record<TrackId,number>={fullstack:0,dsa:0,'generative-ai':0,'system-design':0,career:0}
 const active=priority.filter(id=>d.activeTracks.includes(id));const base=new Date(`${d.startDate}T12:00:00`);const sessions:PlannedSession[]=[]
 for(let offset=0;offset<7;offset++){
  const date=new Date(base);date.setDate(base.getDate()+offset);if(!d.availableDays.includes(date.getDay()))continue
  let remaining=Math.max(30,SCHEDULE_DAILY_MINUTES);let slot=9*60
  const add=(id:TrackId,budget:number)=>{let left=Math.min(remaining,budget);while(left>=30&&cursors[id]<(queues.get(id)||[]).length){const row=queues.get(id)![cursors[id]++];const minutes=Math.min(90,left,Math.max(30,Math.round(row.topic.hours*60)));sessions.push({id:`preview-${row.topic.id}-${iso(date)}`,title:`Study · ${row.topic.title}`,date:iso(date),startTime:`${String(Math.floor(slot/60)).padStart(2,'0')}:${String(slot%60).padStart(2,'0')}`,minutes,topicCode:row.topic.code,topicId:row.topic.id,trackId:row.trackId,done:false,custom:false,createdAt:Date.now(),status:'upcoming'});remaining-=minutes;left-=minutes;slot+=minutes+15}}
  const mainBudget=active.includes('fullstack')?Math.min(remaining,Math.max(30,Math.round(SCHEDULE_DAILY_MINUTES*.5))):0;if(mainBudget)add('fullstack',mainBudget)
  const side=active.filter(id=>id!=='fullstack'&&cursors[id]<(queues.get(id)||[]).length)
  const sideBudget=side.length?Math.max(30,Math.floor(SCHEDULE_DAILY_MINUTES/(side.length*2))):0
  for(const id of side){if(remaining>=30)add(id,sideBudget)}
  for(const id of active){if(remaining<30)break;if(cursors[id]<(queues.get(id)||[]).length)add(id,remaining)}
 }
 return sessions
}
// Estimated completion = eligible workload (curriculum topic hours for active
// tracks in the selected core/extension scope — the exact set the scheduler queues;
// the 7-day previewPlan is partial, so the total is summed analytically, not derived
// from it) at the existing daily capacity over the selected study days.
// Distinct from the user-chosen target date.
function estimateCompletion(d:Draft):string{
 const days=d.availableDays.length
 if(!days||!d.startDate)return ''
 let minutes=0
 for(const p of eligiblePhases(d))for(const m of p.modules)for(const t of m.topics)minutes+=(t.hours||0)*60
 const weeks=minutes/(SCHEDULE_DAILY_MINUTES*days)
 const end=new Date(`${d.startDate}T12:00:00`)
 end.setDate(end.getDate()+Math.ceil(weeks)*7)
 return iso(end)
}

export default function FirstLaunch({onConfirm}:Props){
 const [draft,setDraft]=useState<Draft>(readDraft)
 const [nameError,setNameError]=useState('')
 const [daysError,setDaysError]=useState('')
 const [dateError,setDateError]=useState('')
 const [photoError,setPhotoError]=useState('')
 const [finishError,setFinishError]=useState('')
 const [email,setEmail]=useState('')
 const [password,setPassword]=useState('')
 const [showPassword,setShowPassword]=useState(false)
 const [authErrors,setAuthErrors]=useState<{email?:string;password?:string}>({})
 const [pending,setPending]=useState(false)
 const busyRef=useRef(false)
 // Screen-transition direction (forward/back) + a commit-scoped lock so a rapid
 // double click cannot fire the same navigation twice. The lock releases as soon
 // as the navigation commits (screen/step change), so it never delays the next
 // intentional step and adds no waiting time.
 const [navDir,setNavDir]=useState<'fwd'|'back'>('fwd')
 const navLock=useRef(false)
 useEffect(()=>{navLock.current=false},[draft.screen,draft.step])
 useEffect(()=>{ // FX-001: guarded draft persistence — onboarding keeps working in memory if storage fails
  try{localStorage.setItem(KEY,JSON.stringify(draft));if(draftWriteFailed){draftWriteFailed=false;toast.success('Onboarding progress saved.')}}
  catch{if(!draftWriteFailed){draftWriteFailed=true;toast.error("Couldn't save onboarding progress to this browser's storage.",{description:'You can keep going — progress stays for this session only.'})}}
 },[draft])
 const set=(patch:Partial<Draft>)=>setDraft(current=>({...current,...patch}))
 const go=(screen:Screen,step:Draft['step'],dir:'fwd'|'back',patch:Partial<Draft>={})=>{
  if(navLock.current)return
  navLock.current=true
  setNavDir(dir)
  set({screen,step,...patch})
 }
 const estimate=useMemo(()=>estimateCompletion(draft),[draft])
 const pickPhoto=async(file?:File)=>{
  setPhotoError('');if(!file)return
  const result=await processPhoto(file)
  if(!result.ok){setPhotoError(photoErrorText(result.error));return}
  set({photo:result.data})
 }
 const submitAuth=(method:'signup'|'login')=>{
  if(pending)return
  const next:{email?:string;password?:string}={}
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))next.email='Enter a valid email address.'
  if(method==='signup'?password.length<6:!password)next.password=method==='signup'?'Use at least 6 characters.':'Enter your password.'
  setAuthErrors(next)
  if(Object.keys(next).length)return
  setPending(true)
  // Busy state spans the React commit — no fabricated network request.
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
   setPending(false)
   // Passwords are never stored; the local account entry only records how the
   // learner entered (existing entryMethod model).
   go('onboarding',1,'fwd',{entryMethod:method==='signup'?'signup':'signin'})
   setPassword('')
  }))
 }
 const goBackFromAuth=()=>{setAuthErrors({});setPassword('');go('welcome',draft.step,'back')}
 const goBackFromStep=()=>{
  if(draft.step===2){go('onboarding',1,'back');return}
  go(draft.entryMethod==='signin'?'login':'signup',draft.step,'back')
 }
 const nextStep=()=>{
  if(draft.step===1){
   if(!draft.name.trim()){setNameError('Enter a name to continue.');return}
   setNameError('');go('onboarding',2,'fwd');return
  }
  if(!draft.availableDays.length){setDaysError('Choose at least one study day.');return}
  setDaysError('')
  if(!draft.startDate){setDateError('Choose a start date.');return}
  if(draft.targetDate&&draft.targetDate<draft.startDate){setDateError('Target date must be on or after your start date.');return}
  setDateError('')
  go('complete',draft.step,'fwd')
 }
 const finish=()=>{
  if(busyRef.current)return
  // Re-validate the completed onboarding state before persisting.
  if(!draft.name.trim()){setNameError('');go('onboarding',1,'back');return}
  if(!draft.availableDays.length){setDaysError('Choose at least one study day.');go('onboarding',2,'back');return}
  if(!draft.startDate){setDateError('Choose a start date.');go('onboarding',2,'back');return}
  if(draft.targetDate&&draft.targetDate<draft.startDate){setDateError('Target date must be on or after your start date.');go('onboarding',2,'back');return}
  setFinishError('')
  busyRef.current=true
  const restDays=DAYS.map((_,i)=>i).filter(i=>!draft.availableDays.includes(i))
  const plan:FirstLaunchPlan={name:draft.name.trim(),dailyMinutes:SCHEDULE_DAILY_MINUTES,availableDays:draft.availableDays,restDays,startDate:draft.startDate,targetDate:draft.targetDate||'',targetOptional:!draft.targetDate,includeExt:draft.includeExt,activeTracks:draft.activeTracks,entryMethod:draft.entryMethod,photo:draft.photo,trackAllocation:draft.trackAllocation}
  const result=onConfirm(plan,previewPlan(draft))
  busyRef.current=false
  if(result===true){localStorage.removeItem(KEY);return}
  setFinishError(result)
 }
 return <div className="first-launch-screen"><div className="first-launch-panel">
  {draft.screen==='welcome'&&<main key="welcome" className={`launch-welcome launch-anim launch-anim-${navDir}`}>
   <div className="launch-center">
    <div className="first-launch-brand"><span><GraduationCap size={22}/></span><div><b>LearnX</b></div></div>
    <h1 className="launch-tagline">Learn software engineering from zero. Become job-ready.</h1>
   </div>
   <div className="welcome-actions">
    <Button className="welcome-signup" onClick={()=>{setAuthErrors({});setPassword('');go('signup',draft.step,'fwd',{entryMethod:'signup'})}}>Sign up</Button>
    <Button variant="outline" className="welcome-login" onClick={()=>{setAuthErrors({});setPassword('');go('login',draft.step,'fwd',{entryMethod:'signin'})}}>Log in</Button>
   </div>
  </main>}
  {(draft.screen==='signup'||draft.screen==='login')&&<main key={draft.screen} className={`launch-auth launch-anim launch-anim-${navDir}`}>
   <div className="auth-topline">
    <button type="button" className="launch-back" aria-label="Go back" onClick={goBackFromAuth}><ArrowLeft size={18}/></button>
    <div className="first-launch-brand auth-brand"><span><GraduationCap size={22}/></span><div><b>LearnX</b></div></div>
   </div>
   <div className="auth-body">
    <h1>{draft.screen==='signup'?'Create account':'Welcome back'}</h1>
    <form className="auth-fields" onSubmit={e=>{e.preventDefault();submitAuth(draft.screen==='signup'?'signup':'login')}} noValidate>
     <div className="field">
      <label className="onboarding-label" htmlFor="authEmail">Email</label>
      <Input id="authEmail" type="email" autoComplete="email" placeholder="you@example.com" value={email} aria-invalid={Boolean(authErrors.email)} onChange={e=>{setEmail(e.target.value);setAuthErrors(a=>({...a,email:undefined}))}}/>
      {authErrors.email&&<p className="field-error" role="alert">{authErrors.email}</p>}
     </div>
     <div className="field">
      <label className="onboarding-label" htmlFor="authPassword">Password</label>
      <div className="password-field">
       <Input id="authPassword" type={showPassword?'text':'password'} autoComplete={draft.screen==='signup'?'new-password':'current-password'} placeholder="Enter your password" value={password} aria-invalid={Boolean(authErrors.password)} onChange={e=>{setPassword(e.target.value);setAuthErrors(a=>({...a,password:undefined}))}}/>
       <button type="button" className="password-eye" aria-label={showPassword?'Hide password':'Show password'} aria-pressed={showPassword} onClick={()=>setShowPassword(v=>!v)}>{showPassword?<EyeOff size={16}/>:<Eye size={16}/>}</button>
      </div>
      {authErrors.password&&<p className="field-error" role="alert">{authErrors.password}</p>}
     </div>
     <Button type="submit" className="auth-submit-button" aria-busy={pending} disabled={pending}>{draft.screen==='signup'?'Create account':'Log in'}</Button>
    </form>
    <div className="auth-divider" aria-hidden="true"><span>OR</span></div>
    <div className="auth-providers" role="group" aria-label="Continue with a provider">
     <button type="button" className="provider-icon" aria-label="Continue with Google" onClick={()=>toast.info('Google sign-in is not configured — an OAuth client ID and redirect URI are required.')}><GoogleMark size={17}/></button>
     <button type="button" className="provider-icon" aria-label="Continue with Apple" onClick={()=>toast.info('Apple sign-in is not configured — an Apple Services ID, key and redirect URI are required.')}><Apple size={18}/></button>
     <button type="button" className="provider-icon" aria-label="Continue with GitHub" onClick={()=>toast.info('GitHub sign-in is not configured — an OAuth App client ID, secret and callback URL are required.')}><Github size={17}/></button>
    </div>
   </div>
  </main>}
  {draft.screen==='onboarding'&&<main key={`onboarding-${draft.step}`} className={`launch-step launch-anim launch-anim-${navDir}`}>
   <div className="first-launch-brand step-brand"><span><GraduationCap size={22}/></span><div><b>LearnX</b></div></div>
   <header className="onboarding-head">
    <span className="step-indicator">STEP {draft.step} OF 2</span>
    <div className="onboarding-progress" role="progressbar" aria-label="Setup progress" aria-valuemin={1} aria-valuemax={2} aria-valuenow={draft.step}><i className={draft.step>=1?'on':''}/><i className={draft.step>=2?'on':''}/></div>
    <h1>{draft.step===1?'Your profile':'Study schedule'}</h1>
   </header>
   {draft.step===1&&<section className="onboarding-step">
    <div className="profile-photo-block">
     <label className="onboarding-avatar" title="Add photo">
      {draft.photo?<img src={draft.photo} alt="Profile preview"/>:<UserRound size={26}/>}
      <input id="onboardPhoto" type="file" accept="image/png,image/jpeg,image/webp" aria-label="Profile photo" onChange={e=>{pickPhoto(e.target.files?.[0]);e.target.value=''}}/>
     </label>
     <label className="photo-add" htmlFor="onboardPhoto"><Camera size={14}/> Add photo</label>
     {draft.photo&&<button type="button" className="photo-remove" onClick={()=>set({photo:undefined})}>Remove</button>}
     {photoError&&<p className="field-error" role="alert">{photoError}</p>}
    </div>
    <div className="field">
     <label className="onboarding-label" htmlFor="onboardName">Name</label>
     <Input id="onboardName" placeholder="Enter your name" maxLength={48} value={draft.name} aria-invalid={Boolean(nameError)} onChange={e=>{set({name:e.target.value});setNameError('')}}/>
     {nameError&&<p className="field-error" role="alert">{nameError}</p>}
    </div>
   </section>}
   {draft.step===2&&<section className="onboarding-step">
    <div className="field">
     <span className="onboarding-label" id="studyDaysLabel">Study days</span>
     <div className="onboard-days" role="group" aria-labelledby="studyDaysLabel">{DAYS.map((day,index)=><button key={day} type="button" className={draft.availableDays.includes(index)?'selected':''} aria-pressed={draft.availableDays.includes(index)} onClick={()=>{set({availableDays:draft.availableDays.includes(index)?draft.availableDays.filter(x=>x!==index):[...draft.availableDays,index].sort()});setDaysError('')}}>{day}</button>)}</div>
     {daysError&&<p className="field-error" role="alert">{daysError}</p>}
    </div>
    <div className="programme-row"><b>{CORE_PROGRAMME}</b><span>{draft.includeExt?totalWeeks:coreWeeks} weeks</span></div>
    <label className="onboarding-toggle extension-toggle"><Checkbox checked={draft.includeExt} onCheckedChange={e=>set({includeExt:e===true})}/><span>Include extensions</span></label>
    <div className="onboarding-date-grid">
     <label className="onboarding-label" htmlFor="onboardStart">Start date<Input id="onboardStart" className="onboarding-input" type="date" value={draft.startDate} onChange={e=>{set({startDate:e.target.value});setDateError('')}}/></label>
     <label className="onboarding-label" htmlFor="onboardTarget">Target date<Input id="onboardTarget" className="onboarding-input" type="date" min={draft.startDate} value={draft.targetDate} onChange={e=>{set({targetDate:e.target.value});setDateError('')}}/></label>
    </div>
    {dateError&&<p className="field-error" role="alert">{dateError}</p>}
    <div className="estimate-block"><span className="onboarding-label">Estimated completion</span><b className="estimate-value">{estimate?formatDate(estimate):'—'}</b></div>
   </section>}
   {finishError&&<div className="onboarding-errors" role="alert"><p>{finishError}</p></div>}
   <div className="onboarding-actions">
    <Button variant="ghost" className="onboarding-back" aria-label="Go back" onClick={goBackFromStep}><ArrowLeft size={18}/></Button>
    <Button variant="ghost" size="action" className="onboarding-next" onClick={nextStep}>Continue <ArrowRight size={16}/></Button>
   </div>
  </main>}
  {draft.screen==='complete'&&<main key="complete" className={`launch-complete launch-anim launch-anim-${navDir}`}>
   <div className="first-launch-brand"><span><GraduationCap size={22}/></span><div><b>LearnX</b></div></div>
   <span className="complete-mark" aria-hidden="true"><Check size={26}/></span>
   <h1>Your plan is ready.</h1>
   {finishError&&<div className="onboarding-errors" role="alert"><p>{finishError}</p></div>}
   <Button className="complete-cta" aria-busy={pending} onClick={finish}>Start learning</Button>
  </main>}
 </div></div>
}
