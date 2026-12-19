import { Empty } from './components/ui/empty'
import { AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogCancel } from './components/ui/alert-dialog'
import { Checkbox } from './components/ui/checkbox'
import { Progress } from './components/ui/progress'
import { Skeleton } from './components/ui/skeleton'
import { NativeSelect } from './components/ui/native-select'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity, ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, Bell, BookOpen, CalendarDays, Check, CheckCircle2, Github, ShieldCheck,
  ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Clock3, Command, Download, Flame,
  Focus, FolderOpen, GraduationCap, Home, Info, ListChecks, NotebookPen,
  Moon, MoreHorizontal, Plus, Search, SlidersHorizontal, Sparkles, Sun, Trash2, Trophy,
  UserRound, X, Zap,
} from 'lucide-react'
import curriculum from './curriculum.json'
import appVersion from '../package.json'
import { Button } from './components/ui/button'
import { ActionButton } from './components/ui/action-button'
import { Card } from './components/ui/card'
import { Popover as PopoverPrimitive } from 'radix-ui'
import { Command as Palette, CommandInput, CommandList, CommandItem, CommandEmpty, CommandGroup } from './components/ui/command'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from './components/ui/dropdown-menu'
import { Popover, PopoverTrigger, PopoverContent, PopoverTitle, PopoverDescription, } from './components/ui/popover'
import { Input } from './components/ui/input'
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogClose } from './components/ui/dialog'
import { Toaster, toast } from 'sonner'
import { Switch } from './components/ui/switch'
import { fmtDuration } from './lib/utils'
import { SearchField } from './components/ui/search-field'

import type { Phase, TrackId } from './types'
import TopicLearningHub, { type HubNote, type LearningResource } from './TopicLearningHub'
import NoteEditorFields from './NoteEditorFields'
import FirstLaunch, { type FirstLaunchPlan } from './FirstLaunch'
import HeaderPopover from './HeaderPopover'
const LazyCurriculum=lazy(()=>import('./CurriculumScreen'))
type SessionStatus='upcoming'|'inProgress'|'completed'|'missed'|'rescheduled'
type Session = { id:string; title:string; date:string; startTime?:string; minutes:number; topicCode?:string; topicId?:string; trackId?:TrackId; done:boolean; status?:SessionStatus; rescheduledFrom?:string; custom:boolean; createdAt:number; updatedAt?:number; actualMinutes?:number; protected?:boolean }
type Note = HubNote & { topicCode?:string }
type AppState = { onboardingComplete:boolean; profile:{name:string;startDate:string;targetDate:string;targetOptional:boolean;dailyMinutes:number;availableDays:number[];restDays:number[];includeExt:boolean;entryMethod:'demo'|'signin'|'signup';activeTracks:TrackId[];pausedTracks:TrackId[];trackAllocation:Record<TrackId,number>;homeSideTrack?:TrackId}; topics:Record<string,'todo'|'doing'|'done'>; reviewNeeded:Record<string,boolean>; confidence:Record<string,'understood'|'needs-review'>; lastViewedTopicId?:string; lastViewedSubtopicId?:string; subs:Record<string,boolean[]>; subtopicProgress:Record<string,boolean>; sessions:Session[]; notes:Note[]; resources:LearningResource[]; theme:'light'|'dark'; focusSeconds:number }
const phases = curriculum as unknown as Phase[]
const trackCatalog:{id:TrackId;name:string;type:'Main Track'|'Side Track';description:string}[]=[{id:'fullstack',name:'Full-Stack Development',type:'Main Track',description:'Primary roadmap · default priority'},{id:'dsa',name:'Data Structures & Algorithms',type:'Side Track',description:'Problem-solving and interview practice'},{id:'generative-ai',name:'Generative AI',type:'Side Track',description:'Applied generative AI engineering'},{id:'system-design',name:'System Design',type:'Side Track',description:'Architecture and scalable systems'},{id:'career',name:'Career & Engineering Practice',type:'Side Track',description:'Interview preparation, open source and technical presence'}]
const trackForPhase=(p:Phase):TrackId=>p.trackId||(p.track==='side'?(p.name.toLowerCase().includes('system design')?'system-design':p.name.toLowerCase().includes('generative ai')?'generative-ai':'career'):p.track==='parallel'?(p.name.toLowerCase().includes('dsa')?'dsa':'career'):'fullstack')
const allTopics = phases.flatMap(p=>p.modules.flatMap(m=>m.topics.map(t=>({topic:t,module:m,phase:p,trackId:trackForPhase(p)}))))
const trackName=(id?:TrackId)=>trackCatalog.find(t=>t.id===id)?.name||'Full-Stack Development'
const STORE='zero-job-ready-react-v1'
const todayISO=()=>{const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Dhaka',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const part=(type:string)=>parts.find(x=>x.type===type)?.value||'';return `${part('year')}-${part('month')}-${part('day')}`}
const asDate=(s:string)=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,(m||1)-1,d||1)}
const isoDate=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
const validISODate=(v:unknown):v is string=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(asDate(v).getTime())&&isoDate(asDate(v))===v
const timeToMinutes=(time?:string)=>{const [h,m]=String(time||'09:00').split(':').map(Number);return (h||0)*60+(m||0)}
const minutesToTime=(minutes:number)=>`${String(Math.floor(minutes/60)%24).padStart(2,'0')}:${String(minutes%60).padStart(2,'0')}`
const addMonths=(s:string,n:number)=>{const d=asDate(s), day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+n);d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));return isoDate(d)}
const fmt=(s:string,opts:Intl.DateTimeFormatOptions={month:'short',day:'numeric'})=>new Intl.DateTimeFormat(undefined,opts).format(asDate(s))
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
 return {...defaults,...x,onboardingComplete:x?.onboardingComplete??true,profile:{...profile,availableDays,restDays,targetOptional:profile.targetOptional??false,entryMethod:['demo','signin','signup'].includes(profile.entryMethod)?profile.entryMethod:'demo',activeTracks,pausedTracks:validTracks(profile.pausedTracks,[]).filter(id=>!activeTracks.includes(id)),trackAllocation,homeSideTrack:profile.homeSideTrack&&trackCatalog.some(t=>t.type==='Side Track'&&t.id===profile.homeSideTrack)?profile.homeSideTrack:undefined},topics,reviewNeeded:x?.reviewNeeded||{},confidence,subs,subtopicProgress,sessions,notes,resources,theme:x?.theme==='light'?'light':'dark'}
}
function readState():AppState{try{const raw=localStorage.getItem(STORE);return raw?normalizeState(JSON.parse(raw)):blankState()}catch{return blankState()}}
function clearLocalPdfFiles():Promise<void>{return new Promise((resolve,reject)=>{const request=indexedDB.open('zero-job-ready-resource-files-v1',1);request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains('files'))request.result.createObjectStore('files')};request.onerror=()=>reject(request.error);request.onsuccess=()=>{const db=request.result;if(!db.objectStoreNames.contains('files')){db.close();resolve();return}const tx=db.transaction('files','readwrite');tx.objectStore('files').clear();tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>{db.close();reject(tx.error)}}})}
const navItems=[['dashboard','Home',Home],['plan','Plan',CalendarDays],['curriculum','Syllabus',GraduationCap],['notes','Notes',NotebookPen],['progress','Progress',Activity]] as const
const themeNames={dark:'Charcoal',light:'Cloud'}
const statusLabel=(status:SessionStatus)=>status==='inProgress'?'In Progress':status==='completed'?'Completed':status==='missed'?'Missed':status==='rescheduled'?'Rescheduled':'Upcoming'

export default function App(){
  const [state,setState]=useState<AppState>(readState)
  const [route,setRoute]=useState('dashboard')
  const [returnRoute,setReturnRoute]=useState('dashboard')
  const [hubTopicId,setHubTopicId]=useState('')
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
  const [settingsReturn,setSettingsReturn]=useState('dashboard')
  const [noteFiltersOpen,setNoteFiltersOpen]=useState(false)
  const [rebalanceOpen,setRebalanceOpen]=useState(false)
  const [rebalanceMoves,setRebalanceMoves]=useState<{id:string;title:string;from:string;to:string;startTime:string}[]>([])
  const [taskTitle,setTaskTitle]=useState('')
  const [taskDate,setTaskDate]=useState(todayISO())
  const [taskTime,setTaskTime]=useState('09:00')
  const [searchOpen,setSearchOpen]=useState(false)
  const [manageTracksOpen,setManageTracksOpen]=useState(false)
  const searchReturnRef=useRef<HTMLElement|null>(null)
  const dialogReturnRef=useRef<HTMLElement|null>(null)
  const [authOpen,setAuthOpen]=useState(false)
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
  const [focusLeft,setFocusLeft]=useState(25*60)
  const [dayTick,setDayTick]=useState(0)

  useEffect(()=>{localStorage.setItem(STORE,JSON.stringify(state));document.documentElement.dataset.theme=state.theme;document.documentElement.classList.toggle('dark',state.theme==='dark')},[state])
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
  const appDialogOpen=autoPlanOpen||rescheduleOpen||rebalanceOpen||taskOpen||noteOpen||authOpen||resetMode!==null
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
      const session:Session={id:uid(),title:'Focus session',date:todayISO(),minutes:25,trackId:'fullstack',actualMinutes:25,done:true,custom:true,createdAt:Date.now()}
      setState(s=>({...s,sessions:[...s.sessions,session]}))
      toast.success('Focus session complete',{description:'25 focused minutes added to your activity.'})
    },1000)
    return()=>window.clearInterval(id)
  },[focusRunning])
  const resetTimer=()=>{setFocusRunning(false);setFocusLeft(25*60)}
  const update=(fn:(s:AppState)=>AppState)=>setState(s=>fn(s))
  const setProgramScope=(includeExt:boolean)=>update(s=>({...s,profile:{...s.profile,includeExt,targetDate:s.profile.targetOptional?addMonths(s.profile.startDate,includeExt?12:9):s.profile.targetDate}}))
  const setAvailableDay=(day:number)=>update(s=>{const next=s.profile.availableDays.includes(day)?s.profile.availableDays.filter(d=>d!==day):[...s.profile.availableDays,day].sort();if(!next.length)return s;return {...s,profile:{...s.profile,availableDays:next,restDays:[0,1,2,3,4,5,6].filter(d=>!next.includes(d))}}})
  const updateStartDate=(date:string)=>update(s=>({...s,profile:{...s.profile,startDate:date,targetDate:s.profile.targetOptional?addMonths(date,s.profile.includeExt?12:9):s.profile.targetDate}}))
  const updateTargetDate=(date:string)=>update(s=>({...s,profile:{...s.profile,targetOptional:!date,targetDate:date||addMonths(s.profile.startDate,s.profile.includeExt?12:9)}}))
  const resetLearningProgress=()=>{resetTimer();setUndoInfo(null);update(s=>({...s,topics:{},subs:{},subtopicProgress:{},reviewNeeded:{},confidence:{},lastViewedTopicId:undefined,lastViewedSubtopicId:undefined,sessions:s.sessions.filter(x=>statusOf(x)!=='completed').map(x=>x.status==='inProgress'?{...x,status:'upcoming' as const,done:false}:x)}));setResetMode(null);toast.success('Learning progress reset',{description:'Notes, preferences and scheduled sessions were kept.'})}
  const resetEntireWorkspace=async()=>{resetTimer();setUndoInfo(null);localStorage.removeItem(STORE);localStorage.removeItem('zero-job-ready-onboarding-draft-v1');let pdfsCleared=true;try{await clearLocalPdfFiles()}catch{pdfsCleared=false}setState(blankState());setRoute('dashboard');setResetMode(null);toast.success('Workspace reset',{description:'Your local setup, plan, notes, resources and progress were cleared.'});if(!pdfsCleared)toast.error('Workspace data was cleared, but browser storage could not clear its PDF files. Clear site data in browser settings.')}
  const topicStatus=(code:string)=>{const saved=state.topics[code];if(saved)return saved;const row=allTopics.find(x=>x.topic.code===code);const checks=state.subs[code]||[];if(row&&checks.length>=row.topic.subtopics.length&&row.topic.subtopics.length>0&&row.topic.subtopics.every((_,i)=>checks[i]))return 'done';return checks.some(Boolean)?'doing':'todo'}
  const activeTrackSet=new Set<TrackId>(state.profile.activeTracks)
  const overviewTopics=allTopics.filter(x=>activeTrackSet.has(x.trackId)&&(state.profile.includeExt||!x.phase.extension))
  const overviewPhases=phases.filter(p=>activeTrackSet.has(trackForPhase(p))&&(state.profile.includeExt||!p.extension))
  const overviewTotal=overviewTopics.length
  const doneTopics=overviewTopics.filter(x=>topicStatus(x.topic.code)==='done').length
  const totalHours=overviewPhases.reduce((a,p)=>a+p.hours,0)
  const excludedTrackCount=trackCatalog.filter(t=>!activeTrackSet.has(t.id)).length
  const filteredTopics=allTopics.filter(({topic,module,phase})=>!phase.extension||state.profile.includeExt).filter(x=>!currSearch||`${x.topic.code} ${x.topic.title} ${x.module.name} ${x.phase.name}`.toLowerCase().includes(currSearch.toLowerCase()))
  const statusOf=(session:Session):SessionStatus=>{if(session.done||session.status==='completed')return 'completed';if(session.status==='inProgress')return 'inProgress';if(session.date<todayISO()&&!state.profile.restDays.includes(asDate(session.date).getDay()))return 'missed';return session.status==='rescheduled'?'rescheduled':'upcoming'}
  const todaySessions=state.sessions.filter(s=>s.date===todayISO()).sort((a,b)=>Number(statusOf(a)==='completed')-Number(statusOf(b)==='completed')||timeToMinutes(a.startTime)-timeToMinutes(b.startTime))
  const upcoming=state.sessions.filter(s=>s.date>=todayISO()&&statusOf(s)!=='completed').sort((a,b)=>a.date.localeCompare(b.date)).slice(0,4)
  const missedSessions=state.sessions.filter(s=>statusOf(s)==='missed')
  const dueSessions=missedSessions.length
  const progress=Math.min(1,doneTopics/Math.max(1,overviewTotal))
  const loggedHours=state.sessions.reduce((a,x)=>a+(x.actualMinutes||0),0)/60
  const doneDays=new Set(state.sessions.filter(x=>statusOf(x)==='completed').map(x=>x.date));let activeStreak=0;for(let d=asDate(todayISO());doneDays.has(isoDate(d));d.setDate(d.getDate()-1))activeStreak++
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
  const profileInitials=displayName?displayName.split(/\s+/).filter(Boolean).map(w=>w[0]).slice(0,2).join('').toUpperCase():''
  const entryMethodLabel=state.profile.entryMethod==='demo'?'Local-only demo':state.profile.entryMethod==='signin'?'Sign-in demo':'Sign-up demo'
  const firstName=firstNameOf(state.profile.name)
  const currentWeek=Math.max(1,Math.floor((Date.now()-asDate(state.profile.startDate).getTime())/(7*86400000))+1)
  const currentWeekStart=(()=>{const d=asDate(todayISO());d.setDate(d.getDate()-((d.getDay()+6)%7));return isoDate(d)})()
  const currentWeekDays=Array.from({length:7},(_,i)=>{const d=asDate(currentWeekStart);d.setDate(d.getDate()+i);return isoDate(d)})
  const weekStart=(()=>{const d=asDate(currentWeekStart);d.setDate(d.getDate()+planOffset*7);return isoDate(d)})()
  const weekDays=Array.from({length:7},(_,i)=>{const d=asDate(weekStart);d.setDate(d.getDate()+i);return isoDate(d)})
  const monthAnchor=(()=>{const d=asDate(todayISO());d.setDate(1);d.setMonth(d.getMonth()+planMonthOffset);return d})()
  const monthFirst=isoDate(monthAnchor)
  const monthLabel=fmt(monthFirst,{month:'long',year:'numeric'})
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
  const statsForTrack=(id:TrackId)=>{const list=allTopics.filter(x=>x.trackId===id&&(state.profile.includeExt||!x.phase.extension));const done=list.filter(x=>topicStatus(x.topic.code)==='done').length;return {list,done,total:list.length,next:list.find(x=>topicStatus(x.topic.code)!=='done')}}
  const mainTrackStats=statsForTrack('fullstack')
  const sideTracks=trackCatalog.filter(t=>t.type==='Side Track')
  const homeSideTrack=sideTracks.find(t=>t.id===state.profile.homeSideTrack)||sideTracks.find(t=>state.profile.activeTracks.includes(t.id))||sideTracks[0]
  const mainTrackMissed=missedSessions.filter(s=>(s.trackId||'fullstack')==='fullstack').length
  const mainTrackDue=state.sessions.filter(s=>(s.trackId||'fullstack')==='fullstack'&&s.date<=todayISO()&&statusOf(s)==='completed').length
  const mainTrackState=mainTrackMissed?'Behind Schedule':mainTrackDue?'On Track':'Not enough data'
  const selectedHubRow=allTopics.find(x=>x.topic.id===hubTopicId)
  const selectedHub=selectedHubRow?{...selectedHubRow,trackName:trackName(selectedHubRow.trackId)}:undefined
  const openTopicHub=(id:string,from=route)=>{const row=allTopics.find(x=>x.topic.id===id);if(!row)return;setHubTopicId(id);setReturnRoute(from==='topic'?returnRoute:from);setRoute('topic');update(s=>({...s,lastViewedTopicId:id}))}
  const openSettings=()=>{setSettingsReturn(prev=>route==='settings'?prev:(route==='topic'?returnRoute:route));setRoute('settings')}
  const closeSettings=()=>setRoute(settingsReturn==='settings'?'dashboard':settingsReturn)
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
  const closeTopicHub=()=>setRoute(returnRoute==='topic'?'curriculum':returnRoute)
  const saveHubNote=useCallback((note:HubNote)=>setState(s=>{const old=s.notes.find(n=>n.id===note.id);const saved:Note={...old,...note,topicCode:allTopics.find(x=>x.topic.id===note.topicId)?.topic.code};return {...s,notes:old?s.notes.map(n=>n.id===note.id?saved:n):[saved,...s.notes]}}),[])
  const addResource=useCallback((resource:LearningResource)=>setState(s=>({...s,resources:[resource,...s.resources]})),[])
  const deleteResource=useCallback((resource:LearningResource)=>setState(s=>({...s,resources:s.resources.filter(r=>r.id!==resource.id)})),[])
  const setTrackActive=(id:TrackId,active:boolean)=>update(s=>{if(id==='fullstack'&&!active){toast.error('The Main Track must stay active.');return s}const activeTracks=active?[...new Set([...s.profile.activeTracks,id])]:s.profile.activeTracks.filter(x=>x!==id);const pausedTracks=active?s.profile.pausedTracks.filter(x=>x!==id):[...new Set([...s.profile.pausedTracks,id])];return {...s,profile:{...s.profile,activeTracks,pausedTracks}}})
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
  const sessionConflicts=(date:string,time:string,minutes:number,excludeId='')=>{
    // One day-load rule everywhere: every non-completed session (including
    // missed ones still awaiting recovery) occupies the day until moved.
    const existing=state.sessions.filter(s=>s.id!==excludeId&&s.date===date&&statusOf(s)!=='completed')
    const start=timeToMinutes(time),end=start+minutes
    const overlaps=existing.filter(s=>start<timeToMinutes(s.startTime)+s.minutes&&timeToMinutes(s.startTime)<end)
    const load=existing.reduce((sum,s)=>sum+s.minutes,0)+minutes
    return {overlaps,loadExceeded:load>state.profile.dailyMinutes,totalMinutes:load}
  }
  const taskConflicts=sessionConflicts(taskDate,taskTime,Number(taskMinutes))
  const activeDaySessions=state.sessions.filter(s=>s.date===activePlanDay)
  const activeDayOpen=activeDaySessions.filter(s=>statusOf(s)!=='completed')
  const activeDayMinutes=activeDayOpen.reduce((sum,s)=>sum+s.minutes,0)
  const activeDayOverloaded=activeDayMinutes>state.profile.dailyMinutes
  const activeDayOverlaps=(()=>{const rows=[...activeDayOpen].sort((a,b)=>timeToMinutes(a.startTime)-timeToMinutes(b.startTime));let pairs=0;for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){if(timeToMinutes(rows[j].startTime)<timeToMinutes(rows[i].startTime)+rows[i].minutes)pairs++}return pairs})()
  const searchLayers=useMemo(()=>[
    {value:'topics',label:'Topics',icon:<BookOpen size={17}/>,items:allTopics.filter(x=>state.profile.includeExt||!x.phase.extension).map(x=>({value:x.topic.code,label:`${x.topic.code} · ${x.topic.title}`,description:`${x.module.name} · ${x.phase.name}`,keywords:[x.module.name,x.phase.name]}))},
    {value:'sessions',label:'Plan',icon:<CalendarDays size={17}/>,items:state.sessions.map(s=>({value:s.id,label:s.title,description:`${fmt(s.date,{month:'short',day:'numeric',year:'numeric'})} · ${s.minutes} min`,keywords:[s.date]}))},
    {value:'notes',label:'Notes',icon:<FolderOpen size={17}/>,items:state.notes.map(n=>({value:n.id,label:n.title,description:n.body.slice(0,70)}))},
  ],[state.sessions,state.notes,state.profile.includeExt])
  const searchAction=(item:{value:string},layer:{value:string})=>{
    if(layer.value==='topics'){const row=topicMap.get(item.value);if(row)openTopicHub(row.topic.id,route)}
    if(layer.value==='sessions')setRoute('plan')
    if(layer.value==='notes')setRoute('notes')
  }
  const sayDone=useCallback((code:string,done:boolean)=>{
    setState(s=>({...s,topics:{...s.topics,[code]:done?'done':'todo'}}))
    toast.success(done?'Topic marked complete':'Topic reopened',{description:'Topic progress is independent of scheduled-session completion.'})
  },[])
  const saveSub=useCallback((code:string,index:number,value:boolean)=>setState(s=>{const next=[...(s.subs[code]||[])];next[index]=value;const row=allTopics.find(x=>x.topic.code===code);const complete=Boolean(row&&row.topic.subtopics.length&&row.topic.subtopics.every((_,i)=>i===index?value:Boolean(next[i])));const any=next.some(Boolean);const id=row?.topic.subtopicIds?.[index]||(row?`${row.topic.id}:subtopic:${index+1}`:undefined);return {...s,subs:{...s.subs,[code]:next},subtopicProgress:id?{...s.subtopicProgress,[id]:value}:s.subtopicProgress,topics:{...s.topics,[code]:complete?'done':any?'doing':'todo'}}}),[])
  const openTopicNote=useCallback((code:string,title:string)=>{setNoteTopic(code);setNoteTitle(title);setNoteBody('');setNoteSubtopic('');setEditingNoteId('');setNoteAttempted(false);setNoteOpen(true)},[])
  const createTask=()=>{
    if(!taskTitle.trim()){setTaskAttempted(true);toast.error('Add a session title before saving');return}
    update(s=>({...s,sessions:[...s.sessions,{id:uid(),title:taskTitle.trim(),date:taskDate,startTime:taskTime,minutes:Math.max(5,Number(taskMinutes)||45),topicCode:taskTopic||undefined,topicId:topicMap.get(taskTopic)?.topic.id,trackId:topicMap.get(taskTopic)?.trackId||'fullstack',protected:true,custom:true,done:false,status:'upcoming',createdAt:Date.now()}]}))
    setTaskTitle('');setTaskTopic('');setTaskMinutes(45);setTaskTime('09:00');setTaskAttempted(false);setTaskConflictOverride(false);setTaskOpen(false);toast.success('Study session added',{description:`Scheduled for ${fmt(taskDate,{month:'long',day:'numeric'})}.`})
  }
  const toggleSession=(session:Session)=>{
    const nextDone=statusOf(session)!=='completed'
    update(s=>({...s,sessions:s.sessions.map(x=>x.id===session.id?{...x,done:nextDone,status:nextDone?'completed':'upcoming',updatedAt:Date.now()}:x)}))
    toast.success(nextDone?'Session completed':'Session reopened')
  }
  const markInProgress=(session:Session)=>update(s=>({...s,sessions:s.sessions.map(x=>x.id===session.id?{...x,status:'inProgress',done:false,updatedAt:Date.now()}:x)}))
  const removeSession=(id:string)=>{const removed=state.sessions.find(x=>x.id===id);if(!removed)return;setUndoInfo({message:'Session removed',restoreSession:removed});update(s=>({...s,sessions:s.sessions.filter(x=>x.id!==id)}));toast.info('Session removed · Undo is available for 8 seconds')}
  const removeNote=(id:string)=>{const removed=state.notes.find(n=>n.id===id);if(!removed)return;setUndoInfo({message:'Note deleted',removedNote:removed});update(s=>({...s,notes:s.notes.filter(n=>n.id!==id)}));toast.info('Note deleted · Undo is available for 8 seconds')}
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
  const moveSession=(id:string,date:string)=>{const old=state.sessions.find(s=>s.id===id);if(!old)return;setUndoInfo({message:'Reschedule',restoreSession:old});update(s=>({...s,sessions:s.sessions.map(x=>x.id===id?{...x,date,rescheduledFrom:x.rescheduledFrom||x.date,status:'rescheduled',done:false,updatedAt:Date.now()}:x)}));setRescheduleOpen(false);toast.success('Session rescheduled',{description:`Moved to ${fmt(date,{weekday:'short',month:'short',day:'numeric'})}. Undo is available for 8 seconds.`})}
  const findNextAvailable=(from:string)=>{
    // Never resolve to a date in the past: start from the later of
    // (session date + 1) and today, then scan forward for an available day.
    const fromNext=(()=>{const d=asDate(from);d.setDate(d.getDate()+1);return isoDate(d)})()
    const start=fromNext<todayISO()?todayISO():fromNext
    const d=asDate(start)
    for(let i=0;i<28;i++){if(state.profile.availableDays.includes(d.getDay()))return isoDate(d);d.setDate(d.getDate()+1)}
    return todayISO()
  }
  const prepareReschedule=(session:Session,mode:'tomorrow'|'next'|'custom')=>{const d=asDate(todayISO());d.setDate(d.getDate()+1);let date=isoDate(d);if(mode==='next')date=findNextAvailable(session.date);setRescheduleId(session.id);setRescheduleDate(date);setRescheduleOverride(false);setRescheduleOpen(true)}
  const confirmReschedule=()=>{const target=state.sessions.find(x=>x.id===rescheduleId);if(!target)return;const conflict=sessionConflicts(rescheduleDate,target.startTime||'09:00',target.minutes,target.id);if((conflict.overlaps.length||conflict.loadExceeded)&&!rescheduleOverride)return;moveSession(target.id,rescheduleDate);setRescheduleOverride(false)}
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
    setUndoInfo({message:'Day rebalanced',restoreSessions:originals})
    update(s=>({...s,sessions:s.sessions.map(x=>{const move=rebalanceMoves.find(m=>m.id===x.id);return move?{...x,date:move.to,startTime:move.startTime,rescheduledFrom:x.rescheduledFrom||x.date,status:'rescheduled',done:false,updatedAt:Date.now()}:x})}))
    setRebalanceOpen(false);toast.success('Overloaded day rebalanced',{description:`${rebalanceMoves.length} session${rebalanceMoves.length===1?'':'s'} moved to available days. Undo is available for 8 seconds.`});setRebalanceMoves([])
  }
  const jumpToMissed=()=>{if(!missedSessions.length)return;const date=missedSessions[0].date;const monday=(value:string)=>{const d=asDate(value);d.setDate(d.getDate()-((d.getDay()+6)%7));return d};const weekDelta=Math.round((monday(date).getTime()-monday(todayISO()).getTime())/(7*86400000));setPlanOffset(weekDelta);setPlanMonthOffset(monthOffsetFor(date));setSelectedPlanDay(date);setRoute('plan')}
  const confirmOnboarding=(plan:FirstLaunchPlan,firstWeek:Session[])=>{const target=plan.targetDate||addMonths(plan.startDate,plan.includeExt?12:9);setState({...blankState(),onboardingComplete:true,profile:{name:plan.name,startDate:plan.startDate,targetDate:target,targetOptional:plan.targetOptional,dailyMinutes:plan.dailyMinutes,availableDays:plan.availableDays,restDays:plan.restDays,includeExt:plan.includeExt,activeTracks:plan.activeTracks,pausedTracks:trackCatalog.filter(t=>t.type==='Side Track'&&!plan.activeTracks.includes(t.id)).map(t=>t.id),trackAllocation:blankState().profile.trackAllocation,entryMethod:plan.entryMethod},sessions:firstWeek.map(x=>({...x,id:uid(),createdAt:Date.now(),status:'upcoming'}))});setRoute('dashboard');toast.success('Your first-week plan is ready',{description:`${firstWeek.length} sessions confirmed. You can adjust them any time.`})}
  const skipSetup=()=>{const s=blankState();setState({...s,onboardingComplete:true});localStorage.removeItem('zero-job-ready-onboarding-draft-v1');setRoute('dashboard');toast.info('Core program opened',{description:'Optional setup can be completed later in Settings.'})}
  const saveNote=()=>{
    if(!noteTitle.trim()||!noteBody.trim()){toast.error('Add a title and note before saving');return}
    const now=Date.now();const row=topicMap.get(noteTopic);const saved:Note={id:editingNoteId||uid(),title:noteTitle.trim(),body:noteBody.trim(),topicId:row?.topic.id,topicCode:noteTopic||undefined,subtopicId:noteSubtopic||undefined,createdAt:editingNoteId?state.notes.find(n=>n.id===editingNoteId)?.createdAt||now:now,updatedAt:now};update(s=>({...s,notes:editingNoteId?s.notes.map(n=>n.id===editingNoteId?saved:n):[saved,...s.notes]}))
    setNoteTitle('');setNoteBody('');setNoteTopic('');setNoteSubtopic('');setEditingNoteId('');setNoteAttempted(false);setNoteOpen(false);toast.success(editingNoteId?'Note updated':'Note saved')
  }
  const autoPlanWeek=()=>{
    const existing=state.sessions.filter(x=>weekDays.includes(x.date)&&statusOf(x)!=='completed');
    const already=new Set(state.sessions.map(x=>x.topicId||topicMap.get(x.topicCode||'')?.topic.id).filter(Boolean));
    const trackOrder:TrackId[]=['fullstack','dsa','generative-ai','system-design','career'];
    const queues=new Map<TrackId,typeof allTopics>();
    for(const id of trackOrder)queues.set(id,allTopics.filter(x=>x.trackId===id&&(state.profile.includeExt||!x.phase.extension)&&state.profile.activeTracks.includes(id)&&topicStatus(x.topic.code)!=='done'&&!already.has(x.topic.id)));
    const cursors:Record<TrackId,number>={fullstack:0,dsa:0,'generative-ai':0,'system-design':0,career:0};
    const activeOrder=trackOrder.filter(id=>state.profile.activeTracks.includes(id)).sort((a,b)=>(state.profile.trackAllocation[b]||0)-(state.profile.trackAllocation[a]||0)||trackOrder.indexOf(a)-trackOrder.indexOf(b));
    const additions:Session[]=[];
    for(const day of weekDays){
      if(day<todayISO()||state.profile.restDays.includes(asDate(day).getDay()))continue;
      let remaining=Math.max(0,state.profile.dailyMinutes-existing.filter(x=>x.date===day).reduce((sum,x)=>sum+x.minutes,0));
      const available=activeOrder.filter(id=>(queues.get(id)||[]).length>cursors[id]);
      const weightSum=available.reduce((sum,id)=>sum+Math.max(1,state.profile.trackAllocation[id]||0),0)||available.length||1;
      const quotas=new Map<TrackId,number>(available.map(id=>[id,Math.max(30,Math.round(state.profile.dailyMinutes*Math.max(1,state.profile.trackAllocation[id]||0)/weightSum))]));
      const plannedToday:Session[]=[];
      const addFrom=(id:TrackId,budget:number)=>{let left=Math.min(remaining,budget);while(left>=30&&cursors[id]<(queues.get(id)||[]).length){const x=queues.get(id)![cursors[id]++];const mins=Math.min(90,left,Math.max(30,Math.round(x.topic.hours*60)));const dayScheduled=[...existing.filter(e=>e.date===day),...plannedToday];const startTime=minutesToTime(Math.max(9*60,...dayScheduled.map(e=>timeToMinutes(e.startTime)+e.minutes+15)));plannedToday.push({id:uid(),title:`Study · ${x.topic.title}`,date:day,startTime,minutes:mins,topicCode:x.topic.code,topicId:x.topic.id,trackId:x.trackId,custom:false,done:false,status:'upcoming',createdAt:Date.now()});remaining-=mins;left-=mins}};
      for(const id of available){if(remaining<30)break;addFrom(id,quotas.get(id)||30)}
      for(const id of activeOrder){if(remaining<30)break;if(cursors[id]<(queues.get(id)||[]).length)addFrom(id,remaining)}
      additions.push(...plannedToday);
    }
    if(!additions.length){const remainingTopics=Array.from(queues.values()).some(q=>q.length);toast.info(remainingTopics?'No study days left this week, or your days are already full.':'Your upcoming active-track topics are already planned.');return}
    setPendingAutoPlan(additions);setAutoPlanOpen(true)
  }
  const confirmAutoPlan=()=>{const known=new Set(state.sessions.map(x=>x.topicId||topicMap.get(x.topicCode||'')?.topic.id).filter(Boolean));const additions=pendingAutoPlan.filter(x=>state.profile.activeTracks.includes(x.trackId||'fullstack')&&!known.has(x.topicId||'')&&topicStatus(x.topicCode||'')!=='done');if(!additions.length){setAutoPlanOpen(false);setPendingAutoPlan([]);toast.info('The preview is already covered by your latest plan. No sessions were added.');return}update(s=>{const current=new Set(s.sessions.map(x=>x.topicId||topicMap.get(x.topicCode||'')?.topic.id).filter(Boolean));const safe=additions.filter(x=>s.profile.activeTracks.includes(x.trackId||'fullstack')&&!current.has(x.topicId||'')&&s.topics[x.topicCode||'']!=='done');return {...s,sessions:[...s.sessions,...safe]}});setAutoPlanOpen(false);toast.success('Plan preview confirmed',{description:`Added ${additions.length} sessions. Existing and completed sessions were kept.`});setPendingAutoPlan([])}
  const changeTheme=(theme:'dark'|'light')=>update(s=>({...s,theme}))
  const exportData=()=>{const blob=new Blob([JSON.stringify({...state,appVersion:6},null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`zero-job-ready-${todayISO()}.json`;a.click();URL.revokeObjectURL(a.href);toast.success('Backup downloaded')}
  const importData=(file?:File)=>{if(!file)return;const r=new FileReader();r.onload=()=>{try{const x=JSON.parse(String(r.result));if(!x.profile||!Array.isArray(x.sessions)||!Array.isArray(x.notes))throw new Error('Invalid backup');const restored=normalizeState(x);resetTimer();setUndoInfo(null);setState(restored);toast.success('Backup restored')}catch{toast.error('Could not read that backup file')}};r.readAsText(file)}
  const focusClock=`${String(Math.floor(focusLeft/60)).padStart(2,'0')}:${String(focusLeft%60).padStart(2,'0')}`
  const screenTitle=({dashboard:'Home',plan:'Plan',curriculum:'Syllabus',notes:'Notes',progress:'Progress',settings:'Profile & Settings',topic:'Topic Hub'} as Record<string,string>)[route]||'Home'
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
  const notificationCount=dueSessions+upcoming.length
  const dayStatusFor=(day:string)=>{
    const today=day===todayISO()
    const daySessions=state.sessions.filter(s=>s.date===day)
    const overdue=daySessions.some(s=>statusOf(s)==='missed')
    const dot=overdue?'overdue':''
    const label=[fmt(day,{weekday:'long',month:'long',day:'numeric'})]
    if(today)label.push('today')
    if(overdue)label.push('overdue unfinished sessions')
    else if(daySessions.length&&daySessions.every(s=>statusOf(s)==='completed'))label.push('all sessions completed')
    else if(daySessions.length&&day>todayISO())label.push(`${daySessions.length} session${daySessions.length===1?'':'s'} scheduled`)
    return {dot,today,overdue,ariaLabel:label.join(', ')}
  }
  const rescheduleTarget=state.sessions.find(s=>s.id===rescheduleId)
  const rescheduleConflicts=rescheduleTarget?sessionConflicts(rescheduleDate,rescheduleTarget.startTime||'09:00',rescheduleTarget.minutes,rescheduleTarget.id):{overlaps:[],loadExceeded:false,totalMinutes:0}

  if(!state.onboardingComplete)return <FirstLaunch onConfirm={confirmOnboarding} onSkip={skipSetup}/>

  return <div className="demo-stage"><div className="phone-shell"><div className="phone-screen"><div className="device-status" aria-hidden="true"><span>9:41</span><i/><span className="status-marks">◔ ▰</span></div><div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#overview" onClick={e=>{e.preventDefault();setRoute('dashboard')}}><span className="brand-mark"><GraduationCap size={21}/></span><span><b>Zero to Job Ready</b></span></a>
      <nav className="side-nav" aria-label="Main navigation">{navItems.map(([id,label,Icon])=><button key={id} aria-current={route===id?'page':undefined} className={`nav-link ${route===id?'selected':''}`} onClick={()=>setRoute(id)}><Icon size={18}/><span>{label}</span>{id==='plan'&&dueSessions>0&&<i className="nav-count">{dueSessions}</i>}</button>)}</nav>
      <div className="sidebar-spacer"/>
      <Card className="side-focus">
        <div className="side-focus-icon"><Focus size={16}/></div><small>FOCUS TIME</small><strong>{focusClock}</strong><button onClick={()=>{if(focusLeft===0)setFocusLeft(25*60);setFocusRunning(x=>!x)}}>{focusRunning?'Pause timer':'Start focus'} <ArrowRight size={13}/></button>
      </Card>
      <div className="side-footer"><span className="online-dot"/> Saved locally </div>
    </aside>
    <div className="main-column">
      <header className="topbar">
        <div className="topbar-left">{route==='settings'&&<button type="button" className="top-back" aria-label="Back to previous screen" onClick={closeSettings}><ArrowLeft size={18}/></button>}</div>
        <div className="page-name" aria-live="polite"><h1>{screenTitle}</h1></div>
        <div className="top-actions">
          <Button variant="outline" size="sm" className="top-icon" aria-label="Search" onClick={e=>{searchReturnRef.current=e.currentTarget;setSearchOpen(true)}}><Search size={18}/></Button>
          <HeaderPopover label={`Notifications${notificationCount?`, ${notificationCount} item${notificationCount===1?'':'s'}`:''}`} icon={<Bell size={18}/>} badge={notificationCount>0} triggerClassName="top-icon" panelClassName="notification-panel" role="dialog">
            {close=><>
              <div className="notification-head"><h2>Notifications</h2>{notificationCount>0&&<span>{notificationCount}</span>}</div>
              {notificationCount? <div className="notification-list">{dueSessions>0&&<div className="notification-item"><span className="notification-mark overdue"/><div><b>{dueSessions} overdue {dueSessions===1?'session':'sessions'}</b><small>Review your plan to catch up.</small></div></div>}{upcoming.slice(0,3).map(s=><div className="notification-item" key={s.id}><span className="notification-mark"/><div><b>{s.title}</b><small>{fmt(s.date,{weekday:'short',month:'short',day:'numeric'})} · {s.startTime||'09:00'} · {s.minutes} min</small></div></div>)}</div>:<p className="notification-empty">You’re all caught up.</p>}
              <button type="button" className="notification-action" onClick={()=>{close();setRoute('plan')}}>Open plan</button>
            </>}
          </HeaderPopover>
          <Button variant="outline" size="sm" className="profile-trigger" aria-label="Profile and settings" onClick={openSettings}><UserRound size={18}/></Button>
        </div>
      </header>
      <main className="view-area" key={route}>
        {route==='topic'&&selectedHub&&<TopicLearningHub selected={selectedHub} status={topicStatus(selectedHub.topic.code)} review={Boolean(state.reviewNeeded[selectedHub.topic.code])} reviewNeeded={state.reviewNeeded} lastViewedSubtopicId={state.lastViewedSubtopicId} checks={state.subs[selectedHub.topic.code]||[]} notes={state.notes} resources={state.resources} onBack={closeTopicHub} onSubtopic={(index,done)=>saveSub(selectedHub.topic.code,index,done)} onTopicStatus={status=>sayDone(selectedHub.topic.code,status==='done')} onReview={()=>toggleReview(selectedHub.topic.code)} onReviewSubtopic={id=>toggleReview(id)} confidence={state.confidence[selectedHub.topic.id]||null} onAssess={value=>setConfidence(selectedHub.topic.id,value)} onSelectSubtopic={id=>update(s=>({...s,lastViewedSubtopicId:id||undefined}))} onSaveNote={saveHubNote} onDeleteNote={removeNote} onAddResource={addResource} onDeleteResource={deleteResource}/>}
        {route==='dashboard'&&<section className="page-stack home-screen">
          <div className="home-heading"><div><span className="eyebrow">{fmt(todayISO(),{weekday:'long',month:'long',day:'numeric'})}</span><h2>{firstName?`Hi, ${firstName}`:'Hi there'}</h2></div><Button variant="outline" className="home-add" aria-label="Add study session" onClick={()=>setTaskOpen(true)}>Add</Button></div>
          <div className="home-layout">
            <div className="study-column">
          <div className="main-track-card"><div className="track-heading"><span>Main Track</span><button className="track-browse" onClick={()=>{setTrackFilter('fullstack');setRoute('curriculum')}}>Syllabus <ArrowUpRight size={15}/></button></div><h2>Full-Stack Development</h2><div className="main-track-numbers"><b>{mainTrackStats.done}<small> / {mainTrackStats.total} topics</small></b><span className={`schedule-state ${mainTrackMissed?'behind':mainTrackDue?'on-track':'insufficient'}`}>{mainTrackState}</span></div><Progress className="track-progress" aria-label="Track completion" value={Math.round(mainTrackStats.done/Math.max(1,mainTrackStats.total)*100)}/><div className="track-next-milestone">{mainTrackStats.next?<Button size="action" onClick={()=>openTopicHub(mainTrackStats.next!.topic.id,'dashboard')}><span>Continue: {mainTrackStats.next.topic.title}</span><ArrowRight size={17}/></Button>:<b>Main Track complete</b>}</div></div>
          <section className="home-section"><div className="section-heading"><div><h2>Today’s plan</h2></div><button className="text-link" onClick={()=>setRoute('plan')}>View plan <ArrowRight size={14}/></button></div>
            {todaySessions.length?todaySessions.map(session=>{const info=session.topicId?topicIdMap.get(session.topicId):session.topicCode?topicMap.get(session.topicCode):undefined;const completed=statusOf(session)==='completed';return <div className={`agenda-card ${completed?'session-done':''}`} key={session.id}><div className="agenda-clock"><b>{session.startTime||'09:00'}</b><small>{session.minutes} min</small></div><div className="agenda-copy"><b>{info?<button className="agenda-topic-link" onClick={()=>openTopicHub(info.topic.id,'dashboard')}>{info.topic.title}</button>:session.title}</b><span>{info?`${trackName(info.trackId)} · ${info.module.name}`:`${trackName(session.trackId)} · Independent study`} · {statusLabel(statusOf(session))}</span></div><button className="agenda-check" aria-label={`${completed?'Reopen':'Complete'} ${session.title}`} onClick={()=>toggleSession(session)}>{completed?<CheckCircle2 size={17}/>:<span/>}</button></div>}):<div className="home-empty"><span className="empty-icon"><CalendarDays size={17}/></span><div><b>No sessions planned today</b><small>Add a session or take a rest day.</small></div><button aria-label="Add a study session" onClick={()=>setTaskOpen(true)}><Plus size={17}/></button></div>}
          </section>
          {missedSessions.length>0&&<div className="behind-schedule-card"><span className="behind-mark"><Clock3 size={16}/></span><div><b>{missedSessions.length} session{missedSessions.length===1?' is':'s are'} behind schedule</b><small>Review and reschedule missed sessions.</small></div><button onClick={jumpToMissed}>Review <ArrowRight size={14}/></button></div>}
          <FocusCard running={focusRunning} seconds={focusLeft} toggle={()=>{if(focusLeft===0)setFocusLeft(25*60);setFocusRunning(x=>!x)}} reset={resetTimer}/>
            </div>
            <div className="summary-column">
              <section className="study-summary"><h2>Activity</h2>
          <div className="home-metrics"><div className="metric-tile"><span>Streak</span><b>{activeStreak}<small> days</small></b></div><div className="metric-tile"><span>Study time</span><b>{Math.round(loggedHours)}<small> hrs</small></b></div><div className="metric-tile"><span>Completed</span><b>{doneTopics}<small> topics</small></b></div></div><div className="home-plan-metrics"><div><span>Today’s sessions</span><b>{todaySessions.filter(s=>statusOf(s)==='completed').length} / {todaySessions.length}</b></div><div><span>This week’s sessions</span><b>{state.sessions.filter(s=>currentWeekDays.includes(s.date)&&statusOf(s)==='completed').length} / {state.sessions.filter(s=>currentWeekDays.includes(s.date)).length}</b></div></div>
              </section>
              <div className="side-track-block"><div className="side-track-heading"><h3>Side Tracks</h3><button onClick={()=>setManageTracksOpen(true)}>Manage</button></div>{(()=>{const stats=statsForTrack(homeSideTrack.id);const pct=Math.round(stats.done/Math.max(1,stats.total)*100);const active=state.profile.activeTracks.includes(homeSideTrack.id);const next=stats.next;const todayCount=todaySessions.filter(s=>(s.trackId||'fullstack')===homeSideTrack.id).length;return <article className="side-track-card" key={homeSideTrack.id}><div><b>{homeSideTrack.name}</b><small>{next?`${next.module.name} · ${next.topic.title}`:'All visible topics complete'}{active?'':` · ${state.profile.pausedTracks.includes(homeSideTrack.id)?'Paused · progress preserved':'Not active'}`}</small></div><Progress className="track-progress" aria-label="Track completion" value={pct}/><div className="side-track-stats"><span>{stats.done}/{stats.total} topics · {pct}%</span>{todayCount>0&&<span>{todayCount} session{todayCount>1?'s':''} today</span>}</div></article>})()}</div>
            </div>
          </div>
        </section>}

        {route==='plan'&&<section className="page-stack plan-screen">
          <div className="plan-actions"><div className="plan-view-switch" role="group" aria-label="Plan view"><button type="button" aria-pressed={planView==='week'} className={planView==='week'?'active':''} onClick={()=>switchPlanView('week')}>Weekly</button><button type="button" aria-pressed={planView==='month'} className={planView==='month'?'active':''} onClick={()=>switchPlanView('month')}>Monthly</button></div>{planView==='week'?<div className="week-switcher"><button aria-label="Previous week" onClick={()=>setPlanOffset(x=>x-1)}><ChevronLeft size={17}/></button><span>{fmt(weekDays[0],{month:'short',day:'numeric'})} – {fmt(weekDays[6],{month:'short',day:'numeric'})}</span><button aria-label="Next week" onClick={()=>setPlanOffset(x=>x+1)}><ChevronRight size={17}/></button></div>:<div className="week-switcher"><button aria-label="Previous month" onClick={()=>setPlanMonthOffset(x=>x-1)}><ChevronLeft size={17}/></button><span>{monthLabel}</span><button aria-label="Next month" onClick={()=>setPlanMonthOffset(x=>x+1)}><ChevronRight size={17}/></button></div>}<button className="text-link auto-plan-link" onClick={autoPlanWeek}>Auto-plan preview</button></div>
          {planView==='week'?<div className="day-strip" role="group" aria-label="Choose a day">{weekDays.map(day=>{const ind=dayStatusFor(day);const active=activePlanDay===day;return <button type="button" key={day} className={`${active?'selected':''} ${ind.today?'is-today':''} ${ind.overdue?'overdue':''}`} aria-pressed={active} aria-current={ind.today?'date':undefined} aria-label={ind.ariaLabel} onClick={()=>setSelectedPlanDay(day)}><small>{new Intl.DateTimeFormat(undefined,{weekday:'short'}).format(asDate(day))}</small><b>{fmt(day,{day:'numeric'})}</b>{ind.dot&&<i className={`day-dot ${ind.dot}`} aria-hidden="true"/>}</button>})}</div>:<div className="month-grid" role="group" aria-label={monthLabel}><div className="month-weekdays" aria-hidden="true">{Array.from({length:7},(_,i)=>{const d=asDate(weekStart);d.setDate(d.getDate()+i);return <span key={i}>{new Intl.DateTimeFormat(undefined,{weekday:'short'}).format(d)}</span>})}</div><div className="month-days">{monthCells.map(cell=>{const ind=dayStatusFor(cell.date);const active=activePlanDay===cell.date;return <button type="button" key={cell.date} className={`month-day${cell.other?' other-month':''}${active?' selected':''}${ind.today?' is-today':''} ${ind.overdue?'overdue':''}`} aria-pressed={active} aria-current={ind.today?'date':undefined} aria-label={ind.ariaLabel} onClick={()=>{if(cell.other)setPlanMonthOffset(monthOffsetFor(cell.date));setSelectedPlanDay(cell.date)}}><b>{asDate(cell.date).getDate()}</b>{ind.dot&&<i className={`day-dot ${ind.dot}`} aria-hidden="true"/>}</button>})}</div></div>}
          <div className="plan-day-header"><div><h2>{activePlanDay===todayISO()?'Today':fmt(activePlanDay,{weekday:'long'})}</h2><span>{fmt(activePlanDay,{month:'long',day:'numeric'})}</span></div><b className={activeDayOverloaded?'over':''}>{activeDayMinutes} <small>/ {state.profile.dailyMinutes} min planned</small></b></div>
          {(activeDayOverloaded||activeDayOverlaps>0)&&<div className="day-load-alert" role="status"><div><b>{activeDayOverloaded?`${activeDayMinutes-state.profile.dailyMinutes} min over your daily availability`:'Sessions overlap on this day'}</b><span>{activeDayOverloaded?`${activeDayMinutes} min planned across ${activeDayOpen.length} session${activeDayOpen.length===1?'':'s'}; your limit is ${state.profile.dailyMinutes} min. `:''}{activeDayOverlaps>0?`${activeDayOverlaps} overlapping pair${activeDayOverlaps===1?'':'s'} detected. `:''}{activeDayOverloaded?'Preview moving overflow to the next available days.':'Preview moving a session to the next available day.'}</span></div><button type="button" onClick={openRebalance}><Sparkles size={13}/>Rebalance</button></div>}
          <div className="plan-agenda">{state.sessions.filter(s=>s.date===activePlanDay).sort((a,b)=>timeToMinutes(a.startTime)-timeToMinutes(b.startTime)).map(session=>{const info=session.topicId?topicIdMap.get(session.topicId):session.topicCode?topicMap.get(session.topicCode):undefined;const checks=info?state.subs[info.topic.code]||[]:[];const currentStatus=statusOf(session);const conflicts=sessionConflicts(session.date,session.startTime||'09:00',session.minutes,session.id);return <article className={`plan-session ${currentStatus==='completed'?'completed':''} ${currentStatus==='rescheduled'?'rescheduled':''}`} key={session.id}>
            <div className="plan-session-head"><div className="plan-session-copy"><h3>{info?<button type="button" className="topic-title-link" onClick={()=>openTopicHub(info.topic.id,'plan')}>{info.topic.title}</button>:session.title}</h3></div><div className="plan-session-actions"><button type="button" className={`plan-done ${currentStatus==='completed'?'done':''}`} aria-pressed={currentStatus==='completed'} aria-label={`${currentStatus==='completed'?'Reopen':'Complete'} ${session.title}`} onClick={()=>toggleSession(session)}>{currentStatus==='completed'?<Check size={15}/>:<span/>}</button><DropdownMenu><DropdownMenuTrigger aria-label={`Actions for ${session.title}`} className="mini-menu-trigger"><MoreHorizontal size={16}/></DropdownMenuTrigger><DropdownMenuContent align="end" className="mini-menu">{currentStatus!=='completed'&&<DropdownMenuItem onSelect={()=>markInProgress(session)}><Clock3 size={14}/>Mark in progress</DropdownMenuItem>}<DropdownMenuItem onSelect={()=>toggleSession(session)}>{currentStatus==='completed'?<ArrowUpRight size={14}/>:<Check size={14}/>} {currentStatus==='completed'?'Reopen session':'Mark completed'}</DropdownMenuItem>{currentStatus!=='completed'&&<><DropdownMenuSeparator/><DropdownMenuItem onSelect={()=>prepareReschedule(session,'tomorrow')}><CalendarDays size={14}/>Move to tomorrow…</DropdownMenuItem><DropdownMenuItem onSelect={()=>prepareReschedule(session,'next')}><ArrowRight size={14}/>Move to next available day…</DropdownMenuItem><DropdownMenuItem onSelect={()=>prepareReschedule(session,'custom')}><CalendarDays size={14}/>Choose custom date…</DropdownMenuItem></>}<DropdownMenuSeparator/><DropdownMenuItem onSelect={()=>removeSession(session.id)}><Trash2 size={14}/>Remove · undo available</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div></div>
            {(conflicts.overlaps.length>0||conflicts.loadExceeded)&&<div className="session-conflict" role="status">{conflicts.overlaps.length>0?'Time overlaps another session. ':''}{conflicts.loadExceeded?`Daily load ${conflicts.totalMinutes} min exceeds your ${state.profile.dailyMinutes} min availability.`:''}</div>}
            {info&&<details className="plan-subtopics" open={currentStatus==='inProgress'?true:undefined}><summary><span className="subtopics-label">SUBTOPICS</span><small>{checks.slice(0,info.topic.subtopics.length).filter(Boolean).length}/{info.topic.subtopics.length} complete</small><ChevronDown size={14}/></summary><div className="plan-subtopic-list">{info.topic.subtopics.map((sub,index)=><label key={`${info.topic.id}:subtopic:${index+1}`} data-subtopic-id={`${info.topic.id}:subtopic:${index+1}`} className={checks[index]?'checked':''}><Checkbox checked={Boolean(checks[index])} onCheckedChange={e=>saveSub(info.topic.code,index,e===true)}/><span>{sub}</span></label>)}</div></details>}
            <div className="plan-session-meta"><span className="plan-duration">{fmtDuration(session.minutes)}</span><span className={`status-pill status-${currentStatus}`}>{statusLabel(currentStatus)}</span>{session.rescheduledFrom&&session.rescheduledFrom!==session.date&&<span className="plan-moved"><CalendarDays size={12}/>Moved from {fmt(session.rescheduledFrom,{month:'short',day:'numeric'})}</span>}</div>
            </article>})}{!state.sessions.some(s=>s.date===activePlanDay)&&<Empty className="plan-empty"><CalendarDays size={20}/><b>No sessions planned</b><span>Add a session to get started.</span><Button size="sm" className="primary-button" onClick={()=>{setTaskDate(activePlanDay);setTaskOpen(true);setTaskAttempted(false)}}><Plus size={14}/>Add session</Button></Empty>}</div>
          <Card className="focus-plan-card"><div><span className="focus-mini-label">FOCUS TIMER</span><b>{focusClock}</b></div><button onClick={()=>{if(focusLeft===0)setFocusLeft(25*60);setFocusRunning(x=>!x)}}>{focusRunning?'Pause':'Start'} <ArrowRight size={14}/></button></Card>
        </section>}

        {route==='curriculum'&&<Suspense fallback={<div className="curriculum-loading"><Skeleton className="h-4 w-20"/>Loading syllabus…</div>}><LazyCurriculum phases={phases} search={currSearch} setSearch={setCurrSearch} includeExt={state.profile.includeExt} setIncludeExt={setProgramScope} status={topicStatus} subs={state.subs} onSub={saveSub} onDone={sayDone} onAddNote={openTopicNote} dark={state.theme==='dark'} statusFilter={curriculumFilter} setStatusFilter={setCurriculumFilter} reviewNeeded={state.reviewNeeded} onReview={toggleReview} continueCode={continueTopic?.topic.code} continueTitle={continueTopic?.topic.title||(doneTopics?'All visible topics complete':'Start your first topic')} onContinue={continueCurriculum} onTopicViewed={markTopicViewed} activeTracks={state.profile.activeTracks} trackFilter={trackFilter} setTrackFilter={setTrackFilter} onOpenTopic={id=>openTopicHub(id,'curriculum')}/></Suspense>}

        {route==='progress'&&<section className="page-stack analytics">
          <div className="page-heading progress-heading"><h2>Overview</h2><Popover><PopoverTrigger className="quiet-pill"><CircleHelp size={15}/>How it works</PopoverTrigger><PopoverContent className="popover-card"><PopoverTitle>How progress is counted</PopoverTitle><PopoverDescription>Only completed topics in active tracks count, including extensions when enabled. Paused tracks and logged sessions are shown separately.</PopoverDescription><PopoverPrimitive.Close className="quiet-pill">Understood</PopoverPrimitive.Close></PopoverContent></Popover></div>
          <div className="progress-signals">
            <article className="progress-signal current"><span>Topics completed</span><strong>{Math.round(progress*100)}%</strong><p>{doneTopics} of {overviewTotal} active-track topics completed{excludedTrackCount?` · ${excludedTrackCount} paused or inactive track${excludedTrackCount===1?'':'s'} excluded`:''}</p><div className="phase-meter" role="progressbar" aria-label="Overall progress across active tracks" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress*100)}><i style={{width:`${progress*100}%`}}/></div></article>
            <article className="progress-signal pace"><span>Study pace</span><strong>{paceRatio===null?'No sessions yet':paceRatio>=1.05?'Ahead':paceRatio>=.85?'On Track':'Behind'}</strong><p>{paceRatio===null?'Complete a scheduled session to see your pace.':`${Math.round(paceRatio*100)}% pace · ${recentCompleted.length} of ${recentDue.length} sessions completed in the last 7 days.`}</p></article>
            <article className="progress-signal forecast"><span>Estimated finish</span><strong>{projectedDate?fmt(projectedDate,{month:'short',day:'numeric',year:'numeric'}):'Not enough data'}</strong><p>{projectedDate?`Estimate based on ${observedDays} days with schedule data and your recorded completion rate. Not guaranteed.`:'Requires 5 days of schedule history and recorded progress.'}</p></article>
          </div>
          <section className="weekly-insights"><div className="section-heading"><div><h2>Weekly insights</h2><p>Last 7 days · pace excludes rest days.</p></div></div><div className="insight-grid"><div><span>Planned / completed</span><b>{recentDue.length} / {recentCompleted.length}</b><small>sessions in the last 7 days</small></div><div><span>Study days / planned</span><b>{studyDaysHit} / {studyDaysPlanned}</b><small>available days with a completed session</small></div><div><span>Planned / focused</span><b>{weeklyPlannedHours.toFixed(1)} / {weeklyHours.toFixed(1)} h</b><small>planned time / timer-recorded focus</small></div></div></section>
          {missedSessions.length>0&&<div className="recovery-suggestion"><span className="behind-mark"><Sparkles size={16}/></span><div><b>Recovery suggestion</b><small>Redistribute {missedSessions.length} pending session{missedSessions.length===1?'':'s'} across your available study days. Nothing will move until you preview and confirm.</small></div><button onClick={jumpToMissed}>Review sessions <ArrowRight size={14}/></button></div>}
          <dl className="progress-facts">
            <div><dt>Active tracks</dt><dd>{activeTrackSet.size} · {overviewPhases.length} phases</dd></div>
            <div><dt>Total logged</dt><dd>{Math.round(loggedHours)}h · {completedSessions.length} sessions</dd></div>
            <div><dt>Target date</dt><dd>{fmt(state.profile.targetDate,{month:'short',day:'numeric',year:'numeric'})} <small>{state.profile.targetOptional?'Suggested':'Personal'}</small></dd></div>
          </dl>
          <section className="section-block track-progress-section"><div className="section-heading"><div><h2>Track progress</h2></div></div><div className="track-progress-list">{trackCatalog.map(t=>{const stats=statsForTrack(t.id);const pct=Math.round(stats.done/Math.max(1,stats.total)*100);return <article key={t.id}><div><span className="track-type-tag">{t.type}</span><b>{t.name}</b><small>{pct}% · {stats.done}/{stats.total} topics · {state.profile.pausedTracks.includes(t.id)?'Paused':state.profile.activeTracks.includes(t.id)?'Active':'Not selected'}</small></div><Progress className="track-progress" aria-label="Track completion" value={pct}/>{stats.next&&<button onClick={()=>openTopicHub(stats.next!.topic.id,'progress')}>Continue <ArrowRight size={13}/></button>}</article>})}</div></section>
          <section className="section-block phase-progress-section"><div className="section-heading"><div><h2>Phase-by-phase</h2></div><span className="quiet-pill">{overviewPhases.length} phases · {totalHours} hours</span></div><div className="phase-progress-list">{overviewPhases.map(p=>{const [done,total]=phaseProgress(p);const pct=total?done/total:0;return <div className="phase-progress-row" key={p.num}><div className="phase-progress-label"><span className="phase-number">{String(p.num).padStart(2,'0')}</span><div><b>{p.name}</b><small>Weeks {p.weeks[0]}–{p.weeks[1]} · {p.hours} hours</small></div></div><div className="phase-meter-wrap"><div className="phase-meter"><i style={{width:`${pct*100}%`}}/></div><span>{done}/{total}</span></div></div>})}</div></section>
          <div className="content-grid"><section className="section-block"><div className="section-heading"><div><h2>Recent activity</h2></div></div><div className="surface-card task-list">{completedSessions.length?completedSessions.slice(0,6).map(s=><SessionRow key={s.id} session={s} onToggle={toggleSession} onRemove={removeSession}/>):<div className="empty-inline">Your completed sessions will show up here.</div>}</div></section><section className="section-block"><div className="section-heading"><div><h2>Next review</h2><p>Topics and subtopics you marked for revision.</p></div><button type="button" className="quiet-pill review-filter-link" onClick={()=>{setCurriculumFilter('review');setRoute('curriculum')}}>Open review filter</button></div><div className="surface-card review-card">{reviewQueue.slice(0,6).map(item=><button className="review-row" key={item.key} onClick={item.open}><span className="review-icon">{item.kind==='topic'?<ListChecks size={16}/>:<CheckCircle2 size={16}/>}</span><span><b>{item.title}</b><small>{item.meta}</small></span><ArrowRight size={15}/></button>)}{!reviewQueue.length&&<div className="empty-inline">Mark topics or subtopics for review to build your revision queue.</div>}</div></section></div>
        </section>}

        {route==='notes'&&<section className="page-stack notes-screen"><div className="page-heading notes-heading"><div className="notes-heading-copy"><div className="notes-view-tabs" role="tablist" aria-label="Notes view"><button type="button" role="tab" aria-selected={notesView==='all'} className={notesView==='all'?'active':''} onClick={()=>setNotesView('all')}>All notes{state.notes.length ? ` (${state.notes.length})` : ''}</button><button type="button" role="tab" aria-selected={notesView==='browse'} className={notesView==='browse'?'active':''} onClick={()=>setNotesView('browse')}>By topic</button></div></div>{state.notes.length>0&&<Button className="primary-button note-new-button" onClick={openNewNote}><Plus size={17}/>New note</Button>}</div>
          {notesView==='all'?<>{state.notes.length>0&&<><div className="note-toolbar"><SearchField className="note-search" placeholder="Search your notes…" aria-label="Search notes" value={query} onChange={setQuery}/><button type="button" className={`note-filter-toggle ${noteFiltersOpen?'active':''}`} aria-expanded={noteFiltersOpen} aria-controls="note-filter-panel" onClick={()=>setNoteFiltersOpen(v=>!v)}><SlidersHorizontal size={15}/>Filters{noteFilterCount>0&&<span className="note-filter-count">{noteFilterCount}</span>}<ChevronDown size={14}/></button></div><div id="note-filter-panel" className={`note-filter-panel ${noteFiltersOpen?'open':''}`}><label>Track<NativeSelect aria-label="Filter notes by track" value={noteTrackFilter} onChange={e=>setNoteTrackFilter(e.target.value)}><option value="all">All tracks</option><option value="personal">Personal only</option>{trackCatalog.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</NativeSelect></label><label>Topic<NativeSelect aria-label="Filter notes by topic" value={noteTopicFilter} onChange={e=>setNoteTopicFilter(e.target.value)}><option value="all">All topics</option><option value="personal">Personal notes</option>{allTopics.map(x=><option key={x.topic.id} value={x.topic.id}>{x.topic.code} · {x.topic.title}</option>)}</NativeSelect></label><label>Created<NativeSelect aria-label="Filter notes by date" value={noteDateFilter} onChange={e=>setNoteDateFilter(e.target.value as typeof noteDateFilter)}><option value="all">Any time</option><option value="week">Last 7 days</option><option value="month">Last 30 days</option></NativeSelect></label><label>Type<NativeSelect aria-label="Filter notes by type" value={noteTypeFilter} onChange={e=>setNoteTypeFilter(e.target.value as typeof noteTypeFilter)}><option value="all">All types</option><option value="topic">Topic-linked</option><option value="personal">Personal</option></NativeSelect></label><label>Sort<NativeSelect aria-label="Sort notes" value={noteSort} onChange={e=>setNoteSort(e.target.value as typeof noteSort)}><option value="updated">Recently updated</option><option value="created">Recently created</option></NativeSelect></label></div>{noteFilterCount>0&&<div className="note-active-filters" aria-label="Active filters">{noteFilterChips.map(chip=><button type="button" key={chip.key} className="note-filter-chip" onClick={()=>clearNoteFilter(chip.key)} aria-label={`Remove filter: ${chip.label}`}><span>{chip.label}</span><X size={12}/></button>)}<button type="button" className="note-clear-filters" onClick={clearNoteFilters}>Clear all</button></div>}</>}<div className="notes-grid">{filteredNotes.map(n=>{const linked=n.topicId?topicIdMap.get(n.topicId):undefined;return <article className={`note-card ${linked?'note-linked':'note-personal'}`} key={n.id}><div className="note-top"><span className={`note-mark ${linked?'linked':'personal'}`}>{linked?<BookOpen size={16}/>:<NotebookPen size={16}/>}</span><span className="note-type-label">{linked?'TOPIC NOTE':'PERSONAL NOTE'}</span><DropdownMenu><DropdownMenuTrigger aria-label={`Actions for ${n.title}`} className="mini-menu-trigger"><MoreHorizontal size={17}/></DropdownMenuTrigger><DropdownMenuContent align="end" className="mini-menu"><DropdownMenuItem onSelect={()=>{setEditingNoteId(n.id);setNoteTitle(n.title);setNoteBody(n.body);setNoteTopic(linked?.topic.code||'');setNoteSubtopic(n.subtopicId||'');setNoteAttempted(false);setNoteOpen(true)}}><NotebookPen size={14}/>Edit note</DropdownMenuItem><DropdownMenuItem onSelect={()=>removeNote(n.id)}><Trash2 size={14}/>Delete note · undo available</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div><h3>{n.title}</h3><p>{n.body}</p><div className="note-footer"><span>{linked?<button className="note-topic-link" onClick={()=>openTopicHub(linked.topic.id,'notes')}>{trackName(linked.trackId)} · {linked.topic.code} · {linked.topic.title}</button>:'Personal note'}</span><small>{new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric'}).format(new Date(n.updatedAt))}</small></div>{n.subtopicId&&linked&&<small className="note-subtopic-label">{linked.topic.subtopics[Number(n.subtopicId.split(':').pop())-1]||'Subtopic note'}</small>}</article>})}{!state.notes.length&&<Empty className="empty-state notes-empty"><div className="empty-icon"><FolderOpen size={20}/></div><b>No notes yet</b><span>Write a personal note or link it to a topic.</span><Button className="primary-button" onClick={openNewNote}><Plus size={15}/>Create note</Button></Empty>}{state.notes.length>0&&!filteredNotes.length&&<div className="empty-state notes-empty note-no-results"><div className="empty-icon"><Search size={20}/></div><b>{query.trim()?`No notes match “${query.trim()}”`:'No notes match these filters'}</b><span>Try a different search or clear the active filters to see all {state.notes.length} note{state.notes.length===1?'':'s'}.</span>{(query.trim()||noteFilterCount>0)&&<button type="button" className="quiet-pill note-clear-empty" onClick={()=>{setQuery('');clearNoteFilters()}}>Clear search &amp; filters</button>}</div>}</div></>:<div className="notes-browse-tree">{noteBrowseGroups.map(group=><details className="notes-browse-track" key={group.track.id}><summary><span className="track-type-tag">{group.track.type}</span><b>{group.track.name}</b><small>{group.modules.reduce((n,m)=>n+m.topics.length,0)} topics with notes</small><ChevronDown size={15}/></summary>{group.modules.map(({phase,module,topics})=><details className="notes-browse-module" key={module.id}><summary><span>{phase.name} · {module.name}</span><small>{topics.length} topics</small><ChevronDown size={14}/></summary>{topics.map(({topic,notes})=><article className="notes-browse-topic" key={topic.id}><button onClick={()=>openTopicHub(topic.id,'notes')}><span><b>{topic.code} · {topic.title}</b><small>{notes.length} note{notes.length===1?'':'s'} · {notes.filter(n=>n.subtopicId).length} subtopic-linked</small></span><ArrowRight size={14}/></button>{notes.filter(n=>n.subtopicId).map(n=><button className="notes-browse-subtopic" key={n.id} onClick={()=>openTopicHub(topic.id,'notes')}>↳ {topic.subtopics[Number(n.subtopicId!.split(':').pop())-1]||n.title}</button>)}</article>)}</details>)}</details>)}{!noteBrowseGroups.length&&<div className="hub-empty"><NotebookPen size={22}/><b>No topic-linked notes yet</b><span>Personal notes remain available in All Notes.</span></div>}</div>}</section>}

        {route==='settings'&&<section className="page-stack settings-page"><div className="settings-sections">
          <section className="setting-panel profile-card" aria-label="Profile summary"><div className="profile-avatar" aria-hidden="true">{profileInitials?<span>{profileInitials}</span>:<UserRound size={22}/>}</div><div className="profile-identity"><h2>{displayName||'Your profile'}</h2><p>{entryMethodLabel} · Learning since {fmt(state.profile.startDate,{month:'short',day:'numeric',year:'numeric'})}</p></div></section>
          <section className="setting-panel"><div className="setting-head"><span className="setting-icon"><UserRound size={17}/></span><div><h2>Account</h2></div></div><label className="field-label" htmlFor="profileName">Display name</label><Input id="profileName" value={state.profile.name} onChange={e=>update(s=>({...s,profile:{...s.profile,name:e.target.value.slice(0,48)}}))} placeholder="What should we call you?" aria-label="Display name" className="w-full"/><div className="account-method-row"><span><small>SIGN-IN METHOD</small><b>{state.profile.entryMethod==='demo'?'Local-only demo':state.profile.entryMethod==='signin'?'Sign-in demo':'Sign-up demo'}</b></span><div className="account-method-actions"><button onClick={()=>{setAuthMode('learner');setAuthOpen(true)}}>Sign-in options <ArrowRight size={14}/></button><button onClick={()=>{setAuthMode('admin');setAuthOpen(true)}}>Admin access <ArrowRight size={14}/></button></div></div><p className="privacy-note">Demo only. Your data stays in this browser.</p></section>
          <section className="setting-panel track-management-panel"><div className="setting-head"><span className="setting-icon"><GraduationCap size={17}/></span><div><h2>Learning preferences</h2><p>Active tracks and relative plan allocation. The Main Track takes priority by default. Pausing keeps your progress.</p></div></div><div className="track-settings-list">{trackCatalog.map(t=>{const active=state.profile.activeTracks.includes(t.id);return <article key={t.id}><div className="track-setting-top"><div><b>{t.name}</b><small>{t.type}{t.id==='fullstack'?' · required priority':''} · {statsForTrack(t.id).done}/{statsForTrack(t.id).total} topics complete</small></div><button disabled={t.id==='fullstack'} aria-pressed={active} className={active?'track-switch active':'track-switch'} onClick={()=>setTrackActive(t.id,!active)}>{t.id==='fullstack'?'Always active':active?'Pause':'Resume'}</button></div><label className="track-allocation">Relative plan allocation <b>{state.profile.trackAllocation[t.id]||0}%</b><input aria-label={`${t.name} plan allocation`} type="range" min="0" max="80" step="5" value={state.profile.trackAllocation[t.id]||0} onChange={e=>update(s=>({...s,profile:{...s.profile,trackAllocation:{...s.profile.trackAllocation,[t.id]:Number(e.target.value)}}}))} disabled={!active}/></label></article>})}</div></section>
          <section className="setting-panel"><div className="setting-head"><span className="setting-icon"><CalendarDays size={17}/></span><div><h2>Study preferences</h2><p>Hours, availability and program dates for your plan.</p></div></div><label className="field-label" htmlFor="dailyHours">Daily study hours <b>{(state.profile.dailyMinutes/60).toFixed(1)} h</b></label><input id="dailyHours" className="range-input" type="range" min="30" max="480" step="30" value={state.profile.dailyMinutes} onChange={e=>update(s=>({...s,profile:{...s.profile,dailyMinutes:Number(e.target.value)}}))}/><div className="range-ends"><span>30 min</span><span>8 hours</span></div><div className="setting-divider"/><div className="setting-row-title"><b>Available study days</b><small>Auto-plan skips days you leave off.</small></div><div className="available-days-grid">{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((day,index)=><button key={day} className={state.profile.availableDays.includes(index)?'selected':''} aria-pressed={state.profile.availableDays.includes(index)} onClick={()=>setAvailableDay(index)}>{day}</button>)}</div><div className="setting-divider"/><div className="learning-date-grid"><label className="field-label" htmlFor="programStart">Start date<Input id="programStart" className="native-select" type="date" value={state.profile.startDate} onChange={e=>updateStartDate(e.target.value||todayISO())}/></label><label className="field-label" htmlFor="programTarget">Target completion <span className="optional">Optional</span><Input id="programTarget" className="native-select" type="date" min={state.profile.startDate} value={state.profile.targetOptional?'':state.profile.targetDate} onChange={e=>updateTargetDate(e.target.value)}/></label></div><div className="timeline-result"><span>{state.profile.targetOptional?'Suggested program target':'Your chosen target'}</span><b>{fmt(state.profile.targetDate,{month:'long',day:'numeric',year:'numeric'})} · {state.profile.includeExt?'52 weeks':'39 weeks'}</b></div><div className="setting-divider"/><div className="setting-row"><div><b>Optional extensions</b></div><Switch checked={state.profile.includeExt} onCheckedChange={setProgramScope} aria-label="Include optional curriculum extensions" /></div></section>
          <section className="setting-panel"><div className="setting-head"><span className="setting-icon"><Sun size={17}/></span><div><h2>Appearance & accessibility</h2><p>Motion follows your device settings.</p></div></div><div role="group" className="theme-choice"><Button aria-pressed={state.theme==='light'} onClick={()=>changeTheme('light')}><Sun size={15}/> Light</Button><Button aria-pressed={state.theme==='dark'} onClick={()=>changeTheme('dark')}><Moon size={15}/> Charcoal</Button></div></section>
          <section className="setting-panel backup-panel"><div className="setting-head"><span className="setting-icon"><Download size={17}/></span><div><h2>Data & storage</h2><p>Your learning data is stored only in this browser.</p></div></div><div className="backup-actions"><Button variant="outline" onClick={exportData}><Download size={15}/>Export JSON backup</Button><label className="import-button"><ArrowDown size={15}/> Import backup<input type="file" accept="application/json,.json" onChange={e=>importData(e.target.files?.[0])}/></label></div><p className="privacy-note">Backups include notes, schedule, progress and links. Save PDFs separately before switching devices. Demo sign-in doesn’t sync data.</p></section>
          <section className="setting-panel danger-panel"><div className="setting-head"><span className="setting-icon"><Trash2 size={17}/></span><div><h2>Danger Zone</h2><p>Review changes before confirming.</p></div></div><div className="danger-actions"><div><b>Reset learning progress</b><small>Clear completion, review markers, self-assessments and completed sessions. Keep notes and preferences.</small><button className="danger-outline" onClick={()=>setResetMode('progress')}>Review progress reset</button></div><div><b>Reset entire workspace</b><small>Clear local profile, plan, notes, progress and onboarding setup.</small><button className="danger-outline destructive" onClick={()=>setResetMode('workspace')}>Review workspace reset</button></div></div></section>
          <section className="setting-panel about-panel"><div className="setting-head"><span className="setting-icon"><Info size={17}/></span><div><h2>About</h2></div></div><div className="about-rows"><div><b>Zero to Job Ready</b><small>Local learning workspace</small></div><div><b>Version</b><small>{appVersion.version}</small></div><div><b>Storage</b><small>Local-only. Your data stays in this browser.</small></div></div></section>
        </div></section>}
      </main>
    {undoInfo&&<div className="undo-banner" role="status"><span>{undoInfo.message} · Undo available for 8 seconds</span><button onClick={undoLastAction}>Undo</button></div>}
      <nav className="mobile-nav" aria-label="Primary navigation"><span className="mobile-nav-pill" aria-hidden="true" style={{transform:`translateX(${Math.max(0,navItems.findIndex(([id])=>id===route))*100}%)`,opacity:navItems.some(([id])=>id===route)?1:0}}/>{navItems.map(([id,label,Icon])=><button key={id} aria-current={route===id?'page':undefined} className={route===id?'active':''} onClick={()=>setRoute(id)}><Icon size={18}/><span>{label}</span></button>)}</nav>
    </div>
    <Dialog open={autoPlanOpen} onOpenChange={setAutoPlanOpen}><DialogContent className="app-dialog action-preview-dialog"><div className="dialog-eyebrow">AUTO-PLAN PREVIEW</div><DialogTitle>Review before adding</DialogTitle><DialogDescription>{pendingAutoPlan.length} proposed study sessions. Nothing has been saved yet.</DialogDescription><div className="first-week-preview">{pendingAutoPlan.map(session=><article key={session.id}><div className="preview-day"><b>{fmt(session.date,{weekday:'short'})}</b><small>{fmt(session.date,{month:'short',day:'numeric'})}</small></div><div><strong>{session.title.replace('Study · ','')}</strong><small>{trackName(session.trackId)} · {session.startTime} · {session.minutes} min</small></div></article>)}</div><p className="local-only-note">Completed sessions and existing sessions are preserved. Confirming only adds these new blocks.</p><div className="dialog-actions"><DialogClose className="secondary-dialog-button">Cancel</DialogClose><button className="onboarding-next" onClick={confirmAutoPlan}>Confirm and add {pendingAutoPlan.length} <Check size={15}/></button></div></DialogContent></Dialog>
    <Dialog open={rescheduleOpen} onOpenChange={setRescheduleOpen}><DialogContent className="app-dialog reschedule-dialog"><div className="dialog-eyebrow">RESCHEDULE PREVIEW</div><DialogTitle>Review the new date</DialogTitle><DialogDescription>{rescheduleTarget?`“${rescheduleTarget.title}” will move from ${fmt(rescheduleTarget.date,{weekday:'short',month:'short',day:'numeric'})}.`:''}</DialogDescription><div className="reschedule-quick-actions"><button onClick={()=>{const d=asDate(todayISO());d.setDate(d.getDate()+1);setRescheduleDate(isoDate(d));setRescheduleOverride(false)}}>Tomorrow</button><button onClick={()=>{if(rescheduleTarget)setRescheduleDate(findNextAvailable(rescheduleTarget.date));setRescheduleOverride(false)}}>Next available</button></div><label className="field-label" htmlFor="rescheduleDate">Custom date</label><Input id="rescheduleDate" className="native-select" type="date" min={todayISO()} value={rescheduleDate} onChange={e=>{setRescheduleDate(e.target.value);setRescheduleOverride(false)}}/><div className="reschedule-preview-card"><span>New schedule</span><b>{fmt(rescheduleDate,{weekday:'long',month:'long',day:'numeric'})}</b><small>{rescheduleTarget?.startTime||'09:00'} · {rescheduleTarget?.minutes||0} min</small></div>{(rescheduleConflicts.overlaps.length>0||rescheduleConflicts.loadExceeded)&&<div className="session-conflict" role="alert">{rescheduleConflicts.overlaps.length>0?'This time overlaps another session. ':''}{rescheduleConflicts.loadExceeded?`Daily workload would be ${rescheduleConflicts.totalMinutes} minutes, over your ${state.profile.dailyMinutes}-minute target.`:''}<label><Checkbox checked={rescheduleOverride} onCheckedChange={e=>setRescheduleOverride(e===true)}/> I understand; save this conflict.</label></div>}<div className="dialog-actions"><DialogClose className="secondary-dialog-button">Cancel</DialogClose><button className="onboarding-next" onClick={confirmReschedule} disabled={(rescheduleConflicts.overlaps.length>0||rescheduleConflicts.loadExceeded)&&!rescheduleOverride}>Confirm reschedule <Check size={15}/></button></div></DialogContent></Dialog>
    <Dialog open={rebalanceOpen} onOpenChange={open=>{setRebalanceOpen(open);if(!open)setRebalanceMoves([])}}><DialogContent className="app-dialog rebalance-dialog"><div className="dialog-eyebrow">REBALANCE PREVIEW</div><DialogTitle>Review the day’s workload</DialogTitle><DialogDescription>{fmt(activePlanDay,{weekday:'long',month:'long',day:'numeric'})} has {activeDayMinutes} min planned against {state.profile.dailyMinutes} min available{activeDayOverlaps>0?`, with ${activeDayOverlaps} overlapping session${activeDayOverlaps===1?'':'s'}`:''}. Nothing moves until you confirm.</DialogDescription>{rebalanceMoves.length?<div className="first-week-preview rebalance-list">{rebalanceMoves.map(m=><article key={m.id}><div className="preview-day"><b>{fmt(m.to,{weekday:'short'})}</b><small>{fmt(m.to,{month:'short',day:'numeric'})}</small></div><div><strong>{m.title.replace(/^Study · /,'')}</strong><small>{fmt(m.from,{month:'short',day:'numeric'})} → {fmt(m.to,{month:'short',day:'numeric'})} · {m.startTime} · {state.sessions.find(s=>s.id===m.id)?.minutes||0} min</small></div></article>)}</div>:<div className="empty-inline">No free capacity was found in the next 60 days. Reduce a session or add an available study day in Settings.</div>}<p className="local-only-note">Moved sessions are marked as rescheduled. Completed sessions and other days stay untouched. Undo is available for 8 seconds after confirming.</p><div className="dialog-actions"><DialogClose className="secondary-dialog-button">Cancel</DialogClose><button className="onboarding-next" onClick={confirmRebalance} disabled={!rebalanceMoves.length}>Confirm rebalance {rebalanceMoves.length>0?`(${rebalanceMoves.length})`:''} <Check size={15}/></button></div></DialogContent></Dialog>
    <Dialog open={taskOpen} onOpenChange={open=>{setTaskOpen(open);if(!open){setTaskAttempted(false);setTaskConflictOverride(false)}}}><DialogContent className="app-dialog session-dialog"><DialogTitle>Add a study session</DialogTitle><DialogDescription className="sr-only">Choose a topic, date, start time, and duration.</DialogDescription><div className="dialog-form"><label className="field-label title-field-label" htmlFor="sessionTitle">Session title <span className="required-mark">Required</span></label><Input id="sessionTitle" autoFocus placeholder="e.g. Review JavaScript closures" value={taskTitle} onChange={e=>setTaskTitle(e.target.value)} aria-label="Session title" className="w-full title-field"/>{taskAttempted&&!taskTitle.trim()&&<small className="inline-error" role="alert">Add a session title before saving.</small>}<label className="field-label" htmlFor="sessionTopic">Connect a topic <span className="optional">Optional</span></label><NativeSelect id="sessionTopic" className="native-select" value={taskTopic} onChange={e=>setTaskTopic(e.target.value)}><option value="">Independent study</option>{allTopics.map(x=><option key={x.topic.id} value={x.topic.code}>{x.topic.code} · {x.topic.title}</option>)}</NativeSelect><div className="date-time-group"><label className="field-label" htmlFor="sessionDate">Date <span className="required-mark">Required</span><Input id="sessionDate" className="native-select" type="date" value={taskDate} onChange={e=>{setTaskDate(e.target.value);setTaskConflictOverride(false)}} required/></label><label className="field-label" htmlFor="sessionTime">Start time <span className="required-mark">Required</span><Input id="sessionTime" className="native-select time-input" type="time" value={taskTime} onChange={e=>{setTaskTime(e.target.value);setTaskConflictOverride(false)}} required/></label></div>{taskAttempted&&(!taskDate||!taskTime)&&<small className="inline-error" role="alert">Choose both a date and a start time.</small>}<label className="field-label">Duration <span className="minutes-hint">{taskMinutes} min</span></label><input className="range-input" type="range" min="15" max="240" step="15" value={taskMinutes} onChange={e=>setTaskMinutes(Number(e.target.value))}/>{taskAttempted&&(taskConflicts.overlaps.length>0||taskConflicts.loadExceeded)&&<div className="dialog-conflict" role="alert">{taskConflicts.overlaps.length>0&&<span>Overlaps {taskConflicts.overlaps.length} existing session{taskConflicts.overlaps.length===1?'':'s'}.</span>}{taskConflicts.loadExceeded&&<span>Total daily workload is {taskConflicts.totalMinutes} minutes; your availability is {state.profile.dailyMinutes} minutes.</span>}<label><Checkbox checked={taskConflictOverride} onCheckedChange={e=>setTaskConflictOverride(e===true)}/> I reviewed this conflict; save anyway.</label></div>}</div><div className="dialog-actions"><DialogClose className="secondary-dialog-button">Cancel</DialogClose><ActionButton className="black-action" onAction={async()=>{setTaskAttempted(true);if(!taskTitle.trim())throw new Error('Add a session title');if(!taskDate||!taskTime)throw new Error('Choose a date and start time');if((taskConflicts.overlaps.length||taskConflicts.loadExceeded)&&!taskConflictOverride)throw new Error('Review the schedule conflict or confirm save anyway');createTask()}} onActionError={()=>toast.error(!taskTitle.trim()?'Add a session title before saving.':'Review the conflict and explicitly confirm to save anyway.')} pendingLabel="Adding…">Add to plan<ArrowRight size={15}/></ActionButton></div></DialogContent></Dialog>
    <Dialog open={noteOpen} onOpenChange={open=>{setNoteOpen(open);if(!open)setNoteAttempted(false)}}><DialogContent className="app-dialog note-dialog"><DialogTitle>{editingNoteId?'Edit note':noteTitle&&noteTopic?'Add a note for this topic':'Create a note'}</DialogTitle><DialogDescription className="sr-only">Capture an insight from your study session.</DialogDescription><div className="dialog-form"><NoteEditorFields title={noteTitle} body={noteBody} onTitle={setNoteTitle} onBody={setNoteBody} titleId="noteTitle" bodyId="noteBody" titlePlaceholder="A short, memorable title" bodyPlaceholder="Write your insight, question, or summary…" autoFocus required invalidTitle={noteAttempted&&!noteTitle.trim()} invalidBody={noteAttempted&&!noteBody.trim()}/><label className="field-label" htmlFor="noteTopic">Attach a curriculum topic <span className="optional">Optional</span></label><NativeSelect id="noteTopic" className="native-select" value={noteTopic} onChange={e=>setNoteTopic(e.target.value)}><option value="">No topic attached</option>{allTopics.map(x=><option key={x.topic.id} value={x.topic.code}>{x.topic.code} · {x.topic.title}</option>)}</NativeSelect>{noteTopic&&topicMap.get(noteTopic)&&<><label className="field-label" htmlFor="noteSubtopic">Subtopic <span className="optional">Optional</span></label><NativeSelect id="noteSubtopic" className="native-select" value={noteSubtopic} onChange={e=>setNoteSubtopic(e.target.value)}><option value="">Whole topic</option>{topicMap.get(noteTopic)!.topic.subtopics.map((sub,index)=><option key={topicMap.get(noteTopic)!.topic.subtopicIds?.[index]||`${topicMap.get(noteTopic)!.topic.id}:subtopic:${index+1}`} value={topicMap.get(noteTopic)!.topic.subtopicIds?.[index]||`${topicMap.get(noteTopic)!.topic.id}:subtopic:${index+1}`}>{sub}</option>)}</NativeSelect></>}</div><div className="dialog-actions"><DialogClose className="secondary-dialog-button">Cancel</DialogClose><ActionButton className="black-action" onAction={async()=>{setNoteAttempted(true);if(!noteTitle.trim()||!noteBody.trim())throw new Error('Note fields are required');saveNote()}} onActionError={()=>toast.error('Complete the required note fields before saving.')} pendingLabel="Saving…">{editingNoteId?'Save changes':'Save note'}</ActionButton></div></DialogContent></Dialog>
    <Dialog open={authOpen} onOpenChange={setAuthOpen}><DialogContent showCloseButton={false} className="app-dialog auth-dialog"><div className="auth-dialog-head"><span className="auth-mark">{authMode==='admin'?<ShieldCheck size={20}/>:<GraduationCap size={20}/>}</span><DialogClose className="auth-close" aria-label="Close sign in"><X size={17}/></DialogClose></div><div className="dialog-eyebrow">{authMode==='admin'?'Admin demo':'Local demo'}</div><DialogTitle>{authMode==='admin'?'Admin sign in':'Sign in'}</DialogTitle><DialogDescription>{authMode==='admin'?'Demo only. Admin access is not connected.':'Choose a demo sign-in method.'}</DialogDescription><div className="auth-mode-row"><button type="button" className={authMode==='learner'?'selected':''} onClick={()=>setAuthMode('learner')}>Learner</button><button type="button" className={authMode==='admin'?'selected':''} onClick={()=>setAuthMode('admin')}>Admin</button></div>{authMode==='learner'?<div className="auth-providers"><Button variant="outline" className="auth-provider" onClick={()=>toast.info('Demo only — Google authentication is not connected.')}><span className="google-g">G</span>Sign in with Google</Button><Button variant="outline" className="auth-provider" onClick={()=>toast.info('Demo only — GitHub authentication is not connected.')}><Github size={17}/>Sign in with GitHub</Button><p className="auth-demo-note">Provider sign-in is a demo UI. Authentication is not connected.</p></div>:<form className="auth-form" onSubmit={e=>{e.preventDefault();toast.info('Admin authentication is not connected in this demo.')}}><label className="field-label" htmlFor="adminEmail">Admin email</label><Input id="adminEmail" type="email" autoComplete="username" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} placeholder="you@company.com" aria-label="Admin email" className="w-full"/><label className="field-label" htmlFor="adminPassword">Password</label><Input id="adminPassword" type="password" autoComplete="current-password" value={authPassword} onChange={e=>setAuthPassword(e.target.value)} placeholder="Enter password" aria-label="Admin password" className="w-full"/><button className="auth-submit" type="submit">Continue as admin <ArrowRight size={15}/></button><p className="auth-demo-note">Do not enter a real password.</p></form>}</DialogContent></Dialog>
    <AlertDialog open={resetMode!==null} onOpenChange={open=>{if(!open)setResetMode(null)}}><AlertDialogContent className="app-dialog reset-confirm-dialog"><div className="dialog-eyebrow">DANGER ZONE · REVIEW</div><AlertDialogTitle>{resetMode==='progress'?'Reset learning progress?':'Reset entire workspace?'}</AlertDialogTitle><AlertDialogDescription>This action cannot be undone. Review the exact items before confirming.</AlertDialogDescription>{resetMode==='progress'?<ul className="reset-list"><li>Will clear: topic completion, subtopic checks, topic/subtopic review markers, topic self-assessments, last-viewed topic and subtopic, and completed study sessions.</li><li>Will keep: notes, profile, preferences and all incomplete scheduled sessions.</li></ul>:<ul className="reset-list"><li>Will clear: local profile, all sessions, notes, resource links and locally stored PDF files, syllabus progress, review markers, self-assessments, track settings, theme choice and onboarding setup.</li><li>This is local-only data. Export a backup first if you may need it later.</li></ul>}<div className="dialog-actions"><AlertDialogCancel className="secondary-dialog-button">Keep my data</AlertDialogCancel><button className="danger-confirm" onClick={resetMode==='progress'?resetLearningProgress:resetEntireWorkspace}>Confirm {resetMode==='progress'?'progress':'workspace'} reset</button></div></AlertDialogContent></AlertDialog>
    <Dialog open={searchOpen} onOpenChange={setSearchOpen}><DialogContent className="app-dialog search-dialog"><DialogTitle>Search</DialogTitle><DialogDescription className="sr-only">Topics, sessions and notes</DialogDescription><Suspense fallback={<Skeleton className="search-skeleton"/>}><Palette label="Search workspace">
      <CommandInput placeholder="Search your workspace…"/>
      <CommandList><CommandEmpty>No matches</CommandEmpty>
       {searchLayers.map(layer=><CommandGroup key={layer.value} heading={layer.label}>
        {layer.items.map(item=><CommandItem key={item.value} value={`${layer.value} ${item.value} ${item.label} ${item.description}`} onSelect={()=>{searchAction(item,layer);setSearchOpen(false)}}>
          {layer.icon}<span className="search-dialog-item">{item.label}<small>{item.description}</small></span>
        </CommandItem>)}
       </CommandGroup>)}
      </CommandList>
    </Palette></Suspense></DialogContent></Dialog>
    <Dialog open={manageTracksOpen} onOpenChange={setManageTracksOpen}><DialogContent className="app-dialog manage-tracks-dialog"><DialogTitle>Side Tracks</DialogTitle><DialogDescription className="sr-only">Choose which Side Track appears on Home, and explore each track’s modules and topics.</DialogDescription><div className="manage-track-list">{sideTracks.map(t=>{const stats=statsForTrack(t.id);const active=state.profile.activeTracks.includes(t.id);const selected=t.id===homeSideTrack.id;const phaseNames=[...new Set(stats.list.map(r=>r.phase.name))];return <article className={`manage-track ${selected?'selected':''}`} key={t.id}><div className="manage-track-head"><div className="manage-track-copy"><b>{t.name}</b><small>{stats.done}/{stats.total} topics · {active?'Active':state.profile.pausedTracks.includes(t.id)?'Paused · progress preserved':'Not active'}</small></div><button type="button" className={`manage-focus ${selected?'is-selected':''}`} aria-pressed={selected} onClick={()=>update(s=>({...s,profile:{...s.profile,homeSideTrack:t.id}}))}>{selected?<><Check size={13}/>On Home</>:'Show on Home'}</button></div><details className="manage-track-details"><summary>Modules and topics<ChevronDown size={14}/></summary><div className="manage-phase-list">{phaseNames.map(pn=>{const rows=stats.list.filter(r=>r.phase.name===pn);const modNames=[...new Set(rows.map(r=>r.module.name))];return <div className="manage-phase" key={pn}>{phaseNames.length>1&&<span className="manage-phase-name">{pn}</span>}{modNames.map(mn=>{const mrows=rows.filter(r=>r.module.name===mn);return <div className="manage-module" key={mn}><b>{mn}</b><ul>{mrows.map(r=>{const st=topicStatus(r.topic.code);return <li key={r.topic.id} className={`manage-topic ${st}`}><span className="manage-topic-code">{r.topic.code}</span><span className="manage-topic-title">{r.topic.title}</span>{st!=='todo'&&<i className={`manage-topic-dot ${st}`} aria-label={st==='done'?'Completed':'In progress'}/>}</li>})}</ul></div>})}</div>})}</div></details></article>})}</div><div className="dialog-actions"><DialogClose className="secondary-dialog-button">Close</DialogClose></div></DialogContent></Dialog>
    <Toaster position="top-right" theme={state.theme} offset={80} mobileOffset={{top:68,left:14,right:14}} duration={2400}/>
  </div></div></div></div>
}

function SessionRow({session,onToggle,onRemove}:{session:Session;onToggle:(s:Session)=>void;onRemove:(id:string)=>void}){return <div className={`session-row ${session.done?'session-done':''}`}><Switch checked={session.done} onCheckedChange={()=>onToggle(session)} aria-label={`${session.done?'Reopen':'Complete'} ${session.title}`} size="sm"/><div className="session-copy"><b>{session.title}</b><span>{session.topicCode?`${session.topicCode} · `:''}{fmt(session.date,{weekday:'short',month:'short',day:'numeric'})} · {session.startTime||'09:00'} · {session.minutes} min</span></div><DropdownMenu><DropdownMenuTrigger aria-label={`More actions for ${session.title}`} className="mini-menu-trigger"><MoreHorizontal size={16}/></DropdownMenuTrigger><DropdownMenuContent align="end" className="mini-menu"><DropdownMenuItem onSelect={()=>onToggle(session)}>{session.done?<ArrowUpRight size={14}/>:<Check size={14}/>} {session.done?'Mark not done':'Mark complete'}</DropdownMenuItem><DropdownMenuSeparator/><DropdownMenuItem onSelect={()=>onRemove(session.id)}><Trash2 size={14}/> Remove session</DropdownMenuItem></DropdownMenuContent></DropdownMenu><span className="session-minutes">{session.minutes}m</span></div>}
function FocusCard({running,seconds,toggle,reset}:{running:boolean;seconds:number;toggle:()=>void;reset:()=>void}){return <div className="focus-panel"><div className="focus-head"><h3>Focus session</h3></div><div className="focus-time">{String(Math.floor(seconds/60)).padStart(2,'0')}<i>:</i>{String(seconds%60).padStart(2,'0')}</div><small className="focus-caption">{running?'In progress':seconds===0?'Session complete':seconds<25*60?'Paused':'25 minutes per session'}</small><div className="focus-controls"><Button className="black-action" onClick={toggle}>{running?'Pause focus':'Start focus'}</Button><Button variant="outline" size="sm" onClick={reset}>Reset</Button></div></div>}
