import { TopicPicker } from '../../components/ui/topic-picker'
import {Zap} from 'lucide-react'
import {Accordion,AccordionItem,AccordionTrigger,AccordionContent} from '../../components/ui/accordion'
import {Input} from '../../components/ui/input'
import {Switch} from '../../components/ui/switch'
import {SearchField} from '../../components/ui/search-field'
import type {Phase,Topic} from '../../types'
import {fmtDuration} from '../../lib/utils'
import {memo,useState} from 'react'

type Status='todo'|'doing'|'done'
type Filter='all'|'todo'|'doing'|'done'|'review'
type Props={phases:Phase[];search:string;setSearch:(s:string)=>void;includeExt:boolean;setIncludeExt:(b:boolean)=>void;status:(code:string)=>Status;dark:boolean;statusFilter:Filter;setStatusFilter:(f:Filter)=>void;reviewNeeded:Record<string,boolean>;onTopicViewed:(id:string)=>void;activeTracks:string[];trackFilter:string;setTrackFilter:(id:string)=>void;onOpenTopic:(id:string)=>void}
export default function CurriculumScreen(p:Props){
 const needsReview=(code:string)=>{const t=p.phases.flatMap(ph=>ph.modules.flatMap(m=>m.topics)).find(topic=>topic.code===code);return Boolean(p.reviewNeeded[code]||t?.subtopics.some((_,i)=>p.reviewNeeded[t.subtopicIds?.[i]||`${t.id}:subtopic:${i+1}`]))}
 const matches=(code:string)=>p.statusFilter==='all'||(p.statusFilter==='review'?needsReview(code):p.status(code)===p.statusFilter)
 const searchMatch=(phase:Phase)=>!p.search||phase.name.toLowerCase().includes(p.search.toLowerCase())||phase.modules.some(m=>m.name.toLowerCase().includes(p.search.toLowerCase())||m.topics.some(t=>`${t.code} ${t.title}`.toLowerCase().includes(p.search.toLowerCase())))
 const trackFor=(phase:Phase)=>phase.trackId||(phase.track==='side'?(phase.name.toLowerCase().includes('system design')?'system-design':phase.name.toLowerCase().includes('generative ai')?'generative-ai':'career'):phase.track==='parallel'?(phase.name.toLowerCase().includes('dsa')?'dsa':'career'):'fullstack')
 const belongs=(phase:Phase)=>p.trackFilter==='all'||p.trackFilter===trackFor(phase)
 const trackLabels:[string,string][]=[['fullstack','Main · Full-Stack'],['dsa','DSA'],['generative-ai','Generative AI'],['system-design','System Design'],['career','Career & Practice']]
 const shown=p.phases.filter(x=>!x.extension||p.includeExt).filter(belongs).filter(searchMatch).filter(ph=>ph.modules.some(m=>m.topics.some(t=>matches(t.code))))
 // UI-08: while a search is active, phases with results are forced open so
 // matches inside collapsed phases are revealed. Manual expansion state is
 // kept separately and never overwritten by search: toggles on forced-open
 // phases during search are ignored, so clearing the search restores the
 // user's own accordion state exactly.
 const [manualOpen,setManualOpen]=useState<string[]>([])
 const forcedOpen=p.search?shown.map(ph=>`phase-${ph.num}`):[]
 const openValue=[...new Set([...manualOpen,...forcedOpen])]
 const onOpenChange=(next:string[])=>{const toggled=next.filter(v=>!openValue.includes(v)).concat(openValue.filter(v=>!next.includes(v)));setManualOpen(prev=>toggled.reduce<string[]>((acc,v)=>forcedOpen.includes(v)?acc:(acc.includes(v)?acc.filter(x=>x!==v):[...acc,v]),[...prev]))}
 return <section className="page-stack">
  <div className="curriculum-tools"><SearchField className="curr-search" aria-label="Filter curriculum" placeholder="Find a phase, module, or topic…" value={p.search} onChange={p.setSearch}/><div className="curriculum-filters"><div className="curriculum-filter"><span id="syllabusTrackLabel">Track</span><TopicPicker id="syllabusTrack" aria-labelledby="syllabusTrackLabel" aria-label="Filter syllabus by track" value={p.trackFilter} onValueChange={p.setTrackFilter} groupLabel="Tracks" options={[{value:'all',label:'All tracks'},...trackLabels.map(([id,label])=>({value:id,label:`${label}${p.activeTracks.includes(id)?' · Active':' · Paused'}`}))]}/></div><div className="curriculum-filter"><span id="syllabusStatusLabel">Status</span><TopicPicker id="syllabusStatus" aria-labelledby="syllabusStatusLabel" aria-label="Filter syllabus by status" value={p.statusFilter} onValueChange={v=>p.setStatusFilter(v as Filter)} groupLabel="Statuses" options={[{value:'all',label:'All topics'},{value:'todo',label:'Not started'},{value:'doing',label:'In progress'},{value:'done',label:'Done'},{value:'review',label:'Needs review'}]}/></div><div className="ext-toggle"><span>Extensions</span><Switch checked={p.includeExt} onCheckedChange={p.setIncludeExt} aria-label="Extensions" size="sm"/></div></div></div>
  <Accordion className="curriculum-accordion" type="multiple" value={openValue} onValueChange={onOpenChange}>
   <div className="phase-list">{shown.map(phase=>{const phaseTopics=phase.modules.flatMap(m=>m.topics).filter(t=>matches(t.code));const done=phaseTopics.filter(t=>p.status(t.code)==='done').length;return <AccordionItem key={phase.num} value={`phase-${phase.num}`} className="phase-accordion-item">
    <AccordionTrigger className="phase-trigger"><span className="phase-number">{String(phase.num)}</span><span className="phase-title"><b>{phase.name}</b><small>Weeks {phase.weeks[0]}–{phase.weeks[1]} · {phase.modules.length} modules · {fmtDuration(phase.hours*60)}</small></span><span className="phase-progress-text">{done}/{phaseTopics.length}</span></AccordionTrigger>
    <AccordionContent className="phase-content"><div className="module-grid">{phase.modules.map(module=>{const moduleTopics=module.topics.filter(t=>matches(t.code)&&(!p.search||`${t.code} ${t.title} ${module.name} ${phase.name}`.toLowerCase().includes(p.search.toLowerCase())));if(!moduleTopics.length)return null;return <article className="module-card" key={module.id}><div className="module-head"><div><span className="module-id">MODULE {module.id} · {trackFor(phase)==='fullstack'?'MAIN TRACK':trackFor(phase)==='dsa'?'DSA SIDE TRACK':trackFor(phase)==='generative-ai'?'GENERATIVE AI':trackFor(phase)==='system-design'?'SYSTEM DESIGN':'CAREER SIDE TRACK'}</span><h3>{module.name}</h3></div><span className="hours-badge">{fmtDuration(module.hours*60)}</span></div><div className="topic-list">{moduleTopics.map(topic=><TopicEntry key={topic.id} topic={topic} review={needsReview(topic.code)} onViewed={()=>p.onTopicViewed(topic.id)} onOpen={()=>p.onOpenTopic(topic.id)}/>)}</div>{module.build&&<div className="module-build"><Zap size={14}/><span><b>{module.buildLabel||'Build'}</b>{module.build}</span></div>}</article>})}</div></AccordionContent>
   </AccordionItem>})}</div>
  </Accordion>
  {!shown.length&&<div className="empty-inline">No matches. Try a different search or filter.</div>}
 </section>
}

type EntryProps={topic:Topic;review:boolean;onViewed:()=>void;onOpen:()=>void}
const TopicEntry=memo(function TopicEntry({topic,review,onViewed,onOpen}:EntryProps){return <div className="topic-entry" id={`topic-${topic.code}`}><button type="button" className="topic-open" onClick={()=>{onViewed();onOpen()}}><span className="topic-code">{topic.code}</span><b>{topic.title}</b>{review&&<small className="review-chip">Review</small>}<small>{fmtDuration(topic.hours*60)}</small></button></div>})
