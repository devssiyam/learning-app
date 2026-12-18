export type TrackId = 'fullstack'|'dsa'|'generative-ai'|'system-design'|'career'
export type Topic = { id:string; trackId?:TrackId; code:string; title:string; hours:number; subtopics:string[]; subtopicIds?:string[] }
export type Resource = {id:string;topicId:string;subtopicId?:string;title:string;kind:'youtube'|'link'|'pdf';url?:string;fileId?:string;createdAt:number}
export type Module = { id:string; trackId?:TrackId; name:string; weeks:[number,number]; hours:number; levelName:string; build?:string|null; buildLabel?:'Build'|'Deliverable'|'Target'|null; topics:Topic[] }
export type Phase = { num:number; name:string; part:string; track:string; trackId?:TrackId; extension:boolean; weeks:[number,number]; hours:number; modules:Module[] }
