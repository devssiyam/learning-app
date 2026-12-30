import { Empty } from '../components/ui/empty'
import { AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogCancel } from '../components/ui/alert-dialog'
import { Checkbox } from '../components/ui/checkbox'
import { Progress } from '../components/ui/progress'
import { Skeleton } from '../components/ui/skeleton'
import { NativeSelect } from '../components/ui/native-select'
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Apple, ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, BarChart3, Bell, BookOpen, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Clock3, Command, Download, Flame, FolderOpen, Github, GraduationCap, Home, Info, Moon, MoreHorizontal, NotebookPen, Pencil, Search, SlidersHorizontal, Sparkles, Sun, SunMoon, Trash2, Trophy, Upload, UserRound, X, Zap } from 'lucide-react'
import curriculum from '../content/curriculum.json'
import appVersion from '../../package.json'
import { Button } from '../components/ui/button'
import { ActionButton } from '../components/ui/action-button'
import { Popover as PopoverPrimitive } from 'radix-ui'
import { Command as Palette, CommandInput, CommandList, CommandItem, CommandEmpty, CommandGroup } from '../components/ui/command'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from '../components/ui/dropdown-menu'
import { Popover, PopoverTrigger, PopoverContent, PopoverTitle, PopoverDescription, } from '../components/ui/popover'
import { Input } from '../components/ui/input'
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogClose } from '../components/ui/dialog'
import { Toaster, toast } from 'sonner'
import { Switch } from '../components/ui/switch'
import { fmtDuration } from '../lib/utils'
import { SearchField } from '../components/ui/search-field'
import { TopicPicker } from '../components/ui/topic-picker'

import type { Phase, TrackId } from '../types'
import TopicLearningHub, { type HubNote, type LearningResource } from '../features/topic/TopicLearningHub'
import NoteEditorFields from '../features/notes/NoteEditorFields'
import FirstLaunch, { type FirstLaunchPlan } from '../features/onboarding/FirstLaunch'
import { GoogleMark } from '../components/shared/provider-marks'
import FeedbackDialog from '../features/feedback/FeedbackDialog'
import { processPhoto, photoErrorText } from '../lib/photo'
import HeaderPopover from '../components/shared/HeaderPopover'
const LazyCurriculum=lazy(()=>import('../features/syllabus/CurriculumScreen'))
type SessionStatus='upcoming'|'inProgress'|'completed'|'missed'|'rescheduled'
type Session = { id:string; title:string; date:string; startTime?:string; minutes:number; topicCode?:string; topicId?:string; trackId?:TrackId; done:boolean; status?:SessionStatus; rescheduledFrom?:string; custom:boolean; createdAt:number; updatedAt?:number; actualMinutes?:number; protected?:boolean }
type Note = HubNote & { topicCode?:string }
type AppState = { onboardingComplete:boolean; profile:{name:string;photo?:string;startDate:string;targetDate:string;targetOptional:boolean;dailyMinutes:number;availableDays:number[];restDays:number[];includeExt:boolean;entryMethod:'demo'|'signin'|'signup';activeTracks:TrackId[];pausedTracks:TrackId[];trackAllocation:Record<TrackId,number>;homeSideTrack?:TrackId;homeSideTracks?:TrackId[]}; topics:Record<string,'todo'|'doing'|'done'>; reviewNeeded:Record<string,boolean>; confidence:Record<string,'understood'|'needs-review'>; lastViewedTopicId?:string; lastViewedSubtopicId?:string; subs:Record<string,boolean[]>; subtopicProgress:Record<string,boolean>; sessions:Session[]; notes:Note[]; resources:LearningResource[]; theme:'light'|'dark'; focusSeconds:number }
const phases = curriculum as unknown as Phase[]
const trackCatalog:{id:TrackId;name:string;type:'Main Track'|'Side Track';description:string}[]=[{id:'fullstack',name:'Full-Stack Development',type:'Main Track',description:'Primary roadmap · default priority'},{id:'dsa',name:'Data Structures & Algorithms',type:'Side Track',description:'Problem-solving and interview practice'},{id:'generative-ai',name:'Generative AI',type:'Side Track',description:'Applied generative AI engineering'},{id:'system-design',name:'System Design',type:'Side Track',description:'Architecture and scalable systems'},{id:'career',name:'Career & Engineering Practice',type:'Side Track',description:'Interview preparation, open source and technical presence'}]
const trackForPhase=(p:Phase):TrackId=>p.trackId||(p.track==='side'?(p.name.toLowerCase().includes('system design')?'system-design':p.name.toLowerCase().includes('generative ai')?'generative-ai':'career'):p.track==='parallel'?(p.name.toLowerCase().includes('dsa')?'dsa':'career'):'fullstack')
const allTopics = phases.flatMap(p=>p.modules.flatMap(m=>m.topics.map(t=>({topic:t,module:m,phase:p,trackId:trackForPhase(p)}))))
const trackName=(id?:TrackId)=>trackCatalog.find(t=>t.id===id)?.name||'Full-Stack Development'
const STORE='zero-job-ready-react-v1'
// FX-001: guarded persistence. In-memory state and the UI keep working when
// localStorage writes fail (private mode, quota, blocked storage). Feedback is
// shown once per failure streak; a later successful write clears the failure
// and confirms the save. User data is never auto-cleared.
let storeWriteFailed=false
const notifyStoreWrite=(ok:boolean)=>{
 if(!ok){
  if(!storeWriteFailed){storeWriteFailed=true;toast.error("Couldn't save your progress to this browser's storage.",{description:'Your changes still apply for this session. Storage may be full or blocked by the browser.'})}
 }else if(storeWriteFailed){storeWriteFailed=false;toast.success('Your progress was saved successfully.')}
}
const persistState=(s:AppState):boolean=>{
 if(storeReadProblem==='blocked')return false
 try{localStorage.setItem(STORE,JSON.stringify(s));notifyStoreWrite(true);return true}
 catch{notifyStoreWrite(false);return false}
}
const todayISO=()=>{const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Dhaka',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const part=(type:string)=>parts.find(x=>x.type===type)?.value||'';return `${part('year')}-${part('month')}-${part('day')}`}
const asDate=(s:string)=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,(m||1)-1,d||1)}
const isoDate=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
const validISODate=(v:unknown):v is string=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(asDate(v).getTime())&&isoDate(asDate(v))===v
const timeToMinutes=(time?:string)=>{const [h,m]=String(time||'09:00').split(':').map(Number);return (h||0)*60+(m||0)}
const minutesToTime=(minutes:number)=>`${String(Math.floor(minutes/60)%24).padStart(2,'0')}:${String(minutes%60).padStart(2,'0')}`
const addMonths=(s:string,n:number)=>{const d=asDate(s), day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+n);d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));return isoDate(d)}
const fmt=(s:string,opts:Intl.DateTimeFormatOptions={month:'short',day:'numeric'})=>new Intl.DateTimeFormat('en-US',opts).format(asDate(s))
const FOCUS_DEFAULT_MIN=45
const uid=()=>Math.random().toString(36).slice(2,10)
const cleanDisplayName=(value?:string)=>{const cleaned=String(value??'').replace(/\s+/g,' ').trim();return !cleaned||/^(undefined|null|n\/a|na|none|your profile)$/i.test(cleaned)?'':cleaned}
const firstNameOf=(value?:string)=>{const cleaned=cleanDisplayName(value);return cleaned?cleaned.split(' ')[0]:''}
const blankState=():AppState=>{const d=todayISO();return {onboardingComplete:false,profile:{name:'',startDate:d,targetDate:addMonths(d,9),targetOptional:true,dailyMinutes:180,availableDays:[1,2,3,4,5],restDays:[0,6],includeExt:false,entryMethod:'demo',activeTracks:['fullstack','dsa','generative-ai','system-design'],pausedTracks:[],trackAllocation:{fullstack:60,dsa:20,'generative-ai':10,'system-design':10,career:0}},topics:{},reviewNeeded:{},confidence:{},subs:{},subtopicProgress:{},sessions:[],notes:[],resources:[],theme:'dark',focusSeconds:25*60}}
function normalizeState(x:any):AppState{
 const defaults=blankState();const profile={...defaults.profile,...x?.profile};profile.name=cleanDisplayName(profile.name);
 // Repair invalid stored dates before any date math runs on them.
 if(!validISODate(profile.startDate))profile.startDate=defaults.profile.startDate;
 if(!validISODate(profile.targetDate)){profile.targetDate=addMonths(profile.startDate,profile.includeExt?12:9);profile.targetOptional=true}
 if(profile.targetDate===addMonths(profile.startDate,7))profile.targetDate=addMonths(profile.startDate,profile.includeExt?12:9);
 const dailyRaw=Number(profile.dailyMinutes);profile.dailyMinutes=Number.isFinite(dailyRaw)&&dailyRaw>0?Math.min(480,Math.max(30,dailyRaw)):defaults.profile.dailyMinutes;
 const dayList=(v:any)=>Array.isArray(v)?[...new Set(v.filter((d:any)=>Number.isInteger(d)&&d>=0&&d<=6))]:null;
 let availableDays=dayList(profile.availableDays);
 if(!availableDays||!availableDays.length){const rest=dayList(profile.restDays);availableDays=rest&&rest.length<7?[0,1,2,3,4,5,6].filter(d=>!rest.includes(d)):null}
 if(!availableDays||!availableDays.length)availableDays=[...defaults.profile.availableDays];
 const restDays=[0,1,2,3,4,5,6].filter(d=>!availableDays.includes(d));
 const validTracks=(v:any,fallback:TrackId[])=>Array.isArray(v)?v.filter((id:unknown):id is TrackId=>trackCatalog.some(t=>t.id===id)):fallback;
 const trackIdSet=new Set<string>(trackCatalog.map(t=>t.id));
 const migrateSession=(s:any):Session=>{
  const row=allTopics.find(x=>x.topic.id===s.topicId)||allTopics.find(x=>x.topic.code===s.topicCode);
  const allowed:SessionStatus[]=['upcoming','inProgress','completed','missed','rescheduled'];
  const status:SessionStatus=allowed.includes(s.status)?s.status:(s.done?'completed':'upcoming');
  const mins=Number(s.minutes);
  const minutes=Number.isFinite(mins)&&mins>0?mins:45;
  const startTime=typeof s.startTime==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s.startTime)?s.startTime:undefined;
  const created=Number(s.createdAt);
  const createdAt=created>0&&created<8640000000000000?created:Date.now();
  const date=validISODate(s.date)?s.date:isoDate(new Date(createdAt));
  const actualRaw=Number(s.actualMinutes);
  const actualMinutes=s.actualMinutes==null?undefined:Number.isFinite(actualRaw)&&actualRaw>=0?actualRaw:undefined;
  const title=typeof s.title==='string'&&s.title.trim()?s.title:'Untitled session';
  const trackId=trackIdSet.has(s.trackId)?s.trackId:row?.trackId||'fullstack';
  return {...s,title,date,startTime,minutes,actualMinutes,createdAt,topicId:row?.topic.id,topicCode:row?.topic.code||s.topicCode,trackId,protected:s.protected??Boolean(s.custom),done:status==='completed'||Boolean(s.done),status};
 };
 const migrateNote=(n:any):Note=>{
  const row=allTopics.find(x=>x.topic.id===n.topicId)||allTopics.find(x=>x.topic.code===n.topicCode);
  const rawCreated=Number(n.createdAt),rawUpdated=Number(n.updatedAt);
  const created=rawCreated>0&&rawCreated<8640000000000000?rawCreated:rawUpdated>0&&rawUpdated<8640000000000000?rawUpdated:Date.now();
  const updated=rawUpdated>0&&rawUpdated<8640000000000000?rawUpdated:created;
  const title=typeof n.title==='string'&&n.title.trim()?n.title:'Untitled note';
  const body=typeof n.body==='string'?n.body:String(n.body??'');
  return {...n,id:typeof n.id==='string'&&n.id?n.id:uid(),title,body,topicId:row?.topic.id,topicCode:row?.topic.code||n.topicCode,createdAt:created,updatedAt:updated};
 };
 const activeTracks=validTracks(profile.activeTracks,defaults.profile.activeTracks);if(!activeTracks.includes('fullstack'))activeTracks.unshift('fullstack');
 const trackAllocation={...defaults.profile.trackAllocation,...(profile.trackAllocation||{})};for(const t of trackCatalog)trackAllocation[t.id]=Math.max(0,Math.min(100,Number(trackAllocation[t.id])||0));
 const subs:Record<string,boolean[]>={};for(const [code,v] of Object.entries((x?.subs||{}) as Record<string,unknown>)){if(Array.isArray(v))subs[code]=v.map(Boolean)}
 const subtopicProgress:Record<string,boolean>={...(x?.subtopicProgress||{})};
 for(const row of allTopics){const code=row.topic.code;const prior=subs[code];const hasStable=row.topic.subtopicIds?.some(id=>typeof subtopicProgress[id]==='boolean');if(!Array.isArray(prior)&&!hasStable)continue;const values=[...(prior||[])];row.topic.subtopics.forEach((_,index)=>{const id=row.topic.subtopicIds?.[index]||`${row.topic.id}:subtopic:${index+1}`;if(typeof subtopicProgress[id]==='boolean')values[index]=subtopicProgress[id];else if(typeof values[index]==='boolean')subtopicProgress[id]=values[index]});subs[code]=values}
 const topics:Record<string,'todo'|'doing'|'done'>={};for(const [code,v] of Object.entries((x?.topics||{}) as Record<string,unknown>)){if(v==='todo'||v==='doing'||v==='done')topics[code]=v}
 const confidence:Record<string,'understood'|'needs-review'>={};for(const [id,v] of Object.entries((x?.confidence||{}) as Record<string,unknown>)){if(v==='understood'||v==='needs-review')confidence[id]=v}
 const seenSessions=new Set<string>();
 const sessions=Array.isArray(x?.sessions)?x.sessions.map(migrateSession).map((s:Session)=>{const id=typeof s.id==='string'&&s.id?s.id:uid();const nextId=seenSessions.has(id)?uid():id;seenSessions.add(nextId);return {...s,id:nextId}}):[];
 const seenNotes=new Set<string>();
 const notes=Array.isArray(x?.notes)?x.notes.map(migrateNote).map((n:Note)=>{const nextId=seenNotes.has(n.id)?uid():n.id;seenNotes.add(nextId);return {...n,id:nextId}}):[];
 const seenResources=new Set<string>();
 const resources=Array.isArray(x?.resources)?x.resources.filter((r:any)=>r&&r.id&&r.topicId&&r.title).map((r:any)=>{const nextId=seenResources.has(r.id)?uid():r.id;seenResources.add(nextId);return {...r,id:nextId}}):[];
 return {...defaults,...x,onboardingComplete:x?.onboardingComplete??true,profile:{...profile,availableDays,restDays,targetOptional:profile.targetOptional??false,entryMethod:['demo','signin','signup'].includes(profile.entryMethod)?profile.entryMethod:'demo',activeTracks,pausedTracks:validTracks(profile.pausedTracks,[]).filter(id=>!activeTracks.includes(id)),trackAllocation,homeSideTracks:Array.isArray(profile.homeSideTracks)?[...new Set(profile.homeSideTracks.filter((id:TrackId)=>trackCatalog.some(t=>t.type==='Side Track'&&t.id===id)))]:profile.homeSideTrack&&trackCatalog.some(t=>t.type==='Side Track'&&t.id===profile.homeSideTrack)?[profile.homeSideTrack]:['dsa'],homeSideTrack:undefined},topics,reviewNeeded:x?.reviewNeeded||{},confidence,subs,subtopicProgress,sessions,notes,resources,theme:x?.theme==='light'?'light':'dark'}
}
// Unreadable saved data must never be overwritten silently: keep a copy first,
// and if even that fails, block writes for this session.
let storeReadProblem:'backed-up'|'blocked'|null=null
function readState():AppState{
 let raw:string|null=null
 try{raw=localStorage.getItem(STORE);return raw?normalizeState(JSON.parse(raw)):blankState()}
 catch{
  storeReadProblem='blocked'
  if(raw){try{const key=`${STORE}-unreadable`;const old=localStorage.getItem(key);if(old!==raw)localStorage.setItem(old?`${key}-${Date.now()}`:key,raw);storeReadProblem='backed-up'}catch{}}
  return blankState()
 }
}
// F13: unreadable recovery backups are created by readState() above at
// `${STORE}-unreadable` (first copy) and `${STORE}-unreadable-${Date.now()}`
// (each later distinct copy). Accept only those two exact formats — the
// timestamped form's suffix must be all digits (Date.now() output).
// Anything else (`-unreadable-old`, `-unreadable-`, extra segments,
// `-unreadableX`, unrelated keys) is not a recovery backup. This one rule
// drives both the dialog's count and the Delete path's removal set.
function unreadableBackupKeys():string[]{
  const base=`${STORE}-unreadable`;const keys:string[]=[]
  for(let i=0;i<localStorage.length;i++){
    const key=localStorage.key(i);if(!key)continue
    if(key===base||(key.startsWith(`${base}-`)&&/^\d+$/.test(key.slice(base.length+1))))keys.push(key)
  }
  return keys
}
function clearLocalPdfFiles():Promise<void>{return new Promise((resolve,reject)=>{const request=indexedDB.open('zero-job-ready-resource-files-v1',1);request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains('files'))request.result.createObjectStore('files')};request.onerror=()=>reject(request.error);request.onsuccess=()=>{const db=request.result;if(!db.objectStoreNames.contains('files')){db.close();resolve();return}const tx=db.transaction('files','readwrite');tx.objectStore('files').clear();tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>{db.close();reject(tx.error)}}})}
const navItems=[['dashboard','Home',Home],['plan','Plan',CalendarDays],['curriculum','Syllabus',BookOpen],['notes','Notes',NotebookPen],['progress','Progress',BarChart3]] as const
const ROUTES=['dashboard','plan','curriculum','notes','progress','settings','topic']
// Screens live in the URL hash (#/plan, #/topic/<id>) so Back and refresh work.
const readHash=()=>{const match=/^#\/([a-z]+)(?:\/(.+))?$/.exec(window.location.hash);if(!match||!ROUTES.includes(match[1]))return null;const [,route,id='']=match;if(route==='topic'&&!allTopics.some(x=>x.topic.id===id))return null;return {route,topicId:route==='topic'?id:''}}
const themeNames={dark:'Charcoal',light:'Cloud'}
const statusLabel=(status:SessionStatus)=>status==='inProgress'?'In Progress':status==='completed'?'Completed':status==='missed'?'Missed':status==='rescheduled'?'Rescheduled':'Upcoming'

export default function App(){
 // Test hook (FX-001): lets the verification suite force a render crash to
 // prove the top-level Error Boundary recovers. Never set in production use.
 if((window as any).__LEARNX_FORCE_RENDER_ERROR)throw new Error('LearnX forced render error (test hook)')
  const [state,setState]=useState<AppState>(readState)
  const [route,setRoute]=useState(()=>readHash()?.route||'dashboard')
  const [returnRoute,setReturnRoute]=useState<string>(()=>window.history.state?.returnRoute||'curriculum')
  const [hubTopicId,setHubTopicId]=useState(()=>readHash()?.topicId||'')
  const [trackFilter,setTrackFilter]=useState('all')
  const [notesView,setNotesView]=useState<'all'|'browse'>('all')
  const [editingNoteId,setEditingNoteId]=useState('')
  const [noteSubtopic,setNoteSubtopic]=useState('')
  const [noteTrackFilter,setNoteTrackFilter]=useState('all')
  const [taskOpen,setTaskOpen]=useState(false)
  const [noteOpen,setNoteOpen]=useState(false)
  const [autoPlanOpen,setAutoPlanOpen]=useState(false)
  const [pendingAutoPlan,setPendingAutoPlan]=useState<Session[]>([])
  const [rescheduleOpen,setRescheduleOpen]=useState(false)
  const [rescheduleId,setRescheduleId]=useState('')
  const [rescheduleDate,setRescheduleDate]=useState(todayISO())
  const [rescheduleOverride,setRescheduleOverride]=useState(false)
  const [rescheduleAttempted,setRescheduleAttempted]=useState(false)
  const [taskAttempted,setTaskAttempted]=useState(false)
  const [taskConflictOverride,setTaskConflictOverride]=useState(false)
  const [noteAttempted,setNoteAttempted]=useState(false)
  const [noteTopicFilter,setNoteTopicFilter]=useState('all')
  const [noteDateFilter,setNoteDateFilter]=useState<'all'|'week'|'month'>('all')
  const [noteTypeFilter,setNoteTypeFilter]=useState<'all'|'topic'|'personal'>('all')
  const [noteSort,setNoteSort]=useState<'updated'|'created'>('updated')
  const [resetMode,setResetMode]=useState<'progress'|'workspace'|null>(null)
  const [undoInfo,setUndoInfo]=useState<{message:string;restoreSession?:Session;restoreSessions?:Session[];removedNote?:Note}|null>(null)
  const [curriculumFilter,setCurriculumFilter]=useState<'all'|'todo'|'doing'|'done'|'review'>('all')
  const [settingsReturn,setSettingsReturn]=useState<string>(()=>window.history.state?.settingsReturn||'dashboard')
  const [noteFiltersOpen,setNoteFiltersOpen]=useState(false)
  const [rebalanceOpen,setRebalanceOpen]=useState(false)
  const [rebalanceMoves,setRebalanceMoves]=useState<{id:string;title:string;from:string;to:string;startTime:string}[]>([])
  const [taskTitle,setTaskTitle]=useState('')
  const [taskDate,setTaskDate]=useState(todayISO())
  const [taskTime,setTaskTime]=useState('09:00')
  const [searchOpen,setSearchOpen]=useState(false)
  const [searchText,setSearchText]=useState('')
  const [manageTracksOpen,setManageTracksOpen]=useState(false)
  const searchReturnRef=useRef<HTMLElement|null>(null)
  const dialogReturnRef=useRef<HTMLElement|null>(null)
  const [authOpen,setAuthOpen]=useState(false)
  // PR #27: true only between a successful DONE save and the explicit ENTER LEARNX
  // click. The persisted state is already complete at that point; this flag merely
  // keeps the launch surface (Ready screen) mounted instead of the app shell.
  const [setupSaved,setSetupSaved]=useState(false)
  const [feedbackOpen,setFeedbackOpen]=useState(false)
  const [importPending,setImportPending]=useState<AppState|null>(null)
  // UI-23: this AlertDialog is opened programmatically (file-picker flow, no
  // Radix Trigger) and the file input is display:none, so Radix has no
  // restorable trigger and focus falls to <body> on Cancel. Restore focus
  // to the Import trigger via onCloseAutoFocus when closed via Cancel.
  // F04: the trigger is a native <button> in the normal Tab order (the hidden
  // input stays out of it); Enter/Space announce a click natively — no
  // competing key handlers. The button ref above is that same element.
  const importTriggerRef=useRef<HTMLButtonElement|null>(null)
  const importInputRef=useRef<HTMLInputElement|null>(null)
  const importCancelRef=useRef(false)
  const [photoError,setPhotoError]=useState('')
  const [photoPreviewOpen,setPhotoPreviewOpen]=useState(false)
  const [photoDeleteConfirm,setPhotoDeleteConfirm]=useState(false)
  const [authMode,setAuthMode]=useState<'learner'|'admin'>('learner')
  const [authEmail,setAuthEmail]=useState('')
  const [authPassword,setAuthPassword]=useState('')
  const [selectedPlanDay,setSelectedPlanDay]=useState(todayISO())
  const [taskMinutes,setTaskMinutes]=useState(45)
  const [taskTopic,setTaskTopic]=useState('')
  const [noteTitle,setNoteTitle]=useState('')
  const [noteBody,setNoteBody]=useState('')
  const [noteTopic,setNoteTopic]=useState('')
  const [query,setQuery]=useState('')
  const [planOffset,setPlanOffset]=useState(0)
  const [planView,setPlanView]=useState<'week'|'month'>('week')
  const [planMonthOffset,setPlanMonthOffset]=useState(0)
  const [currSearch,setCurrSearch]=useState('')
  const [focusRunning,setFocusRunning]=useState(false)
  const [focusLeft,setFocusLeft]=useState(FOCUS_DEFAULT_MIN*60)
  const [dayTick,setDayTick]=useState(0)
  const externalState=useRef<AppState|null>(null)
  const mainColumnRef=useRef<HTMLDivElement|null>(null)

  // UI-06: .main-column is the single persistent scroller for every primary
  // screen. When the primary route changes, the destination starts at the
  // top. Keyed on route only, so local interactions (filters, tabs, dialogs,
  // ordinary re-renders) never reset scroll. Layout effect runs before paint,
  // so there is no visible jump from the previous screen's offset.
  useLayoutEffect(()=>{if(mainColumnRef.current)mainColumnRef.current.scrollTop=0},[route])

  useEffect(()=>{
    const hash=`#/${route}${route==='topic'?`/${hubTopicId}`:''}`
    const current=window.history.state
    const extra={returnRoute,settingsReturn}
    if(window.location.hash===hash){window.history.replaceState({prev:current?.prev,...extra},'');return}
    const from=readHash()?.route
    // First load, and topic-to-topic moves, replace the entry instead of stacking.
    if(!from||(from==='topic'&&route==='topic'))window.history.replaceState({prev:current?.prev,...extra},'',hash)
    else window.history.pushState({prev:from,...extra},'',hash)
  },[route,hubTopicId,returnRoute,settingsReturn])
  useEffect(()=>{
    const onPop=()=>{
      const next=readHash();if(!next)return
      setRoute(next.route);if(next.topicId)setHubTopicId(next.topicId)
      if(window.history.state?.returnRoute)setReturnRoute(window.history.state.returnRoute)
      if(window.history.state?.settingsReturn)setSettingsReturn(window.history.state.settingsReturn)
      setTaskOpen(false);setNoteOpen(false);setAutoPlanOpen(false);setRescheduleOpen(false);setRebalanceOpen(false);setAuthOpen(false);setFeedbackOpen(false);setSearchOpen(false);setResetMode(null);setImportPending(null)
    }
    window.addEventListener('popstate',onPop)
    return()=>window.removeEventListener('popstate',onPop)
  },[])

  useEffect(()=>{document.documentElement.dataset.theme=state.theme;document.documentElement.classList.toggle('dark',state.theme==='dark');if(externalState.current!==state)persistState(state)},[state])
  // 5. Another tab saved or reset the workspace: adopt it instead of overwriting it.
  useEffect(()=>{
    const onStorage=(event:StorageEvent)=>{
      if(event.storageArea!==localStorage||(event.key!==STORE&&event.key!==null))return
      try{const next=event.newValue?normalizeState(JSON.parse(event.newValue)):blankState();externalState.current=next;setUndoInfo(null);setState(next)}catch{}
    }
    window.addEventListener('storage',onStorage)
    return()=>window.removeEventListener('storage',onStorage)
  },[])
  // F03/UI-24: the unreadable-data warning is rendered in-flow (see
  // storageWarning below) instead of as a persistent bottom toast, so it can
  // never overlay the Welcome screen's Get Started action on mobile.
  useEffect(()=>{document.documentElement.dataset.theme=state.theme;document.documentElement.classList.toggle('dark',state.theme==='dark')},[])
  useEffect(()=>{if(!undoInfo)return;const id=window.setTimeout(()=>setUndoInfo(null),8000);return()=>clearTimeout(id)},[undoInfo])
  useEffect(()=>{
    const root=document.documentElement
    const onPointer=()=>{root.dataset.inputModality='pointer'}
    const onKey=(event:KeyboardEvent)=>{
      const el=event.target as HTMLElement|null
      const field=el?.tagName==='TEXTAREA'||el?.tagName==='SELECT'||Boolean(el?.isContentEditable)||(el?.tagName==='INPUT'&&!['button','checkbox','radio','submit','reset','range','file','color'].includes((el as HTMLInputElement).type))
      const navigate=['Tab','Escape','Home','End','PageUp','PageDown'].includes(event.key)||event.key.startsWith('Arrow')
      const activate=(event.key==='Enter'||event.key===' ')&&!field
      if(navigate||activate)root.dataset.inputModality='keyboard'
    }
    document.addEventListener('pointerdown',onPointer,true)
    document.addEventListener('keydown',onKey,true)
    return()=>{document.removeEventListener('pointerdown',onPointer,true);document.removeEventListener('keydown',onKey,true)}
  },[])
  useEffect(()=>{
    if(searchOpen){if(!searchReturnRef.current){const active=document.activeElement;if(active instanceof HTMLElement&&active!==document.body)searchReturnRef.current=active}return}
    const trigger=searchReturnRef.current;searchReturnRef.current=null
    if(!trigger?.isConnected)return
    const id=window.requestAnimationFrame(()=>{
      const active=document.activeElement as HTMLElement|null
      const focusLost=!active||active===document.body||Boolean(active.closest?.('.search-dialog'))
      if(focusLost&&trigger.isConnected)trigger.focus({preventScroll:true})
    })
    return()=>window.cancelAnimationFrame(id)
  },[searchOpen])
  const resetSearchScroll=useCallback(()=>{ const list=document.querySelector('.search-dialog [data-slot="command-list"]'); if(!list) return; list.scrollTop=0; window.requestAnimationFrame(()=>{ list.scrollTop=0 }) },[])
  const appDialogOpen=autoPlanOpen||rescheduleOpen||rebalanceOpen||taskOpen||noteOpen||authOpen||feedbackOpen||importPending!==null||resetMode!==null
  const appDialogWasOpen=useRef(false)
  useEffect(()=>{
    const remember=(target:EventTarget|null)=>{
      const el=target as HTMLElement|null
      if(!el||el.closest?.('.app-dialog,[data-slot="dialog-content"]'))return
      const active=document.activeElement
      const insideDialog=active instanceof HTMLElement&&Boolean(active.closest('.app-dialog,[data-slot="dialog-content"]'))
      const candidate=(active instanceof HTMLElement&&active!==document.body&&!insideDialog)?active:(el.closest?.('button,[role="menuitem"],a') as HTMLElement|null)
      if(candidate&&candidate!==document.body)dialogReturnRef.current=candidate
    }
    const onClick=(event:MouseEvent)=>remember(event.target)
    const onKeyDown=(event:KeyboardEvent)=>{if(event.key==='Enter'||event.key===' ')remember(event.target)}
    document.addEventListener('click',onClick,true)
    document.addEventListener('keydown',onKeyDown,true)
    return()=>{document.removeEventListener('click',onClick,true);document.removeEventListener('keydown',onKeyDown,true)}
  },[])
  useEffect(()=>{
    if(appDialogOpen){appDialogWasOpen.current=true;return}
    if(!appDialogWasOpen.current)return
    appDialogWasOpen.current=false
    const trigger=dialogReturnRef.current
    if(!trigger?.isConnected)return
    const id=window.requestAnimationFrame(()=>{
      const active=document.activeElement as HTMLElement|null
      const focusLost=!active||active===document.body||Boolean(active.closest?.('.app-dialog,[data-slot="dialog-content"]'))
      if(focusLost&&trigger.isConnected)trigger.focus({preventScroll:true})
    })
    return()=>window.cancelAnimationFrame(id)
  },[appDialogOpen])
  useEffect(()=>{
    const refresh=()=>setDayTick(x=>x+1)
    const id=window.setInterval(refresh,60000)
    window.addEventListener('focus',refresh)
    document.addEventListener('visibilitychange',refresh)
    return ()=>{window.clearInterval(id);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)}
  },[])
  // Interval callbacks may be delayed when the tab is in the background.
  useEffect(()=>{
    if(!focusRunning)return
    const deadline=Date.now()+focusLeft*1000
    const id=window.setInterval(()=>{
      const left=Math.max(0,Math.ceil((deadline-Date.now())/1000))
      setFocusLeft(left)
      if(left>0)return
      window.clearInterval(id)
      setFocusRunning(false)
      const session:Session={id:uid(),title:'Focus session',date:todayISO(),minutes:FOCUS_DEFAULT_MIN,trackId:'fullstack',actualMinutes:FOCUS_DEFAULT_MIN,done:true,custom:true,createdAt:Date.now()}
      setState(s=>({...s,sessions:[...s.sessions,session]}))
      toast.success('Focus session complete',{description:`${FOCUS_DEFAULT_MIN} focused minutes added to your activity.`})
    },1000)
    return()=>window.clearInterval(id)
  },[focusRunning])
  const resetTimer=()=>{setFocusRunning(false);setFocusLeft(FOCUS_DEFAULT_MIN*60)}
  const update=(fn:(s:AppState)=>AppState)=>setState(s=>fn(s))
  const setProgramScope=(includeExt:boolean)=>update(s=>({...s,profile:{...s.profile,includeExt,targetDate:s.profile.targetOptional?addMonths(s.profile.startDate,includeExt?12:9):s.profile.targetDate}}))
  const resetLearningProgress=()=>{resetTimer();setUndoInfo(null);update(s=>({...s,topics:{},subs:{},subtopicProgress:{},reviewNeeded:{},confidence:{},lastViewedTopicId:undefined,lastViewedSubtopicId:undefined,sessions:s.sessions.filter(x=>statusOf(x)!=='completed').map(x=>x.status==='inProgress'?{...x,status:'upcoming' as const,done:false}:x)}));setResetMode(null);toast.success('Learning progress reset',{description:'Notes, preferences and scheduled sessions were kept.'})}
  const resetEntireWorkspace=async()=>{resetTimer();setUndoInfo(null);localStorage.removeItem(STORE);localStorage.removeItem('zero-job-ready-onboarding-draft-v1');let pdfsCleared=true;try{await clearLocalPdfFiles()}catch{pdfsCleared=false}setState(blankState());setRoute('dashboard');setResetMode(null);toast.success('Workspace reset',{description:'Your local setup, plan, notes, resources and progress were cleared.'});if(!pdfsCleared)toast.error('Workspace data was cleared, but browser storage could not clear its PDF files. Clear site data in browser settings.')}
  // F13: Reset All must not silently keep or delete unreadable recovery
  // backups. The workspace confirmation dialog asks explicitly when any
  // exist (see the reset dialog); the general confirmation alone is never
  // treated as consent to delete them. Dismissing the dialog cancels.
  const unreadableBackups=resetMode==='workspace'?unreadableBackupKeys():[]
  const resetBusyRef=useRef(false)
  const resetEntireWorkspaceChoice=async(deleteBackups:boolean)=>{
    if(resetBusyRef.current)return
    resetBusyRef.current=true
    try{
      if(deleteBackups){
        try{unreadableBackupKeys().forEach(key=>localStorage.removeItem(key))}
        catch{toast.error('Recovery backups could not be deleted',{description:'The workspace was not reset. Your data is unchanged — cancel or try again.'});return}
      }
      await resetEntireWorkspace()
    }finally{resetBusyRef.current=false}
  }
  const topicStatus=(code:string)=>{const saved=state.topics[code];if(saved)return saved;const row=allTopics.find(x=>x.topic.code===code);const checks=state.subs[code]||[];if(row&&checks.length>=row.topic.subtopics.length&&row.topic.subtopics.length>0&&row.topic.subtopics.every((_,i)=>checks[i]))return 'done';return checks.some(Boolean)?'doing':'todo'}
  const activeTrackSet=new Set<TrackId>(state.profile.activeTracks)
  const overviewTopics=allTopics.filter(x=>activeTrackSet.has(x.trackId)&&(state.profile.includeExt||!x.phase.extension))
  const overviewPhases=phases.filter(p=>activeTrackSet.has(trackForPhase(p))&&(state.profile.includeExt||!p.extension))
  const overviewTotal=overviewTopics.length
  const doneTopics=overviewTopics.filter(x=>topicStatus(x.topic.code)==='done').length
  const totalHours=overviewPhases.reduce((a,p)=>a+p.hours,0)
  const excludedTrackCount=trackCatalog.filter(t=>!activeTrackSet.has(t.id)).length
  const filteredTopics=allTopics.filter(({topic,module,phase})=>!phase.extension||state.profile.includeExt).filter(x=>!currSearch||`${x.topic.code} ${x.topic.title} ${x.module.name} ${x.phase.name}`.toLowerCase().includes(currSearch.toLowerCase()))
  const statusOf=(session:Session):SessionStatus=>{if(session.done||session.status==='completed')return 'completed';if(session.status==='inProgress')return 'inProgress';if(session.date<todayISO())return 'missed';return session.status==='rescheduled'?'rescheduled':'upcoming'}
  const todaySessions=state.sessions.filter(s=>s.date===todayISO()).sort((a,b)=>Number(statusOf(a)==='completed')-Number(statusOf(b)==='completed')||timeToMinutes(a.startTime)-timeToMinutes(b.startTime))
  const upcoming=state.sessions.filter(s=>s.date>=todayISO()&&statusOf(s)!=='completed').sort((a,b)=>a.date.localeCompare(b.date)).slice(0,4)
  const missedSessions=state.sessions.filter(s=>statusOf(s)==='missed')
  const dueSessions=missedSessions.length
  const progress=Math.min(1,doneTopics/Math.max(1,overviewTotal))
  const historyStart=(()=>{const d=asDate(todayISO());d.setDate(d.getDate()-6);return isoDate(d)})()
  const recentSessions=state.sessions.filter(s=>s.date>=historyStart&&s.date<=todayISO())
  const recentDue=recentSessions.filter(s=>!state.profile.restDays.includes(asDate(s.date).getDay()))
  const recentCompleted=recentDue.filter(s=>statusOf(s)==='completed')
  const studyDaysHit=new Set(recentCompleted.map(s=>s.date)).size
  const studyDaysPlanned=Array.from({length:7},(_,i)=>{const d=asDate(historyStart);d.setDate(d.getDate()+i);const value=isoDate(d);return value<=todayISO()&&state.profile.availableDays.includes(d.getDay())?value:''}).filter(Boolean).length
  const weeklyHours=recentSessions.reduce((sum,s)=>sum+(s.actualMinutes||0),0)/60
  const weeklyPlannedHours=recentDue.reduce((sum,s)=>sum+s.minutes,0)/60
  const observedDays=new Set(recentSessions.map(s=>s.date)).size
  const completedTopicDates=recentCompleted.map(s=>s.date)
  const earliestData=state.sessions.filter(s=>statusOf(s)==='completed').map(s=>s.date).sort()[0]
  const dataSpanDays=earliestData?Math.floor((asDate(todayISO()).getTime()-asDate(earliestData).getTime())/86400000)+1:0
  const paceRatio=recentDue.length?recentCompleted.length/recentDue.length:null
  const projectedDays=doneTopics>0&&observedDays>=5&&dataSpanDays>=5?Math.ceil((Math.max(0,overviewTotal-doneTopics)/(doneTopics/dataSpanDays))):null
  const projectedDate=projectedDays===null?null:(()=>{const d=asDate(todayISO());d.setDate(d.getDate()+projectedDays);return isoDate(d)})()
  const phaseProgress=(p:Phase)=>{const list=p.modules.flatMap(m=>m.topics);const done=list.filter(t=>topicStatus(t.code)==='done').length;return [done,list.length] as const}
  const completedSessions=useMemo(()=>state.sessions.filter(s=>statusOf(s)==='completed').sort((a,b)=>b.createdAt-a.createdAt),[state.sessions])
  const displayName=cleanDisplayName(state.profile.name)
  const firstName=firstNameOf(state.profile.name)
  const currentWeek=Math.max(1,Math.floor((Date.now()-asDate(state.profile.startDate).getTime())/(7*86400000))+1)
  const currentWeekStart=(()=>{const d=asDate(todayISO());d.setDate(d.getDate()-((d.getDay()+6)%7));return isoDate(d)})()
  const currentWeekDays=Array.from({length:7},(_,i)=>{const d=asDate(currentWeekStart);d.setDate(d.getDate()+i);return isoDate(d)})
  // F08 (investigated, tests/e2e/f08-verify.mjs): weekFocus (Progress) and
  // homeWeekMinutes (Home) are intentionally DIFFERENT metrics over the same
  // Mon-Sun week, as their labels state ("focus time" vs "minutes studied"):
  // Progress sums only recorded actualMinutes (written solely by the Focus
  // Timer); Home sums completed sessions at actualMinutes ?? planned minutes
  // (the app-wide session-duration rule). Missing actualMinutes (undefined)
  // falls back to planned; an explicit recorded 0 stays 0 (nullish, not
  // truthy) — migrateSession preserves 0 deliberately. Different values for
  // the same week are correct — do not unify without changing both labels
  // and semantics.
  const weekFocus=currentWeekDays.map(date=>({date,label:fmt(date,{weekday:'short'}),minutes:state.sessions.reduce((sum,s)=>sum+(s.date===date?(s.actualMinutes||0):0),0)}))
  const homeWeekMinutes=currentWeekDays.map(day=>state.sessions.filter(s=>s.date===day&&statusOf(s)==='completed').reduce((n,s)=>n+(s.actualMinutes??s.minutes),0))
  const homeWeekMax=Math.max(1,...homeWeekMinutes)
  const weekStart=(()=>{const d=asDate(currentWeekStart);d.setDate(d.getDate()+planOffset*7);return isoDate(d)})()
  const weekDays=Array.from({length:7},(_,i)=>{const d=asDate(weekStart);d.setDate(d.getDate()+i);return isoDate(d)})
  const monthAnchor=(()=>{const d=asDate(todayISO());d.setDate(1);d.setMonth(d.getMonth()+planMonthOffset);return d})()
  const monthFirst=isoDate(monthAnchor)
  const monthLabel=fmt(monthFirst,{month:'short',year:'numeric'})
  const monthDays=(()=>{const y=monthAnchor.getFullYear(),m=monthAnchor.getMonth();const total=new Date(y,m+1,0).getDate();return Array.from({length:total},(_,i)=>isoDate(new Date(y,m,i+1)))})()
  const monthCells=(()=>{const y=monthAnchor.getFullYear(),m=monthAnchor.getMonth();const cells:{date:string;other:boolean}[]=[];const lead=(asDate(monthFirst).getDay()+6)%7;for(let i=lead;i>0;i--)cells.push({date:isoDate(new Date(y,m,1-i)),other:true});for(const date of monthDays)cells.push({date,other:false});const tail=(7-cells.length%7)%7;for(let i=1;i<=tail;i++)cells.push({date:isoDate(new Date(y,m+1,i)),other:true});return cells})()
  const activePlanDay=planView==='week'
    ? (weekDays.includes(selectedPlanDay)?selectedPlanDay:weekDays[0])
    : (monthDays.includes(selectedPlanDay)?selectedPlanDay:monthFirst)
  const monthOffsetFor=(date:string)=>{const d=asDate(date),c=asDate(todayISO());return (d.getFullYear()-c.getFullYear())*12+(d.getMonth()-c.getMonth())}
  const switchPlanView=(view:'week'|'month')=>{
    if(view===planView)return
    if(view==='month'){setPlanMonthOffset(monthOffsetFor(activePlanDay))}
    else{const monday=(value:string)=>{const d=asDate(value);d.setDate(d.getDate()-((d.getDay()+6)%7));return d};setPlanOffset(Math.round((monday(activePlanDay).getTime()-monday(todayISO()).getTime())/(7*86400000)))}
    setPlanView(view)
  }
  const topicMap=useMemo(()=>new Map(allTopics.map(x=>[x.topic.code,x])),[])
  const topicIdMap=useMemo(()=>new Map(allTopics.map(x=>[x.topic.id,x])),[])
  const visibleCurriculum=allTopics.filter(x=>(state.profile.includeExt||!x.phase.extension)&&state.profile.activeTracks.includes(x.trackId))
  const statsForTrack=(id:TrackId)=>{const list=allTopics.filter(x=>x.trackId===id&&(state.profile.includeExt||!x.phase.extension));const done=list.filter(x=>topicStatus(x.topic.code)==='done').length;const doing=list.filter(x=>topicStatus(x.topic.code)==='doing').length;return {list,done,doing,started:done>0||doing>0,total:list.length,next:list.find(x=>topicStatus(x.topic.code)!=='done')}}
  const mainTrackStats=statsForTrack('fullstack')
  const sideTracks=trackCatalog.filter(t=>t.type==='Side Track')
  const validSideTrack=(id?:string)=>Boolean(id&&trackCatalog.some(t=>t.type==='Side Track'&&t.id===id))
  const homeSideTrackIds:TrackId[]=Array.isArray(state.profile.homeSideTracks)?[...new Set(state.profile.homeSideTracks.filter(id=>validSideTrack(id)))]:state.profile.homeSideTrack&&validSideTrack(state.profile.homeSideTrack)?[state.profile.homeSideTrack]:['dsa']
  const visibleSideTracks=sideTracks.filter(t=>homeSideTrackIds.includes(t.id))
  const toggleSideTrackVisibility=(id:TrackId)=>update(s=>{const current:TrackId[]=Array.isArray(s.profile.homeSideTracks)?s.profile.homeSideTracks.filter(x=>validSideTrack(x)):s.profile.homeSideTrack&&validSideTrack(s.profile.homeSideTrack)?[s.profile.homeSideTrack]:['dsa'];const next=current.filter(x=>x!==id);if(!current.includes(id))next.push(id);return {...s,profile:{...s.profile,homeSideTracks:next,homeSideTrack:undefined}}})
  const sessionTrackOf=(s:Session)=>s.trackId||'fullstack'
  const seenTodayIds=new Set<string>()
  const dedupedToday=todaySessions.filter(s=>{if(seenTodayIds.has(s.id))return false;seenTodayIds.add(s.id);return true})
  const mainTodaySessions=dedupedToday.filter(s=>sessionTrackOf(s)==='fullstack')
  const sideSessionsById=new Map<TrackId,Session[]>(visibleSideTracks.map(t=>[t.id,dedupedToday.filter(s=>sessionTrackOf(s)===t.id)]))
  // Resolve a scheduled session's topic the way Plan does: topicId first, then topicCode —
  // a valid code-only session must not be dropped just because topicId is absent/unresolved.
  const homeTopicOf=(s:Session)=>{if(s.topicId){const hit=topicIdMap.get(s.topicId);if(hit)return hit}return s.topicCode?topicMap.get(s.topicCode):undefined}
  const seenHomeTopicIds=new Set<string>()
  const todayTopics=[...mainTodaySessions,...visibleSideTracks.flatMap(t=>sideSessionsById.get(t.id)||[])].map(homeTopicOf).filter((info):info is NonNullable<typeof info>=>{if(!info||seenHomeTopicIds.has(info.topic.id))return false;seenHomeTopicIds.add(info.topic.id);return true})
  const planSessionCard=(session:Session)=>{
    const info=session.topicId?topicIdMap.get(session.topicId):session.topicCode?topicMap.get(session.topicCode):undefined
    const checks=info?state.subs[info.topic.code]||[]:[]
    const currentStatus=statusOf(session)
    const completed=currentStatus==='completed'
    // FX-006: a completed session is already done — it is not remaining
    // workload, so its own minutes are not re-added to the day-load check.
    // Overlap detection still uses its real time window.
    const conflicts=sessionConflicts(session.date,session.startTime||'09:00',session.minutes,session.id,!completed)
    // Same arrangement as the Home session card: completion control on the left,
    // topic name in the center, estimated duration and actions on the right.
    // Duration appears only on this parent row (never on subtopic rows).
    return <article className={`plan-session ${completed?'completed':''} ${currentStatus==='rescheduled'?'rescheduled':''}`} key={session.id}>
      <div className="plan-session-head">
        <button type="button" className={`plan-done ${completed?'done':''}`} aria-pressed={completed} aria-label={`${completed?'Reopen':'Complete'} ${session.title}`} onClick={()=>toggleSession(session)}>{completed?<Check size={15}/>:<span/>}</button>
        <div className="plan-session-copy"><h3>{info?<button type="button" className="topic-title-link" onClick={()=>openTopicHub(info.topic.id,'plan')}>{info.topic.title}</button>:session.title}</h3></div>
        <div className="plan-session-actions">
          <span className="plan-duration">{fmtDuration(session.minutes)}</span>
          <DropdownMenu><DropdownMenuTrigger aria-label={`Actions for ${session.title}`} className="mini-menu-trigger"><MoreHorizontal size={16}/></DropdownMenuTrigger><DropdownMenuContent align="end" className="mini-menu">{currentStatus!=='completed'&&<DropdownMenuItem onSelect={()=>markInProgress(session)}><Clock3 size={14}/>Mark in progress</DropdownMenuItem>}<DropdownMenuItem onSelect={()=>toggleSession(session)}>{currentStatus==='completed'?<ArrowUpRight size={14}/>:<Check size={14}/>} {currentStatus==='completed'?'Reopen session':'Mark completed'}</DropdownMenuItem>{currentStatus!=='completed'&&<><DropdownMenuSeparator/><DropdownMenuItem onSelect={()=>prepareReschedule(session,'tomorrow')}><CalendarDays size={14}/>Move to tomorrow…</DropdownMenuItem><DropdownMenuItem onSelect={()=>prepareReschedule(session,'next')}><ArrowRight size={14}/>Move to next available day…</DropdownMenuItem><DropdownMenuItem onSelect={()=>prepareReschedule(session,'custom')}><CalendarDays size={14}/>Choose custom date…</DropdownMenuItem></>}<DropdownMenuSeparator/><DropdownMenuItem onSelect={()=>removeSession(session.id)}><Trash2 size={14}/>Remove</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
        </div>
      </div>
      {(conflicts.overlaps.length>0||conflicts.loadExceeded)&&<div className="session-conflict" role="status">{conflicts.overlaps.length>0?'Time overlaps another session. ':''}{conflicts.loadExceeded?`Daily load ${fmtDuration(conflicts.totalMinutes)} exceeds your ${fmtDuration(state.profile.dailyMinutes)} availability.`:''}</div>}
      {info&&<details className="plan-subtopics" open={currentStatus==='inProgress'?true:undefined}><summary><span className="subtopics-label">SUBTOPICS</span><small>{checks.slice(0,info.topic.subtopics.length).filter(Boolean).length}/{info.topic.subtopics.length} complete</small><ChevronDown size={14}/></summary><div className="plan-subtopic-list">{info.topic.subtopics.map((sub,index)=><label key={`${info.topic.id}:subtopic:${index+1}`} data-subtopic-id={`${info.topic.id}:subtopic:${index+1}`} className={checks[index]?'checked':''}><Checkbox checked={Boolean(checks[index])} aria-label={`${checks[index]?'Mark incomplete':'Complete'} ${sub}`} onCheckedChange={e=>saveSub(info.topic.code,index,e===true)}/><span>{sub}</span></label>)}</div></details>}
      {session.rescheduledFrom&&session.rescheduledFrom!==session.date&&<div className="plan-session-meta"><span className="plan-moved"><CalendarDays size={12}/>Moved from {fmt(session.rescheduledFrom,{month:'short',day:'numeric'})}</span></div>}
    </article>
  }
  const selectedHubRow=allTopics.find(x=>x.topic.id===hubTopicId)
  const selectedHub=selectedHubRow?{...selectedHubRow,trackName:trackName(selectedHubRow.trackId)}:undefined
  const openTopicHub=(id:string,from=route)=>{const row=allTopics.find(x=>x.topic.id===id);if(!row)return;setHubTopicId(id);setReturnRoute(from==='topic'?returnRoute:from);setRoute('topic');update(s=>({...s,lastViewedTopicId:id}))}
  const openSettings=()=>{setSettingsReturn(prev=>route==='settings'?prev:(route==='topic'?returnRoute:route));setRoute('settings')}
  const leaveTo=(target:string)=>{if(window.history.state?.prev===target)window.history.back();else setRoute(target)}
  const closeSettings=()=>leaveTo(settingsReturn==='settings'?'dashboard':settingsReturn)
  const reviewQueue=useMemo(()=>{
    const items:{key:string;kind:'topic'|'subtopic';title:string;meta:string;open:()=>void}[]=[]
    for(const x of overviewTopics){
      if(state.reviewNeeded[x.topic.code])items.push({key:x.topic.code,kind:'topic',title:x.topic.title,meta:`${x.topic.code} · ${x.module.name}`,open:()=>openTopicHub(x.topic.id,'progress')})
      x.topic.subtopics.forEach((name,index)=>{
        const id=x.topic.subtopicIds?.[index]||`${x.topic.id}:subtopic:${index+1}`
        if(state.reviewNeeded[id])items.push({key:id,kind:'subtopic',title:name,meta:`${x.topic.code} · ${x.topic.title}`,open:()=>{openTopicHub(x.topic.id,'progress');update(s=>({...s,lastViewedSubtopicId:id}))}})
      })
    }
    return items
  },[overviewTopics,state.reviewNeeded])
  const closeTopicHub=()=>leaveTo(returnRoute==='topic'?'curriculum':returnRoute)
  const saveHubNote=useCallback((note:HubNote)=>setState(s=>{const old=s.notes.find(n=>n.id===note.id);const saved:Note={...old,...note,topicCode:allTopics.find(x=>x.topic.id===note.topicId)?.topic.code};return {...s,notes:old?s.notes.map(n=>n.id===note.id?saved:n):[saved,...s.notes]}}),[])
  const addResource=useCallback((resource:LearningResource)=>setState(s=>({...s,resources:[resource,...s.resources]})),[])
  const deleteResource=useCallback((resource:LearningResource)=>setState(s=>({...s,resources:s.resources.filter(r=>r.id!==resource.id)})),[])
  const continueTopic=visibleCurriculum.find(x=>topicStatus(x.topic.code)==='doing')||visibleCurriculum.find(x=>x.topic.id===state.lastViewedTopicId)||visibleCurriculum.find(x=>topicStatus(x.topic.code)!=='done')
  const markTopicViewed=(topicId:string)=>update(s=>({...s,lastViewedTopicId:topicId}))
  const toggleReview=(code:string)=>update(s=>({...s,reviewNeeded:{...s.reviewNeeded,[code]:!s.reviewNeeded[code]}}))
  const setConfidence=(topicId:string,value:'understood'|'needs-review'|null)=>update(s=>{
    const confidence={...s.confidence}
    const prior=s.confidence[topicId]
    if(value===null)delete confidence[topicId];else confidence[topicId]=value
    let reviewNeeded=s.reviewNeeded
    const row=allTopics.find(x=>x.topic.id===topicId)
    if(row){
      if(value==='needs-review')reviewNeeded={...reviewNeeded,[row.topic.code]:true}
      else if(prior==='needs-review')reviewNeeded={...reviewNeeded,[row.topic.code]:false}
    }
    return {...s,confidence,reviewNeeded}
  })
  const continueCurriculum=()=>{if(!continueTopic){toast.info('All active-track topics are complete. Resume a paused track or include the optional extension to continue.');return}openTopicHub(continueTopic.topic.id,'curriculum')}
  const sessionConflicts=(date:string,time:string,minutes:number,excludeId='',countOwnMinutes=true)=>{
    // One day-load rule everywhere: every non-completed session (including
    // missed ones still awaiting recovery) occupies the day until moved.
    // countOwnMinutes=false is used by completed-session cards — their own
    // duration is not remaining workload (FX-006).
    const existing=state.sessions.filter(s=>s.id!==excludeId&&s.date===date&&statusOf(s)!=='completed')
    const start=timeToMinutes(time),end=start+minutes
    const overlaps=existing.filter(s=>start<timeToMinutes(s.startTime)+s.minutes&&timeToMinutes(s.startTime)<end)
    const load=existing.reduce((sum,s)=>sum+s.minutes,0)+(countOwnMinutes?minutes:0)
    return {overlaps,loadExceeded:load>state.profile.dailyMinutes,totalMinutes:load}
  }
  const taskConflicts=sessionConflicts(taskDate,taskTime,Number(taskMinutes))
  const activeDaySessions=state.sessions.filter(s=>s.date===activePlanDay)
  const activeDayOpen=activeDaySessions.filter(s=>statusOf(s)!=='completed')
  const activeDayMinutes=activeDayOpen.reduce((sum,s)=>sum+s.minutes,0)
  const activeDayOverloaded=activeDayMinutes>state.profile.dailyMinutes
  const activeDayOverlaps=(()=>{const rows=[...activeDayOpen].sort((a,b)=>timeToMinutes(a.startTime)-timeToMinutes(b.startTime));let pairs=0;for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){if(timeToMinutes(rows[j].startTime)<timeToMinutes(rows[i].startTime)+rows[i].minutes)pairs++}return pairs})()
  const planDaySessions=state.sessions.filter(s=>s.date===activePlanDay).sort((a,b)=>timeToMinutes(a.startTime)-timeToMinutes(b.startTime))
  const planMainSessions=planDaySessions.filter(s=>sessionTrackOf(s)==='fullstack')
  // Plan lists every scheduled side-track session regardless of the Home
  // visibility preference; only tracks with sessions today get a group.
  const planSideTrackGroups=sideTracks.map(track=>({track,sessions:planDaySessions.filter(s=>sessionTrackOf(s)===track.id)})).filter(g=>g.sessions.length>0)
  const searchLayers=useMemo(()=>[
    {value:'topics',label:'Topics',icon:<BookOpen size={17}/>,items:allTopics.filter(x=>state.profile.includeExt||!x.phase.extension).map(x=>({value:x.topic.code,label:`${x.topic.code} · ${x.topic.title}`,description:`${x.module.name} · ${x.phase.name}`,keywords:[x.module.name,x.phase.name]}))},
    {value:'sessions',label:'Plan',icon:<CalendarDays size={17}/>,items:state.sessions.map(s=>({value:s.id,label:s.title,description:`${fmt(s.date,{month:'short',day:'numeric',year:'numeric'})} · ${fmtDuration(s.minutes)}`,keywords:[s.date]}))},
    {value:'notes',label:'Notes',icon:<FolderOpen size={17}/>,items:state.notes.map(n=>({value:n.id,label:n.title,description:n.body.slice(0,70)}))},
  ],[state.sessions,state.notes,state.profile.includeExt])
  const searchAction=(item:{value:string},layer:{value:string})=>{
    if(layer.value==='topics'){const row=topicMap.get(item.value);if(row)openTopicHub(row.topic.id,route)}
    // F11: a palette result must land on its exact record, not just its screen.
    // Sessions carry their id in item.value; apply the same Plan day/week/month
    // targeting jumpToMissed uses, so the selected session's day is the active
    // day in whichever Plan view is showing.
    if(layer.value==='sessions'){
      const s=state.sessions.find(x=>x.id===item.value)
      if(s){const date=s.date;const monday=(value:string)=>{const d=asDate(value);d.setDate(d.getDate()-((d.getDay()+6)%7));return d};const weekDelta=Math.round((monday(date).getTime()-monday(todayISO()).getTime())/(7*86400000));setPlanOffset(weekDelta);setPlanMonthOffset(monthOffsetFor(date));setSelectedPlanDay(date)}
      setRoute('plan')
    }
    // Notes: leaving Notes view/filter/query state untouched can hide the
    // selected card entirely; reset to the unfiltered list, as the Notes
    // screen's own Clear filters does, then navigate.
    if(layer.value==='notes'){setNotesView('all');clearNoteFilters();setQuery('');setRoute('notes')}
  }
  // F01: persist the Hub's intended three-state status exactly. The previous
  // boolean adapter collapsed 'doing' to 'todo', so Continue and Reopen were lost.
  const setTopicStatus=(code:string,status:'todo'|'doing'|'done')=>{
    const prev=topicStatus(code)
    update(s=>({...s,topics:{...s.topics,[code]:status}}))
    if(status==='done')toast.success('Topic marked complete',{description:'Topic progress is independent of scheduled-session completion.'})
    else if(status==='doing')toast.success(prev==='done'?'Topic reopened':'Topic started',{description:'Topic progress is independent of scheduled-session completion.'})
    else toast.success('Topic paused',{description:'Topic progress is independent of scheduled-session completion.'})
  }
  // F09: an explicitly completed Topic stays 'done' across Subtopic edits —
  // only the explicit Reopen action (setTopicStatus) may demote it. Topics
  // that are not currently 'done' keep the established derived transitions
  // (all checked -> done, any checked -> doing, none -> todo), computed from
  // the latest state inside the updater.
  const saveSub=useCallback((code:string,index:number,value:boolean)=>setState(s=>{const next=[...(s.subs[code]||[])];next[index]=value;const row=allTopics.find(x=>x.topic.code===code);const complete=Boolean(row&&row.topic.subtopics.length&&row.topic.subtopics.every((_,i)=>i===index?value:Boolean(next[i])));const any=next.some(Boolean);const id=row?.topic.subtopicIds?.[index]||(row?`${row.topic.id}:subtopic:${index+1}`:undefined);const prevChecks=s.subs[code]||[];const prevStatus=s.topics[code]||(row&&row.topic.subtopics.length&&row.topic.subtopics.every((_,i)=>Boolean(prevChecks[i]))?'done':prevChecks.some(Boolean)?'doing':'todo');return {...s,subs:{...s.subs,[code]:next},subtopicProgress:id?{...s.subtopicProgress,[id]:value}:s.subtopicProgress,topics:{...s.topics,[code]:prevStatus==='done'?'done':complete?'done':any?'doing':'todo'}}}),[])
  const createTask=()=>{
    if(!taskTitle.trim()){setTaskAttempted(true);toast.error('Add a session title before saving');return}
    update(s=>({...s,sessions:[...s.sessions,{id:uid(),title:taskTitle.trim(),date:taskDate,startTime:taskTime,minutes:Math.max(5,Number(taskMinutes)||45),topicCode:taskTopic||undefined,topicId:topicMap.get(taskTopic)?.topic.id,trackId:topicMap.get(taskTopic)?.trackId||'fullstack',protected:true,custom:true,done:false,status:'upcoming',createdAt:Date.now()}]}))
    setTaskTitle('');setTaskTopic('');setTaskMinutes(45);setTaskTime('09:00');setTaskAttempted(false);setTaskConflictOverride(false);setTaskOpen(false);toast.success('Study session added',{description:`Scheduled for ${fmt(taskDate,{month:'short',day:'numeric'})}.`})
  }
  const toggleSession=(session:Session)=>{
    const nextDone=statusOf(session)!=='completed'
    update(s=>({...s,sessions:s.sessions.map(x=>x.id===session.id?{...x,done:nextDone,status:nextDone?'completed':'upcoming',updatedAt:Date.now()}:x)}))
    toast.success(nextDone?'Session completed':'Session reopened')
  }
  const markInProgress=(session:Session)=>update(s=>({...s,sessions:s.sessions.map(x=>x.id===session.id?{...x,status:'inProgress',done:false,updatedAt:Date.now()}:x)}))
  // UI-05: the undo banner below is the single deletion notification — no duplicate toast.
  const removeSession=(id:string)=>{const removed=state.sessions.find(x=>x.id===id);if(!removed)return;setUndoInfo({message:'Session removed',restoreSession:removed});update(s=>({...s,sessions:s.sessions.filter(x=>x.id!==id)}))}
  const removeNote=(id:string)=>{const removed=state.notes.find(n=>n.id===id);if(!removed)return;setUndoInfo({message:'Note deleted',removedNote:removed});update(s=>({...s,notes:s.notes.filter(n=>n.id!==id)}))}
  const undoLastAction=()=>{
    if(!undoInfo)return
    setState(s=>{
      let sessions=s.sessions
      if(undoInfo.restoreSession){const restore=undoInfo.restoreSession;sessions=sessions.some(x=>x.id===restore.id)?sessions.map(x=>x.id===restore.id?restore:x):[...sessions,restore]}
      if(undoInfo.restoreSessions){const restore=undoInfo.restoreSessions;sessions=sessions.map(x=>restore.find(r=>r.id===x.id)||x)}
      const notes=undoInfo.removedNote?(s.notes.some(n=>n.id===undoInfo.removedNote!.id)?s.notes:[undoInfo.removedNote!,...s.notes]):s.notes
      return {...s,sessions,notes}
    })
    setUndoInfo(null);toast.success(`${undoInfo.message} undone`)
  }
  // F06: never persist an empty/invalid date — guard the actual update path.
  // confirmReschedule also rejects before calling this so the dialog stays open
  // with inline validation instead of silently returning here.
  // UI-05: the undo banner is the single post-move notification (no duplicate toast).
  const moveSession=(id:string,date:string)=>{const old=state.sessions.find(s=>s.id===id);if(!old||!validISODate(date))return;setUndoInfo({message:`Session rescheduled to ${fmt(date,{weekday:'short',month:'short',day:'numeric'})}`,restoreSession:old});update(s=>({...s,sessions:s.sessions.map(x=>x.id===id?{...x,date,rescheduledFrom:x.rescheduledFrom||x.date,status:'rescheduled',done:false,updatedAt:Date.now()}:x)}));setRescheduleOpen(false)}
  const findNextAvailable=(from:string)=>{
    // Never resolve to a date in the past: start from the later of
    // (session date + 1) and today, then scan forward for an available day.
    const fromNext=(()=>{const d=asDate(from);d.setDate(d.getDate()+1);return isoDate(d)})()
    const start=fromNext<todayISO()?todayISO():fromNext
    const d=asDate(start)
    for(let i=0;i<28;i++){if(state.profile.availableDays.includes(d.getDay()))return isoDate(d);d.setDate(d.getDate()+1)}
    return todayISO()
  }
  const prepareReschedule=(session:Session,mode:'tomorrow'|'next'|'custom')=>{const d=asDate(todayISO());d.setDate(d.getDate()+1);let date=isoDate(d);if(mode==='next')date=findNextAvailable(session.date);setRescheduleId(session.id);setRescheduleDate(date);setRescheduleOverride(false);setRescheduleAttempted(false);setRescheduleOpen(true)}
  const confirmReschedule=()=>{setRescheduleAttempted(true);if(!validISODate(rescheduleDate))return;const target=state.sessions.find(x=>x.id===rescheduleId);if(!target)return;const conflict=sessionConflicts(rescheduleDate,target.startTime||'09:00',target.minutes,target.id);if((conflict.overlaps.length||conflict.loadExceeded)&&!rescheduleOverride)return;moveSession(target.id,rescheduleDate);setRescheduleOverride(false)}
  const buildRebalanceMoves=(day:string)=>{
    const open=state.sessions.filter(s=>s.date===day&&statusOf(s)!=='completed').sort((a,b)=>timeToMinutes(a.startTime)-timeToMinutes(b.startTime))
    let used=0;const overflow:Session[]=[]
    for(const s of open){if(used+s.minutes<=state.profile.dailyMinutes)used+=s.minutes;else overflow.push(s)}
    const overflowIds=new Set(overflow.map(s=>s.id))
    let latestEnd=-1
    for(const s of open){
      const start=timeToMinutes(s.startTime)
      if(start<latestEnd&&!overflowIds.has(s.id)){overflow.push(s);overflowIds.add(s.id)}
      latestEnd=Math.max(latestEnd,start+s.minutes)
    }
    if(!overflow.length)return []
    const occupancy=new Map<string,{used:number;intervals:[number,number][]}>()
    for(const s of state.sessions){
      if(overflowIds.has(s.id)||statusOf(s)==='completed'||statusOf(s)==='missed')continue
      const rec=occupancy.get(s.date)||{used:0,intervals:[]}
      rec.used+=s.minutes
      const start=timeToMinutes(s.startTime)
      rec.intervals.push([start,start+s.minutes])
      occupancy.set(s.date,rec)
    }
    const moves:{id:string;title:string;from:string;to:string;startTime:string}[]=[]
    const base=day<todayISO()?todayISO():day
    const firstOffset=base===day?1:0
    for(const s of overflow){
      for(let i=firstOffset;i<=60;i++){
        const d=asDate(base);d.setDate(d.getDate()+i);const date=isoDate(d)
        if(!state.profile.availableDays.includes(d.getDay()))continue
        const rec=occupancy.get(date)||{used:0,intervals:[]}
        if(rec.used+s.minutes>state.profile.dailyMinutes)continue
        const sorted=[...rec.intervals].sort((a,b)=>a[0]-b[0])
        let start=9*60
        for(const [a,b] of sorted){if(start+s.minutes<=a)break;start=Math.max(start,b+15)}
        if(start+s.minutes>23*60+45)continue
        if(rec.intervals.some(([a,b])=>start<b&&a<start+s.minutes))continue
        rec.used+=s.minutes;rec.intervals.push([start,start+s.minutes]);occupancy.set(date,rec)
        moves.push({id:s.id,title:s.title,from:day,to:date,startTime:minutesToTime(start)})
        break
      }
    }
    return moves
  }
  const openRebalance=()=>{setRebalanceMoves(buildRebalanceMoves(activePlanDay));setRebalanceOpen(true)}
  const confirmRebalance=()=>{
    if(!rebalanceMoves.length)return
    const ids=new Set(rebalanceMoves.map(m=>m.id))
    const originals=state.sessions.filter(s=>ids.has(s.id))
    // UI-05 follow-up: keep the moved-session count in the single banner
    // notification (count from the actual moves, as the old toast showed).
    setUndoInfo({message:`Day rebalanced · ${rebalanceMoves.length} session${rebalanceMoves.length===1?'':'s'} moved`,restoreSessions:originals})
    update(s=>({...s,sessions:s.sessions.map(x=>{const move=rebalanceMoves.find(m=>m.id===x.id);return move?{...x,date:move.to,startTime:move.startTime,rescheduledFrom:x.rescheduledFrom||x.date,status:'rescheduled',done:false,updatedAt:Date.now()}:x})}))
    setRebalanceOpen(false);setRebalanceMoves([])
  }
  const jumpToMissed=()=>{if(!missedSessions.length)return;const date=missedSessions[0].date;const monday=(value:string)=>{const d=asDate(value);d.setDate(d.getDate()-((d.getDay()+6)%7));return d};const weekDelta=Math.round((monday(date).getTime()-monday(todayISO()).getTime())/(7*86400000));setPlanOffset(weekDelta);setPlanMonthOffset(monthOffsetFor(date));setSelectedPlanDay(date);setRoute('plan')}
  const confirmOnboarding=(plan:FirstLaunchPlan,firstWeek:Session[]):true|string=>{try{const target=plan.targetDate||addMonths(plan.startDate,plan.includeExt?12:9);const next:AppState={...blankState(),theme:state.theme,onboardingComplete:true,profile:{name:plan.name,startDate:plan.startDate,targetDate:target,targetOptional:plan.targetOptional,dailyMinutes:plan.dailyMinutes,availableDays:plan.availableDays,restDays:plan.restDays,includeExt:plan.includeExt,activeTracks:plan.activeTracks,pausedTracks:trackCatalog.filter(t=>t.type==='Side Track'&&!plan.activeTracks.includes(t.id)).map(t=>t.id),trackAllocation:plan.trackAllocation||blankState().profile.trackAllocation,entryMethod:plan.entryMethod,photo:plan.photo},sessions:firstWeek.map(x=>({...x,id:uid(),createdAt:Date.now(),status:'upcoming'}))};
  // Persist before advancing: setup is marked complete only after the write
  // succeeds, and the learner then lands on the separate Ready screen (never
  // straight into the app). If storage fails they stay on Profile & Study Setup
  // with an honest error and a retry, never a false success.
  // F03: route through persistState — the same guard that blocks writes when
  // saved data was unreadable and could not be backed up — so onboarding can
  // never overwrite the protected stored value. In that blocked state nothing
  // is written and the learner stays on setup (draft preserved) with an honest
  // error; the in-flow storage warning explains why.
  if(!persistState(next))return storeReadProblem==='blocked'?"Your saved data couldn't be read, so your plan can't be saved without risking that data. Nothing was changed — reload once browser storage is available, then try again.":"Couldn't save your plan to this browser's storage. Free some space, then try again.";
  setState(next);setSetupSaved(true);return true}catch{return "Couldn't save your plan to this browser's storage. Free some space, then try again."}}
  const saveNote=()=>{
    if(!noteTitle.trim()||!noteBody.trim()){toast.error('Add a title and note before saving');return}
    const now=Date.now();const row=topicMap.get(noteTopic);
    // F05: validate the Topic/Subtopic pair at the persistence boundary. A
    // subtopic that does not belong to the selected topic must never be saved
    // as a newly selected combination. Legacy protection: an existing note
    // whose topic+subtopic are both untouched since load keeps its stored
    // association exactly, even if that pair predates this invariant.
    const original=editingNoteId?state.notes.find(n=>n.id===editingNoteId):undefined
    const validSubtopicIds=row?row.topic.subtopics.map((_,i)=>row.topic.subtopicIds?.[i]||`${row.topic.id}:subtopic:${i+1}`):[]
    const untouchedLegacy=!!original&&noteTopic===(original.topicCode||topicIdMap.get(original.topicId||'')?.topic.code||'')&&noteSubtopic===(original.subtopicId||'')
    if(noteSubtopic&&!validSubtopicIds.includes(noteSubtopic)&&!untouchedLegacy){setNoteAttempted(true);toast.error('Choose a subtopic that belongs to the selected topic, or select Whole topic.');return}
    const saved:Note={id:editingNoteId||uid(),title:noteTitle.trim(),body:noteBody.trim(),topicId:row?.topic.id,topicCode:noteTopic||undefined,subtopicId:noteSubtopic||undefined,createdAt:editingNoteId?state.notes.find(n=>n.id===editingNoteId)?.createdAt||now:now,updatedAt:now};update(s=>({...s,notes:editingNoteId?s.notes.map(n=>n.id===editingNoteId?saved:n):[saved,...s.notes]}))
    setNoteTitle('');setNoteBody('');setNoteTopic('');setNoteSubtopic('');setEditingNoteId('');setNoteAttempted(false);setNoteOpen(false);toast.success(editingNoteId?'Note updated':'Note saved')
  }
  const autoPlanWeek=()=>{
    const existing=state.sessions.filter(x=>weekDays.includes(x.date)&&statusOf(x)!=='completed');
    // A topic stays plannable until it is done: schedule the minutes its sessions
    // do not cover yet, in sessions of at most 90 minutes.
    const topicIdOf=(x:Session)=>x.topicId||topicMap.get(x.topicCode||'')?.topic.id
    const booked=new Map<string,number>(),open=new Set<string>(),onDay=new Set<string>()
    for(const x of state.sessions){const id=topicIdOf(x);if(!id)continue;booked.set(id,(booked.get(id)||0)+x.minutes);onDay.add(`${x.date}|${id}`);if(statusOf(x)!=='completed')open.add(id)}
    const need=new Map<string,number>()
    for(const x of allTopics){const rest=Math.round(x.topic.hours*60)-(booked.get(x.topic.id)||0);need.set(x.topic.id,open.has(x.topic.id)?Math.max(0,rest):Math.max(30,rest))}
    const trackOrder:TrackId[]=['fullstack','dsa','generative-ai','system-design','career'];
    const queues=new Map<TrackId,typeof allTopics>();
    for(const id of trackOrder)queues.set(id,allTopics.filter(x=>x.trackId===id&&(state.profile.includeExt||!x.phase.extension)&&state.profile.activeTracks.includes(id)&&topicStatus(x.topic.code)!=='done'&&need.get(x.topic.id)!>0));
    const nextFor=(id:TrackId,day:string)=>(queues.get(id)||[]).find(x=>need.get(x.topic.id)!>0&&!onDay.has(`${day}|${x.topic.id}`))
    const activeOrder=trackOrder.filter(id=>state.profile.activeTracks.includes(id)).sort((a,b)=>(state.profile.trackAllocation[b]||0)-(state.profile.trackAllocation[a]||0)||trackOrder.indexOf(a)-trackOrder.indexOf(b));
    const additions:Session[]=[];
    for(const day of weekDays){
      if(day<todayISO()||state.profile.restDays.includes(asDate(day).getDay()))continue;
      let remaining=Math.max(0,state.profile.dailyMinutes-existing.filter(x=>x.date===day).reduce((sum,x)=>sum+x.minutes,0));
      const available=activeOrder.filter(id=>nextFor(id,day));
      const weightSum=available.reduce((sum,id)=>sum+Math.max(1,state.profile.trackAllocation[id]||0),0)||available.length||1;
      const quotas=new Map<TrackId,number>(available.map(id=>[id,Math.max(30,Math.round(state.profile.dailyMinutes*Math.max(1,state.profile.trackAllocation[id]||0)/weightSum))]));
      const plannedToday:Session[]=[];
      // F07: use the raw (unwrapped) start minute and stop for this day if the
      // proposal would cross midnight. minutesToTime wraps modulo 24, which
      // previously misdated post-midnight proposals to 00:xx on the same date.
      // The outer week loop carries remaining need to the next eligible day;
      // work that fits nowhere stays unplanned instead of being falsely scheduled.
      const addFrom=(id:TrackId,budget:number)=>{let left=Math.min(remaining,budget);let x=nextFor(id,day);while(left>=30&&x){const mins=Math.min(90,left,Math.max(30,need.get(x.topic.id)!));const dayScheduled=[...existing.filter(e=>e.date===day),...plannedToday];const start=Math.max(9*60,...dayScheduled.map(e=>timeToMinutes(e.startTime)+e.minutes+15));if(start+mins>24*60)break;const startTime=minutesToTime(start);plannedToday.push({id:uid(),title:`Study · ${x.topic.title}`,date:day,startTime,minutes:mins,topicCode:x.topic.code,topicId:x.topic.id,trackId:x.trackId,custom:false,done:false,status:'upcoming',createdAt:Date.now()});need.set(x.topic.id,need.get(x.topic.id)!-mins);onDay.add(`${day}|${x.topic.id}`);remaining-=mins;left-=mins;x=nextFor(id,day)}};
      for(const id of available){if(remaining<30)break;addFrom(id,quotas.get(id)||30)}
      for(const id of activeOrder){if(remaining<30)break;if(nextFor(id,day))addFrom(id,remaining)}
      additions.push(...plannedToday);
    }
    if(!additions.length){const remainingTopics=Array.from(queues.values()).some(q=>q.length);toast.info(remainingTopics?'No study days left this week, or your days are already full.':'Your upcoming active-track topics are already planned.');return}
    setPendingAutoPlan(additions);setAutoPlanOpen(true)
  }
  const confirmAutoPlan=()=>{
    // Drop anything the plan already covers since the preview was built.
    const keyOf=(x:Session)=>`${x.date}|${x.topicId||topicMap.get(x.topicCode||'')?.topic.id}`
    const taken=new Set(state.sessions.map(keyOf))
    const additions=pendingAutoPlan.filter(x=>state.profile.activeTracks.includes(x.trackId||'fullstack')&&!taken.has(keyOf(x))&&topicStatus(x.topicCode||'')!=='done')
    setAutoPlanOpen(false)
    if(!additions.length){setPendingAutoPlan([]);toast.info('The preview is already covered by your latest plan. No sessions were added.');return}
    update(s=>{const current=new Set(s.sessions.map(keyOf));return {...s,sessions:[...s.sessions,...additions.filter(x=>!current.has(keyOf(x)))]}})
    toast.success('Plan preview confirmed',{description:`Added ${additions.length} session${additions.length===1?'':'s'}. Existing and completed sessions were kept.`})
  }
  const changeTheme=(theme:'dark'|'light')=>update(s=>({...s,theme}))
  const exportData=()=>{const blob=new Blob([JSON.stringify({...state,appVersion:6},null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`zero-job-ready-${todayISO()}.json`;a.click();URL.revokeObjectURL(a.href);toast.success('Backup downloaded')}
  const importData=(file?:File)=>{if(!file)return;const r=new FileReader();r.onload=()=>{try{const x=JSON.parse(String(r.result));if(!x.profile||!Array.isArray(x.sessions)||!Array.isArray(x.notes))throw new Error('Invalid backup');setImportPending(normalizeState(x))}catch{toast.error('Could not read that backup file')}};r.readAsText(file)}
  const confirmImport=()=>{if(!importPending)return;resetTimer();setUndoInfo(null);setState(importPending);setImportPending(null);toast.success('Backup restored')}
  const pickProfilePhoto=async(file?:File)=>{setPhotoError('');if(!file)return;const result=await processPhoto(file);if(!result.ok){setPhotoError(photoErrorText(result.error));return}update(s=>({...s,profile:{...s.profile,photo:result.data}}))}
  const removeProfilePhoto=()=>update(s=>{const profile={...s.profile};delete profile.photo;return {...s,profile}})
  const screenTitle=({dashboard:'Home',plan:'Plan',curriculum:'Syllabus',notes:'Notes',progress:'Progress',settings:'Settings',topic:'Topic Hub'} as Record<string,string>)[route]||'Home'
  const filteredNotes=state.notes.filter(n=>`${n.title} ${n.body}`.toLowerCase().includes(query.toLowerCase())).filter(n=>noteTrackFilter==='all'||(n.topicId?topicIdMap.get(n.topicId)?.trackId:'personal')===noteTrackFilter).filter(n=>noteTopicFilter==='all'||(noteTopicFilter==='personal'?!n.topicId:n.topicId===noteTopicFilter)).filter(n=>noteTypeFilter==='all'||(noteTypeFilter==='topic'?Boolean(n.topicId):!n.topicId)).filter(n=>{const age=Date.now()-n.createdAt;return noteDateFilter==='all'||age<=(noteDateFilter==='week'?7:30)*86400000}).sort((a,b)=>noteSort==='updated'?b.updatedAt-a.updatedAt:b.createdAt-a.createdAt)
  const noteFilterChips=[
    noteTrackFilter!=='all'?{key:'track',label:`Track: ${noteTrackFilter==='personal'?'Personal only':trackName(noteTrackFilter as TrackId)}`}:null,
    noteTopicFilter!=='all'?{key:'topic',label:`Topic: ${noteTopicFilter==='personal'?'Personal notes':topicIdMap.get(noteTopicFilter)?.topic.title||'Selected topic'}`}:null,
    noteDateFilter!=='all'?{key:'date',label:`Date: ${noteDateFilter==='week'?'Last 7 days':'Last 30 days'}`}:null,
    noteTypeFilter!=='all'?{key:'type',label:`Type: ${noteTypeFilter==='topic'?'Topic-linked':'Personal'}`}:null,
    noteSort!=='updated'?{key:'sort',label:'Sort: Recently created'}:null,
  ].filter(Boolean) as {key:string;label:string}[]
  const noteFilterCount=noteFilterChips.length
  const clearNoteFilter=(key:string)=>{if(key==='track')setNoteTrackFilter('all');if(key==='topic')setNoteTopicFilter('all');if(key==='date')setNoteDateFilter('all');if(key==='type')setNoteTypeFilter('all');if(key==='sort')setNoteSort('updated')}
  const clearNoteFilters=()=>{setNoteTrackFilter('all');setNoteTopicFilter('all');setNoteDateFilter('all');setNoteTypeFilter('all');setNoteSort('updated')}
  const openNewNote=()=>{setEditingNoteId('');setNoteTitle('');setNoteBody('');setNoteTopic('');setNoteSubtopic('');setNoteAttempted(false);setNoteOpen(true)}
  const noteBrowseGroups=trackCatalog.map(track=>({track,modules:phases.filter(phase=>trackForPhase(phase)===track.id).flatMap(phase=>phase.modules.map(module=>({phase,module,topics:module.topics.map(topic=>({topic,notes:state.notes.filter(n=>n.topicId===topic.id)})).filter(item=>item.notes.length>0)})).filter(group=>group.topics.length))})).filter(group=>group.modules.length)
  const notificationCount=(dueSessions>0?1:0)+upcoming.length
  const dayStatusFor=(day:string)=>{
    const today=day===todayISO()
    const daySessions=state.sessions.filter(s=>s.date===day)
    const overdue=daySessions.some(s=>statusOf(s)==='missed')
    // UI-07: distinct marker for days with applicable scheduled sessions
    // (upcoming/inProgress/rescheduled). Today keeps its existing no-dot
    // highlighted convention; completed/missed sessions never count.
    const scheduled=!today&&daySessions.some(s=>{const st=statusOf(s);return st==='upcoming'||st==='inProgress'||st==='rescheduled'})
    const dot=overdue?'overdue':''
    const label=[fmt(day,{weekday:'long',month:'short',day:'numeric'})]
    if(today)label.push('today')
    if(overdue){label.push('overdue unfinished sessions');if(scheduled)label.push('sessions scheduled')}
    else if(daySessions.length&&daySessions.every(s=>statusOf(s)==='completed'))label.push('all sessions completed')
    else if(daySessions.length&&day>todayISO())label.push(`${daySessions.length} session${daySessions.length===1?'':'s'} scheduled`)
    else if(scheduled)label.push('sessions scheduled')
    return {dot,scheduled,today,overdue,ariaLabel:label.join(', ')}
  }
  const rescheduleTarget=state.sessions.find(s=>s.id===rescheduleId)
  const rescheduleConflicts=rescheduleTarget?sessionConflicts(rescheduleDate,rescheduleTarget.startTime||'09:00',rescheduleTarget.minutes,rescheduleTarget.id):{overlaps:[],loadExceeded:false,totalMinutes:0}

  // UI-24: persistent unreadable-data warning, rendered in-flow (top of the
  // onboarding panel / top of the main column) rather than as a bottom toast,
  // so it stays visible while the problem is unresolved without ever
  // covering the Welcome screen's Get Started action. Not dismissible.
  const storageWarning=storeReadProblem?<div className="storage-warning" role="alert"><Info size={18} aria-hidden="true"/><p><strong>Your saved data couldn't be read.</strong> {storeReadProblem==='backed-up'?`A copy of your previous saved data was kept in this browser. You're ${(!state.onboardingComplete||setupSaved)?'setting up':'using'} a new workspace.`:'Nothing will be saved this session, so the stored data stays untouched.'}</p></div>:null

  if(!state.onboardingComplete||setupSaved)return <><FirstLaunch storageWarning={storageWarning} onConfirm={confirmOnboarding} onEnter={()=>{setSetupSaved(false);setRoute('dashboard')}}/><Toaster position="bottom-right" theme={state.theme} offset={24} mobileOffset={{bottom:20,left:14,right:14}} duration={2400} toastOptions={{style:{fontFamily:'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'}}}/></>

  return <div className="demo-stage"><div className="phone-shell"><div className="phone-screen"><div className="device-status" aria-hidden="true"><span>9:41</span><i/><span className="status-marks">◔ ▰</span></div><div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#overview" onClick={e=>{e.preventDefault();setRoute('dashboard')}}><span className="brand-mark"><GraduationCap size={21}/></span><span><b>LearnX</b></span></a>
      <nav className="side-nav" aria-label="Main navigation">{navItems.map(([id,label,Icon])=><button key={id} aria-current={route===id?'page':undefined} className={`nav-link ${route===id?'selected':''}`} onClick={()=>setRoute(id)}><Icon size={18}/><span>{label}</span>{id==='plan'&&dueSessions>0&&<i className="nav-count">{dueSessions}</i>}</button>)}</nav>
      <div className="sidebar-spacer"/>
      <div className="side-footer"><span className="online-dot"/> Saved locally </div>
    </aside>
    <div className="main-column" ref={mainColumnRef}>{storageWarning}
      <header className={`topbar${route==='settings'?' topbar-settings':''}`}>
        <div className="topbar-left">{route==='settings'&&<button type="button" className="top-back" aria-label="Back to previous screen" onClick={closeSettings}><ArrowLeft size={18}/></button>}</div>
        <div className="page-name" aria-live="polite"><h1>{screenTitle}</h1></div>
        <div className="top-actions">
          <Button variant="outline" size="sm" className="top-icon" aria-label="Search" onClick={e=>{searchReturnRef.current=e.currentTarget;setSearchOpen(true)}}><Search size={18}/></Button>
          <HeaderPopover label={`Notifications${notificationCount?`, ${notificationCount} item${notificationCount===1?'':'s'}`:''}`} icon={<Bell size={18}/>} badge={notificationCount>0} triggerClassName="top-icon" panelClassName="notification-panel" role="dialog">
            {close=><>
              <div className="notification-head"><h2>Notifications</h2>{notificationCount>0&&<span>{notificationCount}</span>}</div>
              {notificationCount? <div className="notification-list">{dueSessions>0&&<div className="notification-item"><span className="notification-mark overdue"/><div><b>{dueSessions} overdue {dueSessions===1?'session':'sessions'}</b><small>Review your plan to catch up.</small></div></div>}{upcoming.map(s=><div className="notification-item" key={s.id}><span className="notification-mark"/><div><b>{s.title}</b><small>{fmt(s.date,{weekday:'short',month:'short',day:'numeric'})} · {s.startTime||'09:00'} · {fmtDuration(s.minutes)}</small></div></div>)}</div>:<p className="notification-empty">You’re all caught up.</p>}
              <button type="button" className="notification-action" onClick={()=>{close();setRoute('plan')}}>Open plan</button>
            </>}
          </HeaderPopover>
          <Button variant="outline" size="sm" className="profile-trigger" aria-label="Profile and settings" onClick={openSettings}><UserRound size={18}/></Button>
        </div>
      </header>
      <main className="view-area" key={route}>
        {route==='topic'&&selectedHub&&<TopicLearningHub selected={selectedHub} status={topicStatus(selectedHub.topic.code)} review={Boolean(state.reviewNeeded[selectedHub.topic.code])} reviewNeeded={state.reviewNeeded} lastViewedSubtopicId={state.lastViewedSubtopicId} checks={state.subs[selectedHub.topic.code]||[]} notes={state.notes} resources={state.resources} onBack={closeTopicHub} onSubtopic={(index,done)=>saveSub(selectedHub.topic.code,index,done)} onTopicStatus={status=>setTopicStatus(selectedHub.topic.code,status)} onReview={()=>toggleReview(selectedHub.topic.code)} onReviewSubtopic={id=>toggleReview(id)} confidence={state.confidence[selectedHub.topic.id]||null} onAssess={value=>setConfidence(selectedHub.topic.id,value)} onSelectSubtopic={id=>update(s=>({...s,lastViewedSubtopicId:id||undefined}))} onSaveNote={saveHubNote} onDeleteNote={removeNote} onAddResource={addResource} onDeleteResource={deleteResource}/>}
        {route==='dashboard'&&<section className="page-stack home-screen">
          <div className="home-heading">
            <div className="home-greet">
              <div><span className="eyebrow">{fmt(todayISO(),{weekday:'long',month:'short',day:'numeric'})}</span><h2>{firstName?`Hi, ${firstName}`:'Hi there'}</h2></div>
            </div>
            <Button variant="outline" className="home-add" aria-label="Add study session" onClick={()=>setTaskOpen(true)}>Add session</Button>
          </div>
          <div className="home-layout">
            <div className="study-column">
          <div className="main-track-card"><div className="track-heading"><span>Main Track</span><button className="track-browse" onClick={()=>{setTrackFilter('fullstack');setRoute('curriculum')}}>Syllabus <ArrowUpRight size={15}/></button></div><div className="track-hero"><h2>Full-Stack Development</h2><div className="main-track-numbers"><b>{Math.round(mainTrackStats.done/Math.max(1,mainTrackStats.total)*100)}<i>%</i></b></div><p className="track-done-line">{mainTrackStats.done} of {mainTrackStats.total} topics done</p><Progress className="track-progress" aria-label="Track completion" value={Math.round(mainTrackStats.done/Math.max(1,mainTrackStats.total)*100)}/></div></div>
              <div className="week-chart" role="group" aria-label="Study minutes this week">{currentWeekDays.map((day,i)=>{const mins=homeWeekMinutes[i];const isToday=day===todayISO();return <div key={day} className={`week-day${isToday?' is-today':''}`} role="img" aria-label={`${fmt(day,{weekday:'long'})}: ${mins} minutes studied`}><div className="week-bar-track"><i style={{height:mins>0?`${Math.max(12,Math.round(mins/homeWeekMax*100))}%`:'0px'}}/></div><small>{fmt(day,{weekday:'short'})}</small></div>})}</div>
              {missedSessions.length>0&&<div className="behind-schedule-card"><span className="behind-mark"><Clock3 size={16}/></span><div><b>{missedSessions.length} session{missedSessions.length===1?' is':'s are'} behind schedule</b><small>Review and reschedule missed sessions.</small></div><button onClick={jumpToMissed}>Review <ArrowRight size={14}/></button></div>}
              <section className="study-summary"><h2>Activity</h2>
          <div className="home-plan-metrics"><div><span>Today’s sessions</span><b>{todaySessions.filter(s=>statusOf(s)==='completed').length} / {todaySessions.length}</b></div><div><span>This week’s sessions</span><b>{state.sessions.filter(s=>currentWeekDays.includes(s.date)&&statusOf(s)==='completed').length} / {state.sessions.filter(s=>currentWeekDays.includes(s.date)).length}</b></div></div>
              </section>
             <div className="track-today"><div className="track-today-head"><h3>Today’s topics</h3><button type="button" data-manage-side-tracks onClick={()=>setManageTracksOpen(true)}>Manage</button></div>{todayTopics.length?<ul className="track-today-list">{todayTopics.map(info=><li key={info.topic.id}>{info.topic.title}</li>)}</ul>:<p className="track-today-empty">No topics scheduled today.</p>}</div>
              <div className="track-next-milestone">{mainTrackStats.next?<Button size="action" aria-label={`Continue: ${mainTrackStats.next.topic.title}`} onClick={()=>openTopicHub(mainTrackStats.next!.topic.id,'dashboard')}><span>Continue learning</span></Button>:<b>Main Track complete</b>}</div>
          </div>
            <div className="summary-column">
              <FocusCard running={focusRunning} seconds={focusLeft} toggle={()=>{if(focusLeft===0)setFocusLeft(FOCUS_DEFAULT_MIN*60);setFocusRunning(x=>!x)}} reset={resetTimer}/>
            </div>
          </div>
        </section>}

        {route==='plan'&&<section className="page-stack plan-screen">
          <div className="plan-actions"><div className="plan-view-switch" role="group" aria-label="Plan view"><button type="button" aria-pressed={planView==='week'} className={planView==='week'?'active':''} onClick={()=>switchPlanView('week')}>Weekly</button><button type="button" aria-pressed={planView==='month'} className={planView==='month'?'active':''} onClick={()=>switchPlanView('month')}>Monthly</button></div></div>
          <div className="plan-toolbar">{planView==='week'?<div className="week-switcher"><button aria-label="Previous week" onClick={()=>setPlanOffset(x=>x-1)}><ChevronLeft size={17}/></button><span>{fmt(weekDays[0],{month:'short',day:'numeric'})} – {fmt(weekDays[6],{month:'short',day:'numeric'})}</span><button aria-label="Next week" onClick={()=>setPlanOffset(x=>x+1)}><ChevronRight size={17}/></button></div>:<div className="week-switcher"><button aria-label="Previous month" onClick={()=>setPlanMonthOffset(x=>x-1)}><ChevronLeft size={17}/></button><span>{monthLabel}</span><button aria-label="Next month" onClick={()=>setPlanMonthOffset(x=>x+1)}><ChevronRight size={17}/></button></div>}<button type="button" className="plan-auto-button" onClick={autoPlanWeek}><Sparkles size={14}/>Auto-plan</button></div>
          {planView==='week'?<div className="day-strip" role="group" aria-label="Choose a day">{weekDays.map(day=>{const ind=dayStatusFor(day);const active=activePlanDay===day;return <button type="button" key={day} className={`${active?'selected':''} ${ind.today?'is-today':''} ${ind.overdue?'overdue':''}`} aria-pressed={active} aria-current={ind.today?'date':undefined} aria-label={ind.ariaLabel} onClick={()=>setSelectedPlanDay(day)}><small>{new Intl.DateTimeFormat('en-US',{weekday:'short'}).format(asDate(day))}</small><b>{fmt(day,{day:'numeric'})}</b>{ind.scheduled&&<i className="day-dot scheduled" aria-hidden="true"/>}{ind.dot&&<i className={`day-dot ${ind.dot}`} aria-hidden="true"/>}</button>})}</div>:<div className="month-grid" role="group" aria-label={monthLabel}><div className="month-weekdays" aria-hidden="true">{Array.from({length:7},(_,i)=>{const d=asDate(weekStart);d.setDate(d.getDate()+i);return <span key={i}>{new Intl.DateTimeFormat('en-US',{weekday:'short'}).format(d)}</span>})}</div><div className="month-days">{monthCells.map(cell=>{const ind=dayStatusFor(cell.date);const active=activePlanDay===cell.date;return <button type="button" key={cell.date} className={`month-day${cell.other?' other-month':''}${active?' selected':''}${ind.today?' is-today':''} ${ind.overdue?'overdue':''}`} aria-pressed={active} aria-current={ind.today?'date':undefined} aria-label={ind.ariaLabel} onClick={()=>{if(cell.other)setPlanMonthOffset(monthOffsetFor(cell.date));setSelectedPlanDay(cell.date)}}><b>{asDate(cell.date).getDate()}</b>{ind.scheduled&&<i className="day-dot scheduled" aria-hidden="true"/>}{ind.dot&&<i className={`day-dot ${ind.dot}`} aria-hidden="true"/>}</button>})}</div></div>}
          <div className="plan-day-header"><div><h2>{activePlanDay===todayISO()?'Today':fmt(activePlanDay,{weekday:'long'})}</h2><span>{fmt(activePlanDay,{month:'short',day:'numeric'})}</span></div><b className={`plan-day-summary${activeDayOverloaded?' over':''}`}>{activeDayOpen.length} topic{activeDayOpen.length===1?'':'s'} · {fmtDuration(activeDayMinutes)} planned</b></div>
          {(activeDayOverloaded||activeDayOverlaps>0)&&<div className="day-load-alert" role="status"><div><b>{activeDayOverloaded?`${fmtDuration(activeDayMinutes-state.profile.dailyMinutes)} over your daily availability`:'Sessions overlap on this day'}</b><span>{activeDayOverloaded?`${activeDayMinutes} min planned across ${activeDayOpen.length} session${activeDayOpen.length===1?'':'s'}; your limit is ${state.profile.dailyMinutes} min. `:''}{activeDayOverlaps>0?`${activeDayOverlaps} overlapping pair${activeDayOverlaps===1?'':'s'} detected. `:''}{activeDayOverloaded?'Preview moving overflow to the next available days.':'Preview moving a session to the next available day.'}</span></div><button type="button" onClick={openRebalance}><Sparkles size={13}/>Rebalance</button></div>}
          <div className="plan-agenda">{planDaySessions.length?<>
            {planMainSessions.length>0&&<div className="plan-track-group plan-group-main"><div className="plan-group-heading"><h3>Main Track</h3></div>{planMainSessions.map(planSessionCard)}</div>}
            {planSideTrackGroups.length>0&&<div className="plan-track-group plan-group-side"><div className="plan-group-heading"><h3>Side Tracks</h3></div>{planSideTrackGroups.map(({track,sessions})=><div className="plan-side-group" key={track.id}><div className="plan-side-heading"><h4>{track.name}</h4><span className="plan-side-meta">{sessions.length} session{sessions.length===1?'':'s'}</span></div>{sessions.map(planSessionCard)}</div>)}</div>}
          </>:<Empty className="plan-empty"><CalendarDays size={20}/><b>No sessions planned</b><span>Add a session to get started.</span><Button size="sm" className="primary-button" onClick={()=>{setTaskDate(activePlanDay);setTaskOpen(true);setTaskAttempted(false)}}>Add session</Button></Empty>}</div>
        </section>}

        {route==='curriculum'&&<Suspense fallback={<div className="curriculum-loading"><Skeleton className="h-4 w-20"/>Loading syllabus…</div>}><LazyCurriculum phases={phases} search={currSearch} setSearch={setCurrSearch} includeExt={state.profile.includeExt} setIncludeExt={setProgramScope} status={topicStatus} dark={state.theme==='dark'} statusFilter={curriculumFilter} setStatusFilter={setCurriculumFilter} reviewNeeded={state.reviewNeeded} onTopicViewed={markTopicViewed} activeTracks={state.profile.activeTracks} trackFilter={trackFilter} setTrackFilter={setTrackFilter} onOpenTopic={id=>openTopicHub(id,'curriculum')}/></Suspense>}

        {route==='progress'&&<section className="page-stack analytics">
          <div className="page-heading progress-heading"><h2>Overview</h2><Popover><PopoverTrigger className="quiet-pill"><CircleHelp size={15}/>How it works</PopoverTrigger><PopoverContent className="popover-card" collisionPadding={12}><PopoverTitle>How progress is counted</PopoverTitle><PopoverDescription>Only completed topics in active tracks count, including extensions when enabled. Paused tracks and logged sessions are shown separately.</PopoverDescription><PopoverPrimitive.Close className="quiet-pill">Understood</PopoverPrimitive.Close></PopoverContent></Popover></div>
          <div className="progress-signals">
            <article className="progress-signal current"><span>Topics completed</span><div className="signal-head"><strong>{Math.round(progress*100)}%</strong><div className="signal-count"><b>{doneTopics} of {overviewTotal}</b><small>active-track topics</small></div></div><div className="phase-meter" role="progressbar" aria-label="Overall progress across active tracks" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress*100)}><i style={{width:`${progress*100}%`}}/></div></article>
          </div>
          <section className="section-block recent-activity-section"><div className="section-heading"><div><h2>Recent Activity</h2></div></div><div className="surface-card task-list">{completedSessions.length?completedSessions.slice(0,5).map(s=><SessionRow key={s.id} session={s} onToggle={toggleSession} onRemove={removeSession}/>):<div className="empty-inline">Your completed sessions will show up here.</div>}</div></section>
          <section className="section-block finish-forecast"><div className="section-heading"><div><h2>Finish Forecast</h2></div></div><div className={`surface-card forecast-card${projectedDate?'':' pending'}`}><strong>{projectedDate?fmt(projectedDate,{month:'short',day:'numeric',year:'numeric'}):'Pending'}</strong></div></section>
          <section className="weekly-insights"><div className="section-heading"><div><h2>Weekly Insights</h2></div></div><FocusWeekChart days={weekFocus}/></section>
          <section className="section-block track-progress-section"><div className="section-heading"><div><h2>Track Progress</h2></div></div><div className="track-groups">{([['Main Track','Main Track'],['Side Track','Side Tracks']] as const).map(([type,label])=>{const list=trackCatalog.filter(x=>x.type===type);return <div className={`track-group track-group-${type==='Main Track'?'main':'side'}`} key={type}><span className="track-group-label">{label}</span><div className="track-group-cards">{list.map(t=>{const stats=statsForTrack(t.id);const pct=Math.round(stats.done/Math.max(1,stats.total)*100);const statusText=state.profile.pausedTracks.includes(t.id)?'Paused':state.profile.activeTracks.includes(t.id)?'Active':'Not selected';return <article className={`track-card ${type==='Main Track'?'track-card-main':'track-card-side'}`} key={t.id}><div className="track-card-top"><b title={t.name}>{t.name}</b><strong>{pct}%</strong></div><Progress className="track-progress" aria-label={`${t.name} completion`} value={pct}/><div className="track-card-bottom"><small>{stats.done}/{stats.total} topics · {statusText}</small>{stats.next&&<button className="quiet-pill track-continue" onClick={()=>openTopicHub(stats.next!.topic.id,'progress')}>{stats.started?'Continue':'Start'} <ArrowRight size={13}/></button>}</div></article>})}</div></div>})}</div></section>
          <section className="section-block phase-progress-section"><div className="section-heading"><div><h2>Curriculum Progress</h2><p className="section-subtext">Showing phases from your active tracks.</p></div></div><div className="phase-progress-list">{overviewPhases.map(p=>{const [done,total]=phaseProgress(p);const pct=total?done/total:0;return <div className="phase-progress-row" key={p.num}><div className="phase-progress-label"><span className="phase-number">{String(p.num)}</span><div><b>{p.name}</b><small>Weeks {p.weeks[0]}–{p.weeks[1]} · {fmtDuration(p.hours*60)}</small></div></div><div className="phase-meter-wrap"><div className="phase-meter"><i style={{width:`${pct*100}%`}}/></div><span>{done}/{total}</span></div></div>})}</div></section>
        </section>}

        {route==='notes'&&<section className="page-stack notes-screen"><div className="page-heading notes-heading"><div className="notes-heading-copy">{/* F14-A: WAI-ARIA tabs pattern — roving tabindex (only the selected tab is in the Tab sequence), Arrow/Home/End keys wrap around, automatic activation matching the existing click behavior. */}<div className="notes-view-tabs" role="tablist" aria-label="Notes view" onKeyDown={(e)=>{if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight'&&e.key!=='Home'&&e.key!=='End')return;const tabs=[...e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')];const current=tabs.indexOf(document.activeElement as HTMLElement);if(current<0)return;e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?tabs.length-1:e.key==='ArrowRight'?(current+1)%tabs.length:(current-1+tabs.length)%tabs.length;tabs[next]?.focus();setNotesView(next===0?'all':'browse')}}><button type="button" id="notes-tab-all" role="tab" aria-selected={notesView==='all'} aria-controls="notes-panel-all" tabIndex={notesView==='all'?0:-1} className={notesView==='all'?'active':''} onClick={()=>setNotesView('all')}>All notes{state.notes.length ? ` (${state.notes.length})` : ''}</button><button type="button" id="notes-tab-browse" role="tab" aria-selected={notesView==='browse'} aria-controls="notes-panel-browse" tabIndex={notesView==='browse'?0:-1} className={notesView==='browse'?'active':''} onClick={()=>setNotesView('browse')}>By topic</button></div></div>{state.notes.length>0&&<Button className="primary-button note-new-button" onClick={openNewNote}>New note</Button>}</div>
          <div className="notes-panel" id="notes-panel-all" role="tabpanel" aria-labelledby="notes-tab-all" hidden={notesView!=='all'}>{state.notes.length>0&&<><div className="note-toolbar"><SearchField className="note-search" placeholder="Search your notes…" aria-label="Search notes" value={query} onChange={setQuery}/><button type="button" className={`note-filter-toggle ${noteFiltersOpen?'active':''}`} aria-expanded={noteFiltersOpen} aria-controls="note-filter-panel" onClick={()=>setNoteFiltersOpen(v=>!v)}><SlidersHorizontal size={15}/>Filters{noteFilterCount>0&&<span className="note-filter-count">{noteFilterCount}</span>}<ChevronDown size={14}/></button></div><div id="note-filter-panel" className={`note-filter-panel ${noteFiltersOpen?'open':''}`}><label>Track<NativeSelect aria-label="Filter notes by track" value={noteTrackFilter} onChange={e=>setNoteTrackFilter(e.target.value)}><option value="all">All tracks</option><option value="personal">Personal only</option>{trackCatalog.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</NativeSelect></label><label>Topic<NativeSelect aria-label="Filter notes by topic" value={noteTopicFilter} onChange={e=>setNoteTopicFilter(e.target.value)}><option value="all">All topics</option><option value="personal">Personal notes</option>{allTopics.map(x=><option key={x.topic.id} value={x.topic.id}>{x.topic.code} · {x.topic.title}</option>)}</NativeSelect></label><label>Created<NativeSelect aria-label="Filter notes by date" value={noteDateFilter} onChange={e=>setNoteDateFilter(e.target.value as typeof noteDateFilter)}><option value="all">Any time</option><option value="week">Last 7 days</option><option value="month">Last 30 days</option></NativeSelect></label><label>Type<NativeSelect aria-label="Filter notes by type" value={noteTypeFilter} onChange={e=>setNoteTypeFilter(e.target.value as typeof noteTypeFilter)}><option value="all">All types</option><option value="topic">Topic-linked</option><option value="personal">Personal</option></NativeSelect></label><label>Sort<NativeSelect aria-label="Sort notes" value={noteSort} onChange={e=>setNoteSort(e.target.value as typeof noteSort)}><option value="updated">Recently updated</option><option value="created">Recently created</option></NativeSelect></label></div>{noteFilterCount>0&&<div className="note-active-filters" aria-label="Active filters">{noteFilterChips.map(chip=><button type="button" key={chip.key} className="note-filter-chip" onClick={()=>clearNoteFilter(chip.key)} aria-label={`Remove filter: ${chip.label}`}><span>{chip.label}</span><X size={12}/></button>)}<button type="button" className="note-clear-filters" onClick={clearNoteFilters}>Clear all</button></div>}</>}<div className="notes-grid">{filteredNotes.map(n=>{const linked=n.topicId?topicIdMap.get(n.topicId):undefined;return <article className={`note-card ${linked?'note-linked':'note-personal'}`} key={n.id}><div className="note-top"><span className={`note-mark ${linked?'linked':'personal'}`}>{linked?<BookOpen size={16}/>:<NotebookPen size={16}/>}</span><span className="note-type-label">{linked?'TOPIC NOTE':'PERSONAL NOTE'}</span><DropdownMenu><DropdownMenuTrigger aria-label={`Actions for ${n.title}`} className="mini-menu-trigger"><MoreHorizontal size={17}/></DropdownMenuTrigger><DropdownMenuContent align="end" className="mini-menu"><DropdownMenuItem onSelect={()=>{setEditingNoteId(n.id);setNoteTitle(n.title);setNoteBody(n.body);setNoteTopic(linked?.topic.code||'');setNoteSubtopic(n.subtopicId||'');setNoteAttempted(false);setNoteOpen(true)}}><NotebookPen size={14}/>Edit Note</DropdownMenuItem><DropdownMenuItem onSelect={()=>removeNote(n.id)}><Trash2 size={14}/>Delete Note</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div><h3>{n.title}</h3><p>{n.body}</p><div className="note-footer"><span>{linked?<button className="note-topic-link" onClick={()=>openTopicHub(linked.topic.id,'notes')}>{trackName(linked.trackId)} · {linked.topic.code} · {linked.topic.title}</button>:'Personal note'}</span><small>{new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric'}).format(new Date(n.updatedAt))}</small></div>{n.subtopicId&&linked&&<small className="note-subtopic-label">{linked.topic.subtopics[Number(n.subtopicId.split(':').pop())-1]||'Subtopic note'}</small>}</article>})}{!state.notes.length&&<Empty className="empty-state notes-empty"><div className="empty-icon"><FolderOpen size={20}/></div><b>No notes yet</b><Button className="primary-button" onClick={openNewNote}>Create Note</Button></Empty>}{state.notes.length>0&&!filteredNotes.length&&<div className="empty-state notes-empty note-no-results"><div className="empty-icon"><Search size={20}/></div><b>{query.trim()?`No notes match “${query.trim()}”`:'No notes match these filters'}</b><span>Try a different search or clear the active filters to see all {state.notes.length} note{state.notes.length===1?'':'s'}.</span>{(query.trim()||noteFilterCount>0)&&<button type="button" className="quiet-pill note-clear-empty" onClick={()=>{setQuery('');clearNoteFilters()}}>Clear search &amp; filters</button>}</div>}</div></div><div className="notes-browse-tree" id="notes-panel-browse" role="tabpanel" aria-labelledby="notes-tab-browse" hidden={notesView!=='browse'} tabIndex={noteBrowseGroups.length?undefined:0}>{noteBrowseGroups.map(group=><details className="notes-browse-track" key={group.track.id}><summary><span className="track-type-tag">{group.track.type}</span><b>{group.track.name}</b><small>{group.modules.reduce((n,m)=>n+m.topics.length,0)} {group.modules.reduce((n,m)=>n+m.topics.length,0)===1?'topic':'topics'} with notes</small><ChevronDown size={15}/></summary>{group.modules.map(({phase,module,topics})=><details className="notes-browse-module" key={module.id}><summary><span>{phase.name} · {module.name}</span><small>{topics.length} {topics.length===1?'topic':'topics'}</small><ChevronDown size={14}/></summary>{topics.map(({topic,notes})=><article className="notes-browse-topic" key={topic.id}><button onClick={()=>openTopicHub(topic.id,'notes')}><span><b>{topic.code} · {topic.title}</b><small>{notes.length} note{notes.length===1?'':'s'} · {notes.filter(n=>n.subtopicId).length} subtopic-linked</small></span><ArrowRight size={14}/></button>{notes.filter(n=>n.subtopicId).map(n=><button className="notes-browse-subtopic" key={n.id} onClick={()=>openTopicHub(topic.id,'notes')}>↳ {topic.subtopics[Number(n.subtopicId!.split(':').pop())-1]||n.title}</button>)}</article>)}</details>)}</details>)}{!noteBrowseGroups.length&&<div className="hub-empty"><NotebookPen size={22}/><b>No topic-linked notes yet</b><span>Personal notes remain available in All Notes.</span></div>}</div></section>}

        {route==='settings'&&<section className="page-stack settings-page">
          <section className="settings-profile" aria-label="Profile summary"><span className="profile-avatar-wrap">{state.profile.photo?<button type="button" className="profile-avatar" aria-label="Profile photo" title="Profile photo" onClick={()=>{setPhotoDeleteConfirm(false);setPhotoPreviewOpen(true)}}><img src={state.profile.photo} alt=""/></button>:<label className="profile-avatar" title="Change profile photo"><UserRound size={22}/><input id="profile-photo-input" type="file" accept="image/png,image/jpeg,image/webp" aria-label="Change profile photo" onChange={e=>{pickProfilePhoto(e.target.files?.[0]);e.target.value=''}}/></label>}{state.profile.photo?<button type="button" className="profile-edit" aria-label="Change profile photo" onClick={()=>{setPhotoDeleteConfirm(false);setPhotoPreviewOpen(true)}}><Pencil size={13}/></button>:<label className="profile-edit" htmlFor="profile-photo-input" aria-label="Change profile photo"><Pencil size={13}/></label>}</span><div className="profile-identity"><h2>{displayName||'Learner'}</h2></div>{photoError&&<p className="field-error" role="alert">{photoError}</p>}</section>
          <div className="settings-sections">
          <section className="setting-panel row-group"><div className="setting-head"><span className="setting-icon"><UserRound size={17}/></span><div><h2>Account</h2></div></div><button type="button" className="settings-link-row" onClick={()=>{setAuthMode('learner');setAuthOpen(true)}}><span><b>Sign-in options</b></span><ArrowRight size={15}/></button></section>
          <section className="setting-panel row-group appearance-panel"><div className="setting-head"><span className="setting-icon"><SunMoon size={17}/></span><div><h2>Appearance</h2></div><div role="group" className="theme-choice" aria-label="Theme"><Button aria-pressed={state.theme==='light'} aria-label="Light theme" title="Light theme" onClick={()=>changeTheme('light')}><Sun size={15}/></Button><Button aria-pressed={state.theme==='dark'} aria-label="Charcoal theme" title="Charcoal theme" onClick={()=>changeTheme('dark')}><Moon size={15}/></Button></div></div></section>
          <section className="setting-panel backup-panel" data-group="Your data and support"><div className="backup-actions"><Button variant="outline" onClick={exportData}><Download size={15}/>Export JSON backup<ArrowRight size={15} className="row-chevron"/></Button><button type="button" className="import-button" ref={importTriggerRef} onClick={()=>importInputRef.current?.click()}><ArrowDown size={15}/> Import backup<ArrowRight size={15} className="row-chevron"/></button><input ref={importInputRef} id="import-backup-input" className="import-file-input" type="file" accept="application/json,.json" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)importData(file)}}/></div></section>
          <section className="setting-panel danger-panel"><div className="setting-head"><span className="setting-icon"><Trash2 size={17}/></span><div><h2>Danger Zone</h2></div></div><div className="danger-actions"><div className="danger-card"><small>Progress only</small><button className="danger-outline" onClick={()=>setResetMode('progress')}>Reset Learning Progress</button></div><div className="danger-card danger-card-strong"><small>Entire workspace</small><button className="danger-outline destructive" onClick={()=>setResetMode('workspace')}>Reset All</button></div></div></section>
          <section className="setting-panel about-panel"><div className="setting-head"><span className="setting-icon"><Info size={17}/></span><div><h2>About</h2></div></div><div className="about-rows"><div><b>Version</b><small>{appVersion.version}</small></div><div><b>Storage</b><small>Browser localStorage + IndexedDB (PDF files)</small></div></div></section>
          <section className="setting-panel feedback-panel" aria-label="Give Us Feedback"><div className="about-feedback"><button type="button" className="feedback-card" onClick={()=>setFeedbackOpen(true)}>Give Us Feedback</button></div></section>
        </div></section>}
      </main>
    {undoInfo&&<div className="undo-banner" role="status"><span>{undoInfo.message} · Undo available for 8 seconds</span><button onClick={undoLastAction}>Undo</button></div>}
      <nav className="mobile-nav" aria-label="Primary navigation"><span className="mobile-nav-pill" aria-hidden="true" style={{transform:`translateX(${Math.max(0,navItems.findIndex(([id])=>id===route))*100}%)`,opacity:navItems.some(([id])=>id===route)?1:0}}/>{navItems.map(([id,label,Icon])=><button key={id} aria-current={route===id?'page':undefined} className={route===id?'active':''} onClick={()=>setRoute(id)}><Icon size={18}/><span>{label}</span></button>)}</nav>
    </div>
    <Dialog open={autoPlanOpen} onOpenChange={setAutoPlanOpen}><DialogContent className="app-dialog action-preview-dialog"><div className="dialog-eyebrow">AUTO-PLAN PREVIEW</div><DialogTitle>Review before adding</DialogTitle><DialogDescription>{pendingAutoPlan.length} proposed study sessions. Nothing has been saved yet.</DialogDescription><div className="first-week-preview">{pendingAutoPlan.map(session=><article key={session.id}><div className="preview-day"><b>{fmt(session.date,{weekday:'short'})}</b><small>{fmt(session.date,{month:'short',day:'numeric'})}</small></div><div><strong>{session.title.replace('Study · ','')}</strong><small>{trackName(session.trackId)} · {session.startTime} · {session.minutes} min</small></div></article>)}</div><p className="local-only-note">Completed sessions and existing sessions are preserved. Confirming only adds these new blocks.</p><div className="dialog-actions"><DialogClose className="secondary-dialog-button">Cancel</DialogClose><button className="onboarding-next" onClick={confirmAutoPlan}>Confirm and add {pendingAutoPlan.length} <Check size={15}/></button></div></DialogContent></Dialog>
    <Dialog open={rescheduleOpen} onOpenChange={setRescheduleOpen}><DialogContent className="app-dialog reschedule-dialog"><div className="dialog-eyebrow">RESCHEDULE PREVIEW</div><DialogTitle>Review the new date</DialogTitle><DialogDescription>{rescheduleTarget?`“${rescheduleTarget.title}” will move from ${fmt(rescheduleTarget.date,{weekday:'short',month:'short',day:'numeric'})}.`:''}</DialogDescription><div className="reschedule-quick-actions"><button onClick={()=>{const d=asDate(todayISO());d.setDate(d.getDate()+1);setRescheduleDate(isoDate(d));setRescheduleOverride(false)}}>Tomorrow</button><button onClick={()=>{if(rescheduleTarget)setRescheduleDate(findNextAvailable(rescheduleTarget.date));setRescheduleOverride(false)}}>Next available</button></div><label className="field-label" htmlFor="rescheduleDate">Custom date</label><Input id="rescheduleDate" className="native-select" type="date" min={todayISO()} value={rescheduleDate} aria-invalid={rescheduleAttempted&&!validISODate(rescheduleDate)} aria-describedby={rescheduleAttempted&&!validISODate(rescheduleDate)?'rescheduleDateError':undefined} onChange={e=>{setRescheduleDate(e.target.value);setRescheduleOverride(false)}}/>{rescheduleAttempted&&!validISODate(rescheduleDate)&&<p className="field-error" id="rescheduleDateError" role="alert">A date is required to reschedule this session.</p>}<div className="reschedule-preview-card"><span>New schedule</span><b>{validISODate(rescheduleDate)?fmt(rescheduleDate,{weekday:'long',month:'short',day:'numeric'}):'No date selected'}</b><small>{rescheduleTarget?.startTime||'09:00'} · {fmtDuration(rescheduleTarget?.minutes||0)}</small></div>{(rescheduleConflicts.overlaps.length>0||rescheduleConflicts.loadExceeded)&&<div className="session-conflict" role="alert">{rescheduleConflicts.overlaps.length>0?'This time overlaps another session. ':''}{rescheduleConflicts.loadExceeded?`Daily workload would be ${rescheduleConflicts.totalMinutes} minutes, over your ${state.profile.dailyMinutes}-minute target.`:''}<label><Checkbox checked={rescheduleOverride} onCheckedChange={e=>setRescheduleOverride(e===true)}/> I understand; save this conflict.</label></div>}<div className="dialog-actions"><DialogClose className="secondary-dialog-button">Cancel</DialogClose><button className="onboarding-next" onClick={confirmReschedule} disabled={(rescheduleConflicts.overlaps.length>0||rescheduleConflicts.loadExceeded)&&!rescheduleOverride}>Confirm reschedule <Check size={15}/></button></div></DialogContent></Dialog>
    <Dialog open={rebalanceOpen} onOpenChange={open=>{setRebalanceOpen(open);if(!open)setRebalanceMoves([])}}><DialogContent className="app-dialog rebalance-dialog"><div className="dialog-eyebrow">REBALANCE PREVIEW</div><DialogTitle>Review the day’s workload</DialogTitle><DialogDescription>{fmt(activePlanDay,{weekday:'long',month:'short',day:'numeric'})} has {activeDayMinutes} min planned against {state.profile.dailyMinutes} min available{activeDayOverlaps>0?`, with ${activeDayOverlaps} overlapping session${activeDayOverlaps===1?'':'s'}`:''}. Nothing moves until you confirm.</DialogDescription>{rebalanceMoves.length?<div className="first-week-preview rebalance-list">{rebalanceMoves.map(m=><article key={m.id}><div className="preview-day"><b>{fmt(m.to,{weekday:'short'})}</b><small>{fmt(m.to,{month:'short',day:'numeric'})}</small></div><div><strong>{m.title.replace(/^Study · /,'')}</strong><small>{fmt(m.from,{month:'short',day:'numeric'})} → {fmt(m.to,{month:'short',day:'numeric'})} · {m.startTime} · {state.sessions.find(s=>s.id===m.id)?.minutes||0} min</small></div></article>)}</div>:<div className="empty-inline">No free capacity was found in the next 60 days. Reduce a session or add an available study day in Settings.</div>}<p className="local-only-note">Moved sessions are marked as rescheduled. Completed sessions and other days stay untouched. Undo is available for 8 seconds after confirming.</p><div className="dialog-actions"><DialogClose className="secondary-dialog-button">Cancel</DialogClose><button className="onboarding-next" onClick={confirmRebalance} disabled={!rebalanceMoves.length}>Confirm rebalance {rebalanceMoves.length>0?`(${rebalanceMoves.length})`:''} <Check size={15}/></button></div></DialogContent></Dialog>
    <Dialog open={taskOpen} onOpenChange={open=>{setTaskOpen(open);if(!open){setTaskAttempted(false);setTaskConflictOverride(false)}}}><DialogContent className="app-dialog session-dialog"><DialogTitle>Add a study session</DialogTitle><DialogDescription className="sr-only">Choose a topic, date, start time, and duration.</DialogDescription><div className="dialog-form"><label className="field-label title-field-label" htmlFor="sessionTitle">Session title <span className="required-mark">Required</span></label><Input id="sessionTitle" autoFocus placeholder="e.g. Review JavaScript closures" value={taskTitle} onChange={e=>setTaskTitle(e.target.value)} aria-label="Session title" className="w-full title-field"/>{taskAttempted&&!taskTitle.trim()&&<small className="inline-error" role="alert">Add a session title before saving.</small>}<label className="field-label" htmlFor="sessionTopic">Connect a topic</label><TopicPicker id="sessionTopic" aria-label="Connect a topic" value={taskTopic} onValueChange={setTaskTopic} groupLabel="Topics" options={[{value:'',label:'Independent study'},...allTopics.map(x=>({value:x.topic.code,label:`${x.topic.code} · ${x.topic.title}`}))]}/><div className="date-time-group"><label className="field-label" htmlFor="sessionDate">Date <span className="required-mark">Required</span><Input id="sessionDate" className="native-select" type="date" value={taskDate} onChange={e=>{setTaskDate(e.target.value);setTaskConflictOverride(false)}} required/></label><label className="field-label" htmlFor="sessionTime">Start time <span className="required-mark">Required</span><Input id="sessionTime" className="native-select time-input" type="time" value={taskTime} onChange={e=>{setTaskTime(e.target.value);setTaskConflictOverride(false)}} required/></label></div>{taskAttempted&&(!taskDate||!taskTime)&&<small className="inline-error" role="alert">Choose both a date and a start time.</small>}<label className="field-label"><span id="task-duration-label">Duration</span> <span className="minutes-hint">{taskMinutes} min</span></label><input className="range-input" type="range" aria-labelledby="task-duration-label" min="15" max="240" step="15" value={taskMinutes} onChange={e=>setTaskMinutes(Number(e.target.value))}/>{taskAttempted&&(taskConflicts.overlaps.length>0||taskConflicts.loadExceeded)&&<div className="dialog-conflict" role="alert">{taskConflicts.overlaps.length>0&&<span>Overlaps {taskConflicts.overlaps.length} existing session{taskConflicts.overlaps.length===1?'':'s'}.</span>}{taskConflicts.loadExceeded&&<span>Total daily workload is {taskConflicts.totalMinutes} minutes; your availability is {state.profile.dailyMinutes} minutes.</span>}<label><Checkbox checked={taskConflictOverride} onCheckedChange={e=>setTaskConflictOverride(e===true)}/> I reviewed this conflict; save anyway.</label></div>}</div><div className="dialog-actions"><DialogClose className="secondary-dialog-button">Cancel</DialogClose><ActionButton className="black-action" onAction={async()=>{setTaskAttempted(true);if(!taskTitle.trim())throw new Error('Add a session title');if(!taskDate||!taskTime)throw new Error('Choose a date and start time');if((taskConflicts.overlaps.length||taskConflicts.loadExceeded)&&!taskConflictOverride)throw new Error('Review the schedule conflict or confirm save anyway');createTask()}} onActionError={()=>toast.error(!taskTitle.trim()?'Add a session title before saving.':'Review the conflict and explicitly confirm to save anyway.')} pendingLabel="Adding…">Add to plan</ActionButton></div></DialogContent></Dialog>
    <Dialog open={noteOpen} onOpenChange={open=>{setNoteOpen(open);if(!open)setNoteAttempted(false)}}><DialogContent className="app-dialog note-dialog"><DialogTitle>{editingNoteId?'Edit note':noteTitle&&noteTopic?'Add a note for this topic':'Create a note'}</DialogTitle><DialogDescription className="sr-only">Capture an insight from your study session.</DialogDescription><div className="dialog-form"><NoteEditorFields title={noteTitle} body={noteBody} onTitle={setNoteTitle} onBody={setNoteBody} titleId="noteTitle" bodyId="noteBody" titlePlaceholder="A short, memorable title" bodyPlaceholder="Write your insight, question, or summary…" autoFocus required invalidTitle={noteAttempted&&!noteTitle.trim()} invalidBody={noteAttempted&&!noteBody.trim()}/><label className="field-label" htmlFor="noteTopic">Attach a curriculum topic <span className="optional">Optional</span></label><TopicPicker id="noteTopic" aria-label="Attach a curriculum topic" value={noteTopic} onValueChange={v=>{if(v!==noteTopic)setNoteSubtopic('');setNoteTopic(v)}} groupLabel="Topics" options={[{value:'',label:'No topic attached'},...allTopics.map(x=>({value:x.topic.code,label:`${x.topic.code} · ${x.topic.title}`}))]}/>{noteTopic&&topicMap.get(noteTopic)&&<><label className="field-label" htmlFor="noteSubtopic">Subtopic <span className="optional">Optional</span></label><TopicPicker id="noteSubtopic" aria-label="Subtopic" value={noteSubtopic} onValueChange={setNoteSubtopic} groupLabel="Subtopics" options={[{value:'',label:'Whole topic'},...topicMap.get(noteTopic)!.topic.subtopics.map((sub,index)=>({value:topicMap.get(noteTopic)!.topic.subtopicIds?.[index]||`${topicMap.get(noteTopic)!.topic.id}:subtopic:${index+1}`,label:sub}))]}/></>}</div><div className="dialog-actions"><DialogClose className="secondary-dialog-button">Cancel</DialogClose><ActionButton className="black-action" onAction={async()=>{setNoteAttempted(true);if(!noteTitle.trim()||!noteBody.trim())throw new Error('Note fields are required');saveNote()}} onActionError={()=>toast.error('Complete the required note fields before saving.')} pendingLabel="Saving…">{editingNoteId?'Save changes':'Save note'}</ActionButton></div></DialogContent></Dialog>
    <Dialog open={authOpen} onOpenChange={setAuthOpen}><DialogContent showCloseButton={false} aria-describedby={undefined} className="app-dialog auth-dialog"><div className="auth-dialog-head"><DialogTitle>Sign In</DialogTitle><DialogClose className="auth-close" aria-label="Close sign in"><X size={17}/></DialogClose></div><div className="auth-mode-row"><button type="button" className={authMode==='learner'?'selected':''} onClick={()=>setAuthMode('learner')}>Learner</button><button type="button" className={authMode==='admin'?'selected':''} onClick={()=>setAuthMode('admin')}>Admin</button></div>{authMode==='learner'?<div className="auth-providers"><Button variant="outline" className="auth-provider" onClick={()=>toast.info('Demo only — Google authentication is not connected.')}><span className="google-g"><GoogleMark size={17}/></span>Sign in with Google</Button><Button variant="outline" className="auth-provider" onClick={()=>toast.info('Demo only — Apple authentication is not connected.')}><Apple size={17}/>Sign in with Apple</Button><Button variant="outline" className="auth-provider" onClick={()=>toast.info('Demo only — GitHub authentication is not connected.')}><Github size={17}/>Sign in with GitHub</Button></div>:<form className="auth-form" onSubmit={e=>{e.preventDefault();toast.info('Admin authentication is not connected in this demo.')}}><label className="field-label" htmlFor="adminEmail">Admin email</label><Input id="adminEmail" type="email" autoComplete="username" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} placeholder="you@company.com" aria-label="Admin email" className="w-full"/><label className="field-label" htmlFor="adminPassword">Password</label><Input id="adminPassword" type="password" autoComplete="current-password" value={authPassword} onChange={e=>setAuthPassword(e.target.value)} placeholder="Enter password" aria-label="Admin password" className="w-full"/><button className="auth-submit" type="submit">Continue as admin <ArrowRight size={15}/></button></form>}</DialogContent></Dialog>
    <AlertDialog open={importPending!==null} onOpenChange={open=>{if(!open)setImportPending(null)}}><AlertDialogContent className="app-dialog reset-confirm-dialog" onCloseAutoFocus={e=>{if(importCancelRef.current){importCancelRef.current=false;e.preventDefault();importTriggerRef.current?.focus()}}}><div className="dialog-eyebrow">DATA &amp; STORAGE · IMPORT</div><AlertDialogTitle>Replace this workspace?</AlertDialogTitle><AlertDialogDescription>The backup replaces your current profile, schedule, notes, progress and settings. Backups include notes, schedule, progress and links — PDF files are not included. Export a backup first if you may need one.</AlertDialogDescription><div className="dialog-actions"><AlertDialogCancel className="secondary-dialog-button" onClick={()=>{importCancelRef.current=true}}>Cancel</AlertDialogCancel><button className="danger-confirm import-confirm" onClick={confirmImport}>Replace &amp; import</button></div></AlertDialogContent></AlertDialog>
    <Dialog open={photoPreviewOpen} onOpenChange={open=>{setPhotoPreviewOpen(open);if(!open)setPhotoDeleteConfirm(false)}}><DialogContent showCloseButton={false} aria-describedby={undefined} className="app-dialog photo-preview-dialog"><div className="photo-preview-head"><DialogTitle>Profile Photo</DialogTitle><DialogClose className="auth-close" aria-label="Close profile photo preview"><X size={17}/></DialogClose></div><div className="photo-preview-frame">{state.profile.photo&&<img src={state.profile.photo} alt="Profile"/>}</div>{photoError&&<p className="field-error" role="alert">{photoError}</p>}{photoDeleteConfirm?<div className="photo-preview-confirm"><p>Delete this profile photo?</p><div className="photo-preview-actions"><button type="button" className="secondary-action" onClick={()=>setPhotoDeleteConfirm(false)}>Cancel</button><button type="button" className="danger-outline" onClick={()=>{removeProfilePhoto();setPhotoDeleteConfirm(false);setPhotoPreviewOpen(false)}}>Delete photo</button></div></div>:<div className="photo-preview-actions"><label className="photo-upload-action" title="Upload new photo"><Upload size={15}/>Upload New<input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Upload new photo" onChange={e=>{pickProfilePhoto(e.target.files?.[0]);e.target.value=''}}/></label><button type="button" className="danger-outline" onClick={()=>setPhotoDeleteConfirm(true)}>Delete</button></div>}</DialogContent></Dialog>
    <FeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen}/>
    <AlertDialog open={resetMode!==null} onOpenChange={open=>{if(!open)setResetMode(null)}}><AlertDialogContent className="app-dialog reset-confirm-dialog"><div className="dialog-eyebrow">DANGER ZONE · REVIEW</div><AlertDialogTitle>{resetMode==='progress'?'Reset learning progress?':'Reset entire workspace?'}</AlertDialogTitle><AlertDialogDescription>This action cannot be undone. Review the exact items before confirming.</AlertDialogDescription>{resetMode==='progress'?<ul className="reset-list"><li>Will clear: topic completion, subtopic checks, topic/subtopic review markers, topic self-assessments, last-viewed topic and subtopic, and completed study sessions.</li><li>Will keep: notes, profile, preferences and all incomplete scheduled sessions.</li></ul>:<ul className="reset-list"><li>Will clear: local profile, all sessions, notes, resource links and locally stored PDF files, syllabus progress, review markers, self-assessments, track settings, theme choice and onboarding setup.</li><li>This is local-only data. Export a backup first if you may need it later.</li>{unreadableBackups.length>0&&<li>Recovery backups: {unreadableBackups.length} unreadable {unreadableBackups.length===1?'copy':'copies'} of earlier saved data stored in this browser. Keeping them preserves a possible recovery copy. Deleting them may permanently remove data that could otherwise be recovered. Confirming the reset alone does not delete them — choose below.</li>}</ul>}<div className="dialog-actions"><AlertDialogCancel className="secondary-dialog-button">Keep my data</AlertDialogCancel>{resetMode==='workspace'&&unreadableBackups.length>0?<><button type="button" className="secondary-dialog-button" onClick={()=>resetEntireWorkspaceChoice(false)}>Keep Recovery Backups &amp; Reset</button><button type="button" className="danger-confirm" onClick={()=>resetEntireWorkspaceChoice(true)}>Delete Recovery Backups &amp; Reset</button></>:<button className="danger-confirm" onClick={resetMode==='progress'?resetLearningProgress:()=>resetEntireWorkspaceChoice(false)}>Confirm {resetMode==='progress'?'progress':'workspace'} reset</button>}</div></AlertDialogContent></AlertDialog>
    <Dialog open={searchOpen} onOpenChange={setSearchOpen}><DialogContent className="app-dialog search-dialog"><DialogTitle>Search</DialogTitle><DialogDescription className="sr-only">Topics, sessions and notes</DialogDescription><Suspense fallback={<Skeleton className="search-skeleton"/>}><Palette label="Search workspace" onValueChange={v=>{setSearchText(v);resetSearchScroll()}}>
      <CommandInput placeholder="Search your workspace…" onInput={resetSearchScroll}/>
      <CommandList><CommandEmpty>No matches</CommandEmpty>
       {searchLayers.map(layer=><CommandGroup key={layer.value} heading={layer.label}>
        {layer.items.map(item=><CommandItem key={item.value} value={`${layer.value} ${item.value} ${item.label} ${item.description}`} onSelect={()=>{searchAction(item,layer);setSearchOpen(false)}}>
          {layer.icon}<span className="search-dialog-item">{item.label}<small>{item.description}</small></span>
        </CommandItem>)}
       </CommandGroup>)}
      </CommandList>
    </Palette></Suspense></DialogContent></Dialog>
    <Dialog open={manageTracksOpen} onOpenChange={setManageTracksOpen}><DialogContent className="app-dialog manage-tracks-dialog"><DialogTitle>Side Tracks</DialogTitle>{/* UI-09: visible explanation of what these switches do (was sr-only). Text verified against homeSideTracks consumption: Home display only. */}<DialogDescription className="text-sm text-muted-foreground">Choose which Side Tracks show their sessions on Home. Learning data, curriculum, and scheduling are never changed from here.</DialogDescription><div className="manage-track-list">{sideTracks.map(t=>{const visible=homeSideTrackIds.includes(t.id);return <article className={`manage-track ${visible?'selected':''}`} key={t.id}><div className="manage-track-head"><div className="manage-track-copy"><b>{t.name}</b></div><Switch className="manage-visibility" checked={visible} onCheckedChange={()=>toggleSideTrackVisibility(t.id)} aria-label={`Show ${t.name} sessions on Home`}/></div></article>})}</div><div className="dialog-actions"><DialogClose className="secondary-dialog-button">Close</DialogClose></div></DialogContent></Dialog>
    <Toaster position="bottom-right" theme={state.theme} offset={24} mobileOffset={{bottom:96,left:14,right:14}} duration={2400} toastOptions={{style:{fontFamily:'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'}}}/>
  </div></div></div></div>
}

function SessionRow({session,onToggle,onRemove}:{session:Session;onToggle:(s:Session)=>void;onRemove:(id:string)=>void}){return <div className={`session-row ${session.done?'session-done':''}`}><div className="session-copy"><b>{session.title}</b><span>{session.topicCode?`${session.topicCode} · `:''}{fmt(session.date,{weekday:'short',month:'short',day:'numeric'})} · {fmtDuration(session.actualMinutes??session.minutes)}</span></div><DropdownMenu><DropdownMenuTrigger aria-label={`More actions for ${session.title}`} className="mini-menu-trigger"><MoreHorizontal size={16}/></DropdownMenuTrigger><DropdownMenuContent align="end" className="mini-menu"><DropdownMenuItem onSelect={()=>onToggle(session)}>{session.done?<ArrowUpRight size={14}/>:<Check size={14}/>} {session.done?'Mark not done':'Mark complete'}</DropdownMenuItem><DropdownMenuSeparator/><DropdownMenuItem onSelect={()=>onRemove(session.id)}><Trash2 size={14}/> Remove session</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div>}

function FocusWeekChart({days}:{days:{date:string;label:string;minutes:number}[]}){
  const [active,setActive]=useState<number|null>(null)
  const total=days.reduce((sum,d)=>sum+d.minutes,0)
  const today=todayISO()
  if(!total)return <div className="focus-chart-empty">No focus activity this week.</div>
  const max=days.reduce((m,d)=>Math.max(m,d.minutes),0)
  const scaleMax=Math.max(30,Math.ceil(max/30)*30)
  const fmtTick=(m:number)=>m>=60?`${m/60}h`:`${m}m`
  return <div className="focus-chart" role="group" aria-label="Focus time this week by day">
    <div className="focus-chart-body">
      <div className="focus-chart-scale" aria-hidden="true"><span>{fmtTick(scaleMax)}</span><span>{fmtTick(scaleMax/2)}</span><span>0</span></div>
      <div className="focus-chart-plot">
        <div className="focus-chart-grid" aria-hidden="true"><i/><i/><i/></div>
        <div className="focus-chart-bars">
          {days.map((d,i)=>{
            const height=d.minutes?Math.max(4,(d.minutes/scaleMax)*100):0
            return <div className="focus-chart-col" key={d.date}>
              {active===i&&<span className="focus-chart-tip">{fmt(d.date,{weekday:'short',month:'short',day:'numeric'})} · {d.minutes?fmtDuration(d.minutes):'0 min'}</span>}
              <button type="button" className={`focus-chart-bar${d.date===today?' is-today':''}${d.minutes===0?' is-zero':''}`} style={{height:`${height}%`}} aria-label={`${fmt(d.date,{weekday:'long'})}: ${d.minutes?fmtDuration(d.minutes):'no focus time'}`} onMouseEnter={()=>setActive(i)} onMouseLeave={()=>setActive(a=>a===i?null:a)} onFocus={()=>setActive(i)} onBlur={()=>setActive(a=>a===i?null:a)}/>
            </div>
          })}
        </div>
      </div>
    </div>
    <div className="focus-chart-labels" aria-hidden="true">{days.map(d=><span key={d.date} className={d.date===today?'is-today':''}>{d.label}</span>)}</div>
  </div>
}
function FocusCard({running,seconds,toggle,reset}:{running:boolean;seconds:number;toggle:()=>void;reset:()=>void}){return <div className="focus-panel"><div className="focus-head"><h3>Focus session</h3></div><div className="focus-time">{String(Math.floor(seconds/60)).padStart(2,'0')}<i>:</i>{String(seconds%60).padStart(2,'0')}</div><small className="focus-caption">{running?'In progress':seconds===0?'Session complete':seconds<FOCUS_DEFAULT_MIN*60?'Paused':''}</small><div className="focus-controls"><Button className="black-action" onClick={toggle}>{running?'Pause focus':'Start focus'}</Button><Button variant="outline" size="sm" onClick={reset}>Reset</Button></div></div>}
