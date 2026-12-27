import { Empty } from '../../components/ui/empty'
import { Input } from "../../components/ui/input"
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/tabs'
import { Dialog, DialogTitle, DialogContent, DialogClose } from '../../components/ui/dialog'
import {useRef,useEffect,useMemo,useState} from 'react'
import {ArrowLeft,BookOpen,Check,ChevronRight,ExternalLink,FileText,Flag,Link2,NotebookPen,Play,Trash2,Upload,X,Youtube} from 'lucide-react'
import type {Module,Phase,Topic} from '../../types'
import NoteEditorFields from '../notes/NoteEditorFields'
import { TopicPicker } from '../../components/ui/topic-picker'
import {fmtDuration,youtubeVideoId} from '../../lib/utils'
import {DEMO_RESOURCES,isDemoResource,type DemoResource} from './demo-resources'

export type HubNote={id:string;title:string;body:string;topicId?:string;subtopicId?:string;createdAt:number;updatedAt:number}
export type LearningResource={id:string;topicId:string;subtopicId?:string;title:string;kind:'youtube'|'link'|'pdf';url?:string;fileId?:string;channel?:string;createdAt:number}
type Selected={topic:Topic;module:Module;phase:Phase;trackId:string;trackName:string}
type Props={selected:Selected;status:'todo'|'doing'|'done';review:boolean;confidence?:'understood'|'needs-review'|null;onAssess:(value:'understood'|'needs-review'|null)=>void;reviewNeeded:Record<string,boolean>;lastViewedSubtopicId?:string;checks:boolean[];notes:HubNote[];resources:LearningResource[];onBack:()=>void;onSubtopic:(index:number,done:boolean)=>void;onTopicStatus:(status:'todo'|'doing'|'done')=>void;onReview:()=>void;onReviewSubtopic:(id:string)=>void;onSelectSubtopic:(id:string)=>void;onSaveNote:(note:HubNote)=>void;onDeleteNote:(id:string)=>void;onAddResource:(r:LearningResource)=>void;onDeleteResource:(r:LearningResource)=>void}
const subId=(topic:Topic,index:number)=>topic.subtopicIds?.[index]||`${topic.id}:subtopic:${index+1}`
const dbOpen=()=>new Promise<IDBDatabase>((resolve,reject)=>{const req=indexedDB.open('zero-job-ready-resource-files-v1',1);req.onupgradeneeded=()=>req.result.createObjectStore('files');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})
async function storeFile(id:string,file:Blob){const db=await dbOpen();await new Promise<void>((resolve,reject)=>{const tx=db.transaction('files','readwrite');tx.objectStore('files').put(file,id);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)});db.close()}
async function readFile(id:string){const db=await dbOpen();const blob=await new Promise<Blob|undefined>((resolve,reject)=>{const req=db.transaction('files').objectStore('files').get(id);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});db.close();return blob}
async function deleteFile(id:string){const db=await dbOpen();await new Promise<void>((resolve,reject)=>{const tx=db.transaction('files','readwrite');tx.objectStore('files').delete(id);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)});db.close()}
export default function TopicLearningHub(p:Props){
 const {topic,module,phase}=p.selected
 const [activeTab,setActiveTab]=useState<'overview'|'resources'|'notes'>('overview')
 const [selectedSub,setSelectedSub]=useState<string>('')
 // F02: the open Note's own subtopic association, independent of the Hub's
 // focused subtopic (selectedSub). Only explicit Note actions (opening a
 // note, the note subtopic picker, creating a note) may change this.
 const [noteSub,setNoteSub]=useState<string>('')
  const [draftNew,setDraftNew]=useState(false)
  const [draftAttempted,setDraftAttempted]=useState(false)
 const [noteId,setNoteId]=useState('')
 const [noteTitle,setNoteTitle]=useState('')
 const [noteBody,setNoteBody]=useState('')
 const [resourceTitle,setResourceTitle]=useState('')
 const [resourceUrl,setResourceUrl]=useState('')
 const [resourceSub,setResourceSub]=useState('')
 const [resourceError,setResourceError]=useState('')
 const [confirmResourceId,setConfirmResourceId]=useState('')
 const [resourceView,setResourceView]=useState<'videos'|'files'>('videos')
 const [playVideo,setPlayVideo]=useState<{id:string;title:string}|null>(null)
 const [missingPdf,setMissingPdf]=useState<LearningResource|null>(null)
 const [pdfUrl,setPdfUrl]=useState('')
 const [pdfTitle,setPdfTitle]=useState('')
 const [pdfRemote,setPdfRemote]=useState(false)
 const [notice,setNotice]=useState('')
 const relatedNotes=useMemo(()=>p.notes.filter(n=>n.topicId===topic.id).sort((a,b)=>b.updatedAt-a.updatedAt),[p.notes,topic.id])
 const relatedResources=useMemo(()=>[...p.resources.filter(r=>r.topicId===topic.id),...DEMO_RESOURCES.filter(r=>r.topicId===topic.id)],[p.resources,topic.id])
 const videoResources=useMemo(()=>relatedResources.filter(r=>r.kind==='youtube'),[relatedResources])
 const fileResources=useMemo(()=>relatedResources.filter(r=>r.kind!=='youtube'),[relatedResources])
 const subOptions=useMemo(()=>[{value:'',label:'Whole topic'},...topic.subtopics.map((s,i)=>({value:subId(topic,i),label:s}))],[topic])
 useEffect(()=>{setActiveTab('overview');const restoredSub=p.lastViewedSubtopicId?.startsWith(`${topic.id}:subtopic:`)?p.lastViewedSubtopicId:'';setSelectedSub(restoredSub);setResourceSub(restoredSub);setNoteId('');setNoteSub('');setNoteTitle('');setNoteBody('');setNotice('');setPdfUrl('');setMissingPdf(null);setDraftNew(false);setDraftAttempted(false)},[topic.id])
 useEffect(()=>()=>{if(pdfUrl)URL.revokeObjectURL(pdfUrl)},[pdfUrl])

 const discarded = useRef('')
 const pendingSave = useRef<(() => void) | null>(null)
 // Flush the latest draft when changing editors, not every intermediate keystroke.
 useEffect(()=>()=>{pendingSave.current?.();pendingSave.current=null},[noteId,topic.id])
 useEffect(()=>{
   pendingSave.current=null
   if(draftNew)return
   if(!noteId || (!noteTitle.trim() && !noteBody.trim())) return
   const old=relatedNotes.find(n=>n.id===noteId)
   if(old && old.title===noteTitle && old.body===noteBody && (old.subtopicId||'')===noteSub)return
   pendingSave.current=()=>{
     if(discarded.current===noteId)return
     p.onSaveNote({id:noteId,title:noteTitle.trim()||'Untitled note',body:noteBody,topicId:topic.id,
       subtopicId:noteSub||undefined,createdAt:old?.createdAt||Date.now(),updatedAt:Date.now()})
   }
   setNotice('Saving…')
   const timer=window.setTimeout(()=>{
     pendingSave.current?.()
     pendingSave.current=null
     setNotice('Note saved locally')
   },350)
   return()=>clearTimeout(timer)
 },[noteId,noteTitle,noteBody,noteSub,draftNew])
 const startNewNote=()=>{const id=`note-${Date.now()}-${Math.random().toString(36).slice(2,7)}`;setNoteId(id);setNoteTitle('');setNoteBody('');setNoteSub(selectedSub);setDraftNew(true);setDraftAttempted(false)}
 const cancelNewNote=()=>{pendingSave.current=null;setNoteId('');setNoteSub('');setNoteTitle('');setNoteBody('');setDraftNew(false);setDraftAttempted(false);setNotice('')}
 const saveNewNote=()=>{
   if(!draftNew)return
   setDraftAttempted(true)
   const title=noteTitle.trim()
   if(!title||!noteBody.trim())return
   p.onSaveNote({id:noteId,title,body:noteBody,topicId:topic.id,subtopicId:noteSub||undefined,createdAt:Date.now(),updatedAt:Date.now()})
   setNoteTitle(title);setDraftNew(false);setDraftAttempted(false);setNotice('Note saved locally')}
 const editNote=(n:HubNote)=>{discarded.current='';setNoteId(n.id);setNoteTitle(n.title);setNoteBody(n.body);setNoteSub(n.subtopicId||'');setSelectedSub(n.subtopicId||'');setDraftNew(false);setDraftAttempted(false)}
 const addResourceLink=(kind:'youtube'|'link')=>{setResourceError('');let url:string;try{url=new URL(resourceUrl).toString()}catch{setResourceError('Enter a complete, valid https:// or http:// resource URL.');return}if(!/^https?:$/.test(new URL(url).protocol)){setResourceError('Only web links are supported.');return}if(!resourceTitle.trim()){setResourceError('Add a resource title.');return}
  if(kind==='youtube'){const id=youtubeVideoId(url);if(!id){setResourceError('Use a real YouTube link: youtube.com/watch?v=…, youtu.be/…, /shorts/… or /embed/….');return}const duplicate=[...DEMO_RESOURCES,...p.resources].some(r=>r.topicId===topic.id&&r.kind==='youtube'&&youtubeVideoId(r.url||'')===id);if(duplicate){setResourceError('This video is already in the topic library.');return}
    p.onAddResource({id:`resource-${Date.now()}-${Math.random().toString(36).slice(2,6)}`,topicId:topic.id,subtopicId:resourceSub||undefined,title:resourceTitle.trim(),kind:'youtube',url:`https://www.youtube.com/watch?v=${id}`,createdAt:Date.now()})}
  else {const isPdf=/\.pdf$/i.test(new URL(url).pathname);p.onAddResource({id:`resource-${Date.now()}-${Math.random().toString(36).slice(2,6)}`,topicId:topic.id,subtopicId:resourceSub||undefined,title:resourceTitle.trim(),kind:isPdf?'pdf':'link',url,createdAt:Date.now()});setNotice(isPdf?'PDF link added':'Resource added');setResourceTitle('');setResourceUrl('');return}
  setResourceTitle('');setResourceUrl('');setNotice('Video added')}
 const addPdf=async(file?:File)=>{setResourceError('');if(!file)return;if(file.type!=='application/pdf'){setResourceError('Choose a PDF file.');return}if(file.size>30*1024*1024){setResourceError('PDFs must be 30 MB or smaller.');return}const fileId=`pdf-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;try{await storeFile(fileId,file);p.onAddResource({id:`resource-${fileId}`,topicId:topic.id,subtopicId:resourceSub||undefined,title:file.name.replace(/\.pdf$/i,'')||'PDF material',kind:'pdf',fileId,createdAt:Date.now()});setNotice('PDF saved on this device')}catch{setResourceError('Could not store this PDF in browser storage.')}}
 const previewPdf=async(resource:LearningResource)=>{
   setResourceError('')
   setMissingPdf(null)
   if(!resource.fileId&&resource.url){
     setPdfTitle(resource.title)
     setPdfRemote(true)
     setPdfUrl(resource.url)
     return
   }
   try {
     const file=resource.fileId ? await readFile(resource.fileId) : undefined
     if(!file){setMissingPdf(resource); return}
     setPdfTitle(resource.title)
     setPdfRemote(false)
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
 const removeResource=async(r:LearningResource)=>{if(isDemoResource(r.id))return;if(r.fileId)await deleteFile(r.fileId).catch(()=>{});p.onDeleteResource(r);setConfirmResourceId('');setNotice('Resource removed')}
 return <section className="topic-hub page-stack" aria-label={`Topic Learning Hub: ${topic.title}`}>
  <button className="hub-back" aria-label="Back to workspace" onClick={p.onBack}><ArrowLeft size={18}/></button>
  <header className="hub-header"><div><h2 className="topic-title">{topic.title}</h2><p>{topic.code} <i/> {fmtDuration(topic.hours*60)}</p></div></header>
  <Tabs value={activeTab} onValueChange={value=>setActiveTab(value as typeof activeTab)}><TabsList className="hub-tabs" aria-label="Topic sections">{(['overview','resources','notes'] as const).map(tab=><TabsTrigger key={tab} value={tab} className={activeTab===tab?'active':''}>{tab==='overview'?<BookOpen size={15}/>:tab==='resources'?<Link2 size={15}/>:<NotebookPen size={15}/>} {tab==='overview'?'Overview':tab==='resources'?'Resources':'Notes'}{tab==='resources'&&relatedResources.length>0&&<small>{relatedResources.length}</small>}{tab==='notes'&&relatedNotes.length>0&&<small>{relatedNotes.length}</small>}</TabsTrigger>)}</TabsList>
  <TabsContent value="overview" className="hub-content hub-overview"><section className="hub-panel"><div className="hub-section-head"><h2>Subtopics</h2><span className={`status-pill status-${p.status==='doing'?'inProgress':p.status==='done'?'completed':'upcoming'}`}>{p.status==='doing'?'In progress':p.status==='done'?'Completed':'Not started'}</span></div><div className="hub-subtopic-list">{topic.subtopics.map((label,index)=>{const id=subId(topic,index);const done=Boolean(p.checks[index]);return <article key={id} className={`hub-subtopic ${done?'checked':''}`}><button className="hub-subtopic-check" aria-label={`${done?'Mark incomplete':'Complete'} ${label}`} aria-pressed={done} onClick={()=>{p.onSelectSubtopic(id);p.onSubtopic(index,!done)}}><span className="hub-check-box" aria-hidden="true">{done&&<Check size={14}/>}</span></button><button className="hub-subtopic-open" onClick={()=>{setSelectedSub(id);setResourceSub(id);p.onSelectSubtopic(id);setActiveTab('resources')}}><span><b>{label}</b><small>{done?'Completed':selectedSub===id?'Current focus':'Not started'}</small></span></button><button type="button" className={`hub-review-flag ${p.reviewNeeded[id]?'selected':''}`} aria-pressed={Boolean(p.reviewNeeded[id])} aria-label={`${p.reviewNeeded[id]?'Remove review marker from':'Mark'} ${label} for review`} title={p.reviewNeeded[id]?'Remove review marker':'Mark for review'} onClick={()=>{setSelectedSub(id);p.onSelectSubtopic(id);p.onReviewSubtopic(id);setNotice('Subtopic review marker updated')}}><Flag size={16}/></button><button type="button" className="hub-row-arrow" aria-label={`Open ${label}`} onClick={()=>{setSelectedSub(id);setResourceSub(id);p.onSelectSubtopic(id);setActiveTab('resources')}}><ChevronRight className="hub-row-chevron" size={16}/></button></article>})}</div><div className="hub-actions">{p.status!=='done'&&<button onClick={()=>p.onTopicStatus(p.status==='doing'?'todo':'doing')}>{p.status==='doing'?'Pause topic':'Continue'}</button>}<button className="primary" onClick={()=>p.onTopicStatus(p.status==='done'?'doing':'done')}>{p.status==='done'?'Reopen topic':'Complete'}</button><button className={p.review?'reviewed':''} onClick={p.onReview}>{p.review?'Needs review':'Review'}</button></div><div className="hub-assess"><div className="hub-section-head"><h2>Self-assessment</h2></div><div className="hub-assess-chips" role="group" aria-label={`Self-assessment for ${topic.title}`}><button type="button" aria-pressed={p.confidence==='understood'} className={p.confidence==='understood'?'selected':''} onClick={()=>p.onAssess(p.confidence==='understood'?null:'understood')}><span className="assess-mark" aria-hidden="true">{p.confidence==='understood'&&<Check size={15}/>}</span>Understood</button><button type="button" aria-pressed={p.confidence==='needs-review'} className={p.confidence==='needs-review'?'selected':''} onClick={()=>p.onAssess(p.confidence==='needs-review'?null:'needs-review')}><span className="assess-mark" aria-hidden="true">{p.confidence==='needs-review'&&<Check size={15}/>}</span>Needs review</button></div></div></section></TabsContent>
  <TabsContent value="resources" className="hub-content hub-resource-layout"><section className="hub-panel"><div className="hub-section-head"><h2>Resources</h2><span>{relatedResources.length} saved</span></div><div className="resource-view-switch" role="group" aria-label="Resource library"><button type="button" aria-pressed={resourceView==='videos'} className={resourceView==='videos'?'active':''} onClick={()=>setResourceView('videos')}>Videos</button><button type="button" aria-pressed={resourceView==='files'} className={resourceView==='files'?'active':''} onClick={()=>setResourceView('files')}>PDFs &amp; Links</button></div>{resourceView==='videos'?<><div className="hub-resource-form"><label>Title<Input value={resourceTitle} onChange={e=>setResourceTitle(e.target.value)} placeholder="Video title"/></label><label>YouTube URL<Input type="url" value={resourceUrl} onChange={e=>setResourceUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…"/></label><label>Optional subtopic<TopicPicker aria-label="Optional subtopic" value={resourceSub} onValueChange={v=>{setResourceSub(v);setSelectedSub(v);if(v)p.onSelectSubtopic(v)}} groupLabel="Subtopics" options={subOptions}/></label><div className="file-actions"><button className="primary" onClick={()=>addResourceLink('youtube')}>Add video</button></div>{resourceError&&<small className="hub-error" role="alert">{resourceError}</small>}</div><div className="hub-resource-list">{videoResources.map(r=>{const demo=isDemoResource(r.id);const vid=r.url?youtubeVideoId(r.url):null;const channel=(r as DemoResource).channel;return <article key={r.id} className="hub-resource"><span className="resource-icon"><Youtube size={17}/></span><div><b>{r.title}</b><small>{channel?`${channel} · `:''}{demo?'Curated demo':r.subtopicId?topic.subtopics[Number(r.subtopicId.split(':').pop())-1]||'Subtopic':'Whole topic'}</small></div><div className="hub-resource-actions">{vid&&<button className="resource-play" onClick={()=>setPlayVideo({id:vid,title:r.title})}><Play size={13}/> Play</button>}</div>{!demo&&<button className="resource-delete" aria-label={`Remove ${r.title}`} onClick={()=>setConfirmResourceId(r.id)}><Trash2 size={14}/></button>}{!demo&&confirmResourceId===r.id&&<div className="hub-delete-confirm" role="alert"><span>Remove this video?</span><button onClick={()=>setConfirmResourceId('')}>Cancel</button><button className="confirm" onClick={()=>void removeResource(r)}>Remove</button></div>}</article>})}{!videoResources.length&&<Empty className="hub-empty"><Youtube size={22}/><b>No videos in this topic</b><span>Add a YouTube link above.</span></Empty>}</div></>:<><div className="hub-resource-form"><label>Title<Input value={resourceTitle} onChange={e=>setResourceTitle(e.target.value)} placeholder="Resource title"/></label><label>URL<Input type="url" value={resourceUrl} onChange={e=>setResourceUrl(e.target.value)} placeholder="https://example.com/resource.pdf"/></label><label>Optional subtopic<TopicPicker aria-label="Optional subtopic" value={resourceSub} onValueChange={v=>{setResourceSub(v);setSelectedSub(v);if(v)p.onSelectSubtopic(v)}} groupLabel="Subtopics" options={subOptions}/></label><div className="file-actions"><button className="primary" onClick={()=>addResourceLink('link')}>Add link</button><label className="hub-file-picker"><Upload size={15}/> Upload PDF<input type="file" accept="application/pdf,.pdf" onChange={e=>{void addPdf(e.target.files?.[0]);e.currentTarget.value=''}}/></label></div>{missingPdf && relatedResources.some(r=>r.id===missingPdf.id) && <div className="pdf-recovery" role="status">
    <b>{missingPdf.title} is not on this device.</b>
    <p>Backups contain the reference, not the PDF itself. {missingPdf.fileId?'Select the original file to reconnect it.':'Add the original PDF again.'}</p>
    {missingPdf.fileId && <label>Reconnect PDF<Input type="file" accept="application/pdf,.pdf" onChange={e=>{void reconnectPdf(missingPdf,e.target.files?.[0]);e.currentTarget.value=''}}/></label>}
  </div>}{resourceError&&<small className="hub-error" role="alert">{resourceError}</small>}</div><div className="hub-resource-list">{fileResources.map(r=>{const remotePdf=r.kind==='pdf'&&!r.fileId;return <article key={r.id} className="hub-resource"><span className="resource-icon">{r.kind==='pdf'?<FileText size={17}/>:<Link2 size={17}/>}</span><div><b>{r.title}</b><small>{r.kind==='pdf'?(remotePdf?'PDF link':'Local PDF'):'Reference link'}{r.subtopicId?` · ${topic.subtopics[Number(r.subtopicId.split(':').pop())-1]||'Subtopic'}`:' · Whole topic'}</small></div><div className="hub-resource-actions">{r.kind==='pdf'?<button onClick={()=>void previewPdf(r)}>Preview</button>:<a href={r.url} target="_blank" rel="noreferrer">Open <ExternalLink size={13}/></a>}</div><button className="resource-delete" aria-label={`Remove ${r.title}`} onClick={()=>setConfirmResourceId(r.id)}><Trash2 size={14}/></button>{confirmResourceId===r.id&&<div className="hub-delete-confirm" role="alert"><span>Remove this resource{r.kind==='pdf'?' and its local PDF file':''}?</span><button onClick={()=>setConfirmResourceId('')}>Cancel</button><button className="confirm" onClick={()=>void removeResource(r)}>Remove</button></div>}</article>})}{!fileResources.length&&<Empty className="hub-empty"><FileText size={22}/><b>No PDFs or links yet</b><span>Upload a PDF or add a link above.</span></Empty>}</div></>}</section></TabsContent>
  <TabsContent value="notes" className="hub-content hub-notes-layout"><section className="hub-panel"><div className="hub-section-head"><h2>Topic notes</h2></div><div className="hub-subtopic-select"><TopicPicker aria-label="Attach note to subtopic" value={noteSub} onValueChange={v=>{setNoteSub(v);setSelectedSub(v);if(v)p.onSelectSubtopic(v)}} groupLabel="Subtopics" options={subOptions}/></div>{noteId&&<div className={`hub-note-editor${draftNew?' is-new':''}`}><div className="hub-note-state">{draftNew?<span>Unsaved draft</span>:<span>Autosaves locally <button aria-label="Close note editor" onClick={()=>{setNoteId('');setNoteSub('');setNoteTitle('');setNoteBody('')}}><X size={15}/></button></span>}</div><NoteEditorFields title={noteTitle} body={noteBody} onTitle={setNoteTitle} onBody={setNoteBody} titleId="hub-note-title" bodyId="hub-note-body" titlePlaceholder="Note title" bodyPlaceholder="Capture an idea, question, or summary…" invalidTitle={draftNew&&draftAttempted&&!noteTitle.trim()} invalidBody={draftNew&&draftAttempted&&!noteBody.trim()}/>{draftNew&&<div className="hub-note-actions"><button type="button" className="secondary-action" onClick={cancelNewNote}>Cancel</button><button type="button" className="primary" onClick={saveNewNote}>Save Note</button></div>}</div>}<div className="hub-note-list">{relatedNotes.length>0&&<div className="hub-note-list-actions"><button type="button" className="primary" onClick={startNewNote}>New note</button></div>}{relatedNotes.map(n=><article key={n.id} className="hub-note-item"><button onClick={()=>editNote(n)}><b>{n.title}</b><span>{n.body||'No note text yet'}</span><small>{n.subtopicId?topic.subtopics[Number(n.subtopicId.split(':').pop())-1]||'Subtopic note':'Topic note'} · Updated {new Date(n.updatedAt).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'})}</small></button><button aria-label={`Delete ${n.title}`} onClick={()=>{if(noteId===n.id){discarded.current=n.id;setNoteId('');setNotice('')}p.onDeleteNote(n.id)}}><Trash2 size={14}/></button></article>)}{!relatedNotes.length&&!noteId&&<Empty className="hub-empty hub-empty-note"><NotebookPen size={22}/><button type="button" className="primary" onClick={startNewNote}>New note</button></Empty>}</div></section></TabsContent>
  </Tabs>
  {notice&&<div className="hub-live" role="status">{notice}</div>}
  <Dialog open={Boolean(pdfUrl)} onOpenChange={open=>{if(!open){setPdfUrl('');setPdfRemote(false)}}}>
    <DialogContent className="pdf-reader" showCloseButton={false} aria-describedby={undefined}>
      <header><DialogTitle>{pdfTitle}</DialogTitle>{pdfRemote?<a href={pdfUrl} target="_blank" rel="noreferrer">Open in new tab</a>:<a href={pdfUrl} download={`${pdfTitle}.pdf`}>Download PDF</a>}<DialogClose aria-label="Close PDF preview"><X size={18}/></DialogClose></header>
      {pdfUrl&&<iframe title={`${pdfTitle} PDF preview`} src={pdfUrl}/>}
    </DialogContent>
  </Dialog>
  <Dialog open={Boolean(playVideo)} onOpenChange={open=>{if(!open)setPlayVideo(null)}}>
    <DialogContent className="video-dialog" showCloseButton={false} aria-describedby={undefined}>
      <header><DialogTitle>{playVideo?.title||'Video'}</DialogTitle><DialogClose aria-label="Close video"><X size={18}/></DialogClose></header>
      {playVideo&&<div className="video-frame"><iframe src={`https://www.youtube-nocookie.com/embed/${playVideo.id}?autoplay=1&rel=0`} title={playVideo.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin"/></div>}
      {playVideo&&<a className="video-open-youtube" href={`https://www.youtube.com/watch?v=${playVideo.id}`} target="_blank" rel="noreferrer">Open on YouTube <ExternalLink size={14}/></a>}
    </DialogContent>
  </Dialog>
 </section>
}
