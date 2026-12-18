import { Empty } from './components/ui/empty'
import { Input } from "./components/ui/input"
import { Tabs, TabsList, TabsTrigger, TabsContent } from './components/ui/tabs'
import { Progress } from './components/ui/progress'
import { Dialog, DialogTitle, DialogContent, DialogClose } from './components/ui/dialog'
import { NativeSelect } from './components/ui/native-select'
import {useRef,useEffect,useMemo,useState} from 'react'
import {ArrowLeft,ArrowUpRight,BookOpen,Check,ChevronDown,Clock3,ExternalLink,FileText,Link2,NotebookPen,Plus,Search,Trash2,X} from 'lucide-react'
import type {Module,Phase,Topic} from './types'
import NoteEditorFields from './NoteEditorFields'

export type HubNote={id:string;title:string;body:string;topicId?:string;subtopicId?:string;createdAt:number;updatedAt:number}
export type LearningResource={id:string;topicId:string;subtopicId?:string;title:string;kind:'youtube'|'link'|'pdf';url?:string;fileId?:string;createdAt:number}
type Selected={topic:Topic;module:Module;phase:Phase;trackId:string;trackName:string}
type Props={selected:Selected;status:'todo'|'doing'|'done';review:boolean;reviewNeeded:Record<string,boolean>;lastViewedSubtopicId?:string;checks:boolean[];notes:HubNote[];resources:LearningResource[];onBack:()=>void;onSubtopic:(index:number,done:boolean)=>void;onTopicStatus:(status:'todo'|'doing'|'done')=>void;onReview:()=>void;onReviewSubtopic:(id:string)=>void;onSelectSubtopic:(id:string)=>void;onSaveNote:(note:HubNote)=>void;onDeleteNote:(id:string)=>void;onAddResource:(r:LearningResource)=>void;onDeleteResource:(r:LearningResource)=>void}
const subId=(topic:Topic,index:number)=>topic.subtopicIds?.[index]||`${topic.id}:subtopic:${index+1}`
const dbOpen=()=>new Promise<IDBDatabase>((resolve,reject)=>{const req=indexedDB.open('zero-job-ready-resource-files-v1',1);req.onupgradeneeded=()=>req.result.createObjectStore('files');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})
async function storeFile(id:string,file:Blob){const db=await dbOpen();await new Promise<void>((resolve,reject)=>{const tx=db.transaction('files','readwrite');tx.objectStore('files').put(file,id);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)});db.close()}
async function readFile(id:string){const db=await dbOpen();const blob=await new Promise<Blob|undefined>((resolve,reject)=>{const req=db.transaction('files').objectStore('files').get(id);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});db.close();return blob}
async function deleteFile(id:string){const db=await dbOpen();await new Promise<void>((resolve,reject)=>{const tx=db.transaction('files','readwrite');tx.objectStore('files').delete(id);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)});db.close()}
export default function TopicLearningHub(p:Props){
 const {topic,module,phase}=p.selected
 const [activeTab,setActiveTab]=useState<'overview'|'resources'|'notes'>('overview')
 const [selectedSub,setSelectedSub]=useState<string>('')
 const [noteId,setNoteId]=useState('')
 const [noteTitle,setNoteTitle]=useState('')
 const [noteBody,setNoteBody]=useState('')
 const [resourceTitle,setResourceTitle]=useState('')
 const [resourceUrl,setResourceUrl]=useState('')
 const [resourceSub,setResourceSub]=useState('')
 const [resourceError,setResourceError]=useState('')
 const [confirmResourceId,setConfirmResourceId]=useState('')
 const [resourceKind,setResourceKind]=useState<'youtube'|'link'>('youtube')
 const [missingPdf,setMissingPdf]=useState<LearningResource|null>(null)
 const [pdfUrl,setPdfUrl]=useState('')
 const [pdfTitle,setPdfTitle]=useState('')
 const [notice,setNotice]=useState('')
 const relatedNotes=useMemo(()=>p.notes.filter(n=>n.topicId===topic.id).sort((a,b)=>b.updatedAt-a.updatedAt),[p.notes,topic.id])
 const relatedResources=useMemo(()=>p.resources.filter(r=>r.topicId===topic.id),[p.resources,topic.id])
 const ratio=p.checks.length?Math.round(p.checks.slice(0,topic.subtopics.length).filter(Boolean).length/topic.subtopics.length*100):0
 useEffect(()=>{setActiveTab('overview');const restoredSub=p.lastViewedSubtopicId?.startsWith(`${topic.id}:subtopic:`)?p.lastViewedSubtopicId:'';setSelectedSub(restoredSub);setResourceSub(restoredSub);setNoteId('');setNoteTitle('');setNoteBody('');setNotice('');setPdfUrl('');setMissingPdf(null)},[topic.id])
 useEffect(()=>()=>{if(pdfUrl)URL.revokeObjectURL(pdfUrl)},[pdfUrl])

 const discarded = useRef('')
 const pendingSave = useRef<(() => void) | null>(null)
 // Flush the latest draft when changing editors, not every intermediate keystroke.
 useEffect(()=>()=>{pendingSave.current?.();pendingSave.current=null},[noteId,topic.id])
 useEffect(()=>{
   pendingSave.current=null
   if(!noteId || (!noteTitle.trim() && !noteBody.trim())) return
   const old=relatedNotes.find(n=>n.id===noteId)
   if(old && old.title===noteTitle && old.body===noteBody && (old.subtopicId||'')===selectedSub)return
   pendingSave.current=()=>{
     if(discarded.current===noteId)return
     p.onSaveNote({id:noteId,title:noteTitle.trim()||'Untitled note',body:noteBody,topicId:topic.id,
       subtopicId:selectedSub||undefined,createdAt:old?.createdAt||Date.now(),updatedAt:Date.now()})
   }
   setNotice('Saving…')
   const timer=window.setTimeout(()=>{
     pendingSave.current?.()
     pendingSave.current=null
     setNotice('Note saved locally')
   },350)
   return()=>clearTimeout(timer)
 },[noteId,noteTitle,noteBody,selectedSub])
 const startNewNote=()=>{const id=`note-${Date.now()}-${Math.random().toString(36).slice(2,7)}`;setNoteId(id);setNoteTitle('');setNoteBody('');setSelectedSub(selectedSub)}
 const editNote=(n:HubNote)=>{discarded.current='';setNoteId(n.id);setNoteTitle(n.title);setNoteBody(n.body);setSelectedSub(n.subtopicId||'')}
 const addLink=()=>{setResourceError('');let url:string;try{url=new URL(resourceUrl).toString()}catch{setResourceError('Enter a complete, valid https:// or http:// resource URL.');return}if(!/^https?:$/.test(new URL(url).protocol)){setResourceError('Only web links are supported.');return}if(!resourceTitle.trim()){setResourceError('Add a resource title.');return}if(resourceKind==='youtube'&&!['youtube.com','www.youtube.com','youtu.be','m.youtube.com'].includes(new URL(url).hostname.toLowerCase())){setResourceError('Use a real YouTube link, or choose Reference / practice link.');return}p.onAddResource({id:`resource-${Date.now()}-${Math.random().toString(36).slice(2,6)}`,topicId:topic.id,subtopicId:resourceSub||undefined,title:resourceTitle.trim(),kind:resourceKind,url,createdAt:Date.now()});setResourceTitle('');setResourceUrl('');setNotice('Resource added')}
 const addPdf=async(file?:File)=>{setResourceError('');if(!file)return;if(file.type!=='application/pdf'){setResourceError('Choose a PDF file.');return}if(file.size>30*1024*1024){setResourceError('PDFs must be 30 MB or smaller.');return}const fileId=`pdf-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;try{await storeFile(fileId,file);p.onAddResource({id:`resource-${fileId}`,topicId:topic.id,subtopicId:resourceSub||undefined,title:file.name.replace(/\.pdf$/i,'')||'PDF material',kind:'pdf',fileId,createdAt:Date.now()});setNotice('PDF saved on this device')}catch{setResourceError('Could not store this PDF in browser storage.')}}
 const previewPdf=async(resource:LearningResource)=>{
   setResourceError('')
   setMissingPdf(null)
   try {
     const file=resource.fileId ? await readFile(resource.fileId) : undefined
     if(!file){setMissingPdf(resource); return}
     setPdfTitle(resource.title)
     setPdfUrl(URL.createObjectURL(file))
   } catch {setResourceError('Could not open browser storage. Allow site storage and try again.')}
 }
 const reconnectPdf=async(resource:LearningResource,file?:File)=>{
   if(!file || !resource.fileId)return
   if(file.type!=='application/pdf' || file.size>30*1024*1024){
     setResourceError('Choose a PDF no larger than 30 MB.')
     return
   }
   try {
     await storeFile(resource.fileId,file)
     await previewPdf(resource)
   } catch {setResourceError('Could not restore this PDF. Check your available browser storage.')}
 }
 const removeResource=async(r:LearningResource)=>{if(r.fileId)await deleteFile(r.fileId).catch(()=>{});p.onDeleteResource(r);setConfirmResourceId('');setNotice('Resource removed')}
 return <section className="topic-hub page-stack" aria-label={`Topic Learning Hub: ${topic.title}`}>
  <button className="hub-back" onClick={p.onBack}><ArrowLeft size={16}/> Back to workspace</button>
  <header className="hub-header"><div><span className="hub-eyebrow">{p.selected.trackName} · {module.name}</span><h1>{topic.title}</h1><p>{topic.code} <i/> {topic.hours} estimated learning hours <i/> {phase.name}</p></div><div className="hub-progress"><strong>{ratio}%</strong><span>Subtopics checked</span><Progress className="hub-meter" aria-label="Subtopics checked" value={ratio}/></div></header>
  <Tabs value={activeTab} onValueChange={value=>setActiveTab(value as typeof activeTab)}><TabsList className="hub-tabs" aria-label="Topic sections">{(['overview','resources','notes'] as const).map(tab=><TabsTrigger key={tab} value={tab} className={activeTab===tab?'active':''}>{tab==='overview'?<BookOpen size={15}/>:tab==='resources'?<Link2 size={15}/>:<NotebookPen size={15}/>} {tab==='overview'?'Overview':tab==='resources'?'Resources':'Notes'}{tab==='resources'&&relatedResources.length>0&&<small>{relatedResources.length}</small>}{tab==='notes'&&relatedNotes.length>0&&<small>{relatedNotes.length}</small>}</TabsTrigger>)}</TabsList>
  <TabsContent value="overview" className="hub-content hub-overview"><section className="hub-panel"><div className="hub-section-head"><div><span>LEARNING PATH</span><h2>Topic overview</h2></div><span className={`status-pill status-${p.status==='doing'?'inProgress':p.status==='done'?'completed':'upcoming'}`}>{p.status==='doing'?'In progress':p.status==='done'?'Completed':'Not started'}</span></div><p className="hub-description">No additional topic description is present in the supplied curriculum. Use the checklist below to work through the listed subtopics.</p><div className="hub-subtopic-list">{topic.subtopics.map((label,index)=>{const id=subId(topic,index);const done=Boolean(p.checks[index]);return <article key={id} className={`hub-subtopic ${done?'checked':''}`}><button className="hub-subtopic-check" aria-label={`${done?'Mark incomplete':'Complete'} ${label}`} aria-pressed={done} onClick={()=>{p.onSelectSubtopic(id);p.onSubtopic(index,!done)}}>{done?<Check size={15}/>:<span/>}</button><button className="hub-subtopic-open" onClick={()=>{setSelectedSub(id);setResourceSub(id);p.onSelectSubtopic(id);setActiveTab('resources')}}><span><b>{label}</b><small>{done?'Completed':selectedSub===id?'Current focus':'Not started'}</small></span><ChevronDown size={15}/></button><button className={`hub-review ${p.reviewNeeded[id]?'selected':''}`} aria-pressed={Boolean(p.reviewNeeded[id])} onClick={()=>{setSelectedSub(id);p.onSelectSubtopic(id);p.onReviewSubtopic(id);setNotice('Subtopic review marker updated')}}>{p.reviewNeeded[id]?'Review needed':'Mark review'}</button></article>})}</div><div className="hub-actions"><button onClick={()=>p.onTopicStatus(p.status==='doing'?'todo':'doing')}>{p.status==='doing'?'Pause topic':'Continue learning'}</button><button className="primary" onClick={()=>p.onTopicStatus(p.status==='done'?'doing':'done')}>{p.status==='done'?'Reopen topic':'Mark topic complete'}</button><button className={p.review?'reviewed':''} onClick={p.onReview}>{p.review?'Needs review':'Mark for review'}</button></div></section><aside className="hub-side-panel"><span className="hub-eyebrow">QUICK CONTINUE</span><h3>{selectedSub?topic.subtopics[Number(selectedSub.split(':').pop())-1]:topic.title}</h3><p>{selectedSub?'Selected subtopic · continue with its linked materials and notes.':'Open Resources or Notes to continue this topic.'}</p><button onClick={()=>setActiveTab(selectedSub?'resources':'notes')}>Continue in {selectedSub?'Resources':'Notes'} <ArrowUpRight size={15}/></button><div className="hub-meta"><span><Clock3 size={14}/> {topic.hours} hours estimated</span><span>{ratio}% subtopics complete</span></div></aside></TabsContent>
  <TabsContent value="resources" className="hub-content hub-resource-layout"><section className="hub-panel"><div className="hub-section-head"><div><span>TOPIC LIBRARY</span><h2>Resources</h2></div><span>{relatedResources.length} saved</span></div><div className="hub-resource-form"><label>Resource type<NativeSelect value={resourceKind} onChange={e=>setResourceKind(e.target.value as 'youtube'|'link')}><option value="youtube">YouTube lecture / recording</option><option value="link">Reference / practice link</option></NativeSelect></label><label>Title<Input value={resourceTitle} onChange={e=>setResourceTitle(e.target.value)} placeholder="Resource title"/></label><label>URL<Input type="url" value={resourceUrl} onChange={e=>setResourceUrl(e.target.value)} placeholder="Paste a real resource URL"/></label><label>Optional subtopic<NativeSelect value={resourceSub} onChange={e=>{setResourceSub(e.target.value);setSelectedSub(e.target.value);if(e.target.value)p.onSelectSubtopic(e.target.value)}}><option value="">Whole topic</option>{topic.subtopics.map((s,i)=><option value={subId(topic,i)} key={subId(topic,i)}>{s}</option>)}</NativeSelect></label><button className="primary" onClick={addLink}><Plus size={15}/> Add link</button><label className="hub-file-picker"><FileText size={15}/> Add a PDF from this device<input type="file" accept="application/pdf,.pdf" onChange={e=>{void addPdf(e.target.files?.[0]);e.currentTarget.value=''}}/></label>{missingPdf && relatedResources.some(r=>r.id===missingPdf.id) && <div className="pdf-recovery" role="status">
    <b>{missingPdf.title} is not on this device.</b>
    <p>Backups contain the reference, not the PDF itself. {missingPdf.fileId?'Select the original file to reconnect it.':'Add the original PDF again.'}</p>
    {missingPdf.fileId && <label>Reconnect PDF<Input type="file" accept="application/pdf,.pdf" onChange={e=>{void reconnectPdf(missingPdf,e.target.files?.[0]);e.currentTarget.value=''}}/></label>}
  </div>}{resourceError&&<small className="hub-error" role="alert">{resourceError}</small>}</div><div className="hub-resource-list">{relatedResources.map(r=><article key={r.id} className="hub-resource"><span className="resource-icon">{r.kind==='pdf'?<FileText size={17}/>:r.kind==='youtube'?<BookOpen size={17}/>:<Link2 size={17}/>}</span><div><b>{r.title}</b><small>{r.kind==='youtube'?'YouTube':r.kind==='pdf'?'PDF · stored in this browser':'Reference link'}{r.subtopicId?` · ${topic.subtopics[Number(r.subtopicId.split(':').pop())-1]||'Subtopic'}`:' · Whole topic'}</small></div>{r.kind==='pdf'?<button onClick={()=>void previewPdf(r)}>Preview</button>:<a href={r.url} target="_blank" rel="noreferrer">Open <ExternalLink size={13}/></a>}<button className="resource-delete" aria-label={`Remove ${r.title}`} onClick={()=>setConfirmResourceId(r.id)}><Trash2 size={14}/></button>{confirmResourceId===r.id&&<div className="hub-delete-confirm" role="alert"><span>Remove this resource{r.kind==='pdf'?' and its local PDF file':''}?</span><button onClick={()=>setConfirmResourceId('')}>Cancel</button><button className="confirm" onClick={()=>void removeResource(r)}>Remove</button></div>}</article>)}{!relatedResources.length&&<Empty className="hub-empty"><BookOpen size={22}/><b>No resources saved for this topic</b><span>Add actual lecture links, references or local PDF files. No placeholder resources are included.</span></Empty>}</div></section></TabsContent>
  <TabsContent value="notes" className="hub-content hub-notes-layout"><section className="hub-panel"><div className="hub-section-head"><div><span>LEARNING MEMORY</span><h2>Topic notes</h2></div><button className="primary" onClick={startNewNote}><Plus size={15}/> New note</button></div><label className="hub-subtopic-select">Attach this note to<NativeSelect value={selectedSub} onChange={e=>{setSelectedSub(e.target.value);if(e.target.value)p.onSelectSubtopic(e.target.value)}}><option value="">Whole topic</option>{topic.subtopics.map((s,i)=><option key={subId(topic,i)} value={subId(topic,i)}>{s}</option>)}</NativeSelect></label>{noteId&&<div className="hub-note-editor"><div className="hub-note-state">Autosaves on this device <button aria-label="Close note editor" onClick={()=>{setNoteId('');setNoteTitle('');setNoteBody('')}}><X size={15}/></button></div><NoteEditorFields title={noteTitle} body={noteBody} onTitle={setNoteTitle} onBody={setNoteBody} titleId="hub-note-title" bodyId="hub-note-body" titlePlaceholder="Note title" bodyPlaceholder="Capture an idea, question, or summary…"/><small>{notice||'Changes save automatically after a short pause.'}</small></div>}<div className="hub-note-list">{relatedNotes.map(n=><article key={n.id} className="hub-note-item"><button onClick={()=>editNote(n)}><b>{n.title}</b><span>{n.body||'No note text yet'}</span><small>{n.subtopicId?topic.subtopics[Number(n.subtopicId.split(':').pop())-1]||'Subtopic note':'Topic note'} · Updated {new Date(n.updatedAt).toLocaleString()}</small></button><button aria-label={`Delete ${n.title}`} onClick={()=>{if(noteId===n.id){discarded.current=n.id;setNoteId('');setNotice('')}p.onDeleteNote(n.id)}}><Trash2 size={14}/></button></article>)}{!relatedNotes.length&&!noteId&&<Empty className="hub-empty"><NotebookPen size={22}/><b>No notes for this topic yet</b><span>Create a note here or use Global Notes to browse later. Notes are shared across the workspace.</span><button className="primary" onClick={startNewNote}><Plus size={15}/> Create first note</button></Empty>}</div></section></TabsContent>
  </Tabs>
  {notice&&<div className="hub-live" role="status">{notice}</div>}
  <Dialog open={Boolean(pdfUrl)} onOpenChange={open=>{if(!open)setPdfUrl('')}}>
    <DialogContent className="pdf-reader" showCloseButton={false} aria-describedby={undefined}>
      <header><DialogTitle>{pdfTitle}</DialogTitle><a href={pdfUrl} download={`${pdfTitle}.pdf`}>Download PDF</a><DialogClose aria-label="Close PDF preview"><X size={18}/></DialogClose></header>
      <iframe title={`${pdfTitle} PDF preview`} src={pdfUrl}/>
    </DialogContent>
  </Dialog>
 </section>
}
