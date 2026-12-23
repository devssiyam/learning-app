from __future__ import annotations
import json,re,sys,uuid
from pathlib import Path
src=Path(sys.argv[1] if len(sys.argv)>1 else '/home/user/uploads/Zero_to_job_ready_v1.0.md')
out=Path(sys.argv[2] if len(sys.argv)>2 else 'src/content/curriculum.json')
existing_ids={}
try:
    existing=json.loads(Path('src/content/curriculum.json').read_text(encoding='utf-8'))
    existing_ids={t['code']:t['id'] for p in existing for m in p['modules'] for t in m['topics'] if t.get('id')}
except (FileNotFoundError,KeyError,TypeError,ValueError):
    pass
lines=src.read_text(encoding='utf-8').splitlines()
phases=[]; phase=None; module=None; topic=None
phase_re=re.compile(r'^# PHASE\s+(\d+)\s+[—–-]\s+(.+?)\s*$')
mod_re=re.compile(r'^### Module\s+(\d+\.\d+)\s+[—–-]\s+(.+?)\s*$')
topic_re=re.compile(r'^\*\*(\d+\.\d+\.\d+)\s+[—–-]\s+(.+?)\*\*\s*\(~([\d.]+)\s*h\)\s*$')
def clean_inline(text):
    text=re.sub(r'\*\*(.*?)\*\*',r'\1',text)
    text=re.sub(r'`([^`]*)`',r'\1',text)
    text=re.sub(r'\*([^*]+)\*',r'\1',text)
    return text.strip()
def weeks_hours(text):
    w=re.search(r'Weeks?\s+(\d+)(?:\s*[–—-]\s*(\d+))?',text,re.I)
    h=re.search(r'~?([\d.]+)\s*h\b',text,re.I)
    return ([int(w.group(1)),int(w.group(2) or w.group(1))] if w else None,float(h.group(1)) if h else None)
for i,line in enumerate(lines):
    line=line.strip()
    if line.startswith('# PART III') or line.startswith('# APPENDIX'):
        break
    match=phase_re.match(line)
    if match:
        num=int(match.group(1)); name=match.group(2).strip()
        meta=lines[i+1].strip().strip('*') if i+1<len(lines) else ''
        week_range,hours=weeks_hours(meta)
        text=meta.lower()
        track='parallel' if 'parallel' in text else 'side' if 'side focus' in text or 'side track' in text else 'main'
        phase={'num':num,'name':name,'part':'core' if num<=9 else 'extension','track':track,'extension':num>=10,'weeks':week_range or [1,1],'hours':round(hours or 0),'modules':[]}
        phases.append(phase);module=None;topic=None
        continue
    match=mod_re.match(line)
    if match and phase:
        ident,name=match.groups();meta=lines[i+1].strip().strip('*') if i+1<len(lines) else ''
        week_range,hours=weeks_hours(meta)
        level_match=re.search(r'Level\s+(\d/5)\s*[—–-]\s*([^*]+)',meta)
        module={'id':ident,'name':name.strip(),'weeks':week_range or phase['weeks'],'hours':round(hours or 0),'levelName':level_match.group(2).strip() if level_match else '','build':None,'buildLabel':None,'topics':[]}
        phase['modules'].append(module);topic=None
        continue
    match=topic_re.match(line)
    if match and module:
        code,name,hours=match.groups();topic={'id':existing_ids.get(code) or 'topic-'+str(uuid.uuid4()),'code':code,'title':clean_inline(name),'hours':round(float(hours),2),'subtopics':[]}
        module['topics'].append(topic)
        continue
    if line.startswith('**Build:**') or line.startswith('**Deliverable:**') or line.startswith('**Target:**'):
        if module:
            label=re.match(r'^\*\*(Build|Deliverable|Target):\*\*',line).group(1)
            module['buildLabel']=label
            module['build']=clean_inline(re.sub(r'^\*\*(?:Build|Deliverable|Target):\*\*\s*','',line).strip())
        topic=None
        continue
    if line.startswith('- ') and topic:
        topic['subtopics'].append(clean_inline(line[2:].strip()))
    elif line.startswith('**') and not topic_re.match(line):
        # Headers such as Topics or a new metadata section end the current topic body.
        if line.startswith('**Topics:**') or line.startswith('**Deliverable:**') or line.startswith('**Build:**') or line.startswith('**Target:**'):
            topic=None
    elif not line:
        pass
# Patch phase metadata from program-level Appendix for the parallel core track; structural source is explicit.
# Keep exact text data from the phase/module/topic sections above.
if not phases: raise SystemExit('No curriculum phases parsed')
counts=(len(phases),sum(len(x['modules']) for x in phases),sum(len(m['topics']) for x in phases for m in x['modules']))
if counts!=(15,33,137): raise SystemExit(f'Curriculum validation failed: expected (15, 33, 137), found {counts}')
hour_counts=(sum(p['hours'] for p in phases if not p['extension']),sum(p['hours'] for p in phases if p['extension']),sum(p['hours'] for p in phases))
if hour_counts!=(715,190,905): raise SystemExit(f'Program hours validation failed: expected (715, 190, 905), found {hour_counts}')
if [p['num'] for p in phases]!=list(range(1,16)): raise SystemExit('Phase sequence validation failed')
for ph in phases:
    if ph['num']==9: ph['track']='parallel'
    if ph['num'] in (6,7,8): ph['track']='side'
    if ph['num']>=10: ph['extension']=True;ph['part']='extension'
    name=ph['name'].lower()
    if ph['track']=='side': track_id='system-design' if 'system design' in name else 'generative-ai' if 'generative ai' in name else 'career'
    elif ph['track']=='parallel': track_id='dsa' if 'dsa' in name else 'career'
    else: track_id='fullstack'
    ph['trackId']=track_id
    for mod in ph['modules']:
        mod['trackId']=track_id
        for t in mod['topics']: t['trackId']=track_id
# Subtopic keys are stable across label edits and tied to the preserved opaque Topic ID.
for ph in phases:
    for mod in ph['modules']:
        for t in mod['topics']:
            t['subtopicIds']=[f"{t['id']}:subtopic:{i+1}" for i,_ in enumerate(t['subtopics'])]
out.parent.mkdir(parents=True,exist_ok=True)
out.write_text(json.dumps(phases,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print('Validated 15 phases · 33 modules · 137 topics · 715 core + 190 optional extension = 905 hours')
for ph in phases:
    print(ph['num'],ph['name'],ph['weeks'],ph['hours'],len(ph['modules']),sum(len(m['topics']) for m in ph['modules']))
