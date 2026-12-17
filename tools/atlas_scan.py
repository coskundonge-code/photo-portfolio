"""Offline contact-sheet triage. Never uploads, alters or deletes photographs."""
import argparse, hashlib, json, math, os, sqlite3, sys, urllib.request
from pathlib import Path
from datetime import datetime
import numpy as np
import onnxruntime as ort
from PIL import Image, ImageOps
from tokenizers import Tokenizer
try:
    from pillow_heif import register_heif_opener
    register_heif_opener()
except ImportError:
    pass

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / '.atlas-preview'
MODEL = CACHE / 'clip'
REV = '6b7c523703ae26e39be4b03774966f8571c7f523'
FILES = {
 'vision_model_quantized.onnx':'583fd1110a514667812fee7d684952aaf82a99b959760c8d7dca7e0ab9839299',
 'text_model_quantized.onnx':'73baab855d406190da9faa498cfedf65f15cf309f4cc7385b7b032e6d08e5c3a',
 'tokenizer.json':'f7f3b7af117d467b58374797691a6438d3e6b9e9cef800dfd5dced7f697a90cd'
}
# Outputs are suggestions. CLIP similarity is neither a probability nor proof of geography.
TAGS = {
 'architecture':'architecture, buildings, carved temple ruins or monuments',
 'portrait':'a close up portrait of a person',
 'craft':'an artisan making things by hand, a traditional workshop, copperware',
 'water':'boats, waterfront or a fishing village on water',
 'nature':'a natural landscape, trees, mountains or animals',
 'street':'street life, people moving through a town or market'
}
LANDMARKS = {
 'p118':'Angkor Wat temple towers reflected in a pond in Cambodia',
 'p117':'the giant carved stone faces of Bayon, Angkor Thom near Siem Reap',
 'p63':'Sugarloaf, Rio de Janeiro skyline from above, Brazil',
 'p87':'the snowy cone of Mount Fuji in Japan',
 'p84':'red torii gates at Fushimi Inari in Kyoto Japan',
 'p86':'Tokyo Tower and the Tokyo urban skyline at night in Japan',
 'p85':'Osaka castle or Dotonbori in Osaka Japan',
 'p14':'hot air balloons above fairy chimneys in Cappadocia Turkey',
 'p7':'Istanbul Bosphorus skyline, Hagia Sophia and minarets',
 'p15':'the library of Celsus at Ephesus in Turkey',
 'p17':'white terraces and turquoise pools at Pamukkale in Turkey',
 'p100':'a narrow canal lined with coconut palms and a sampan in the Mekong delta in Vietnam',
 'p99':'limestone karst islands in Ha Long Bay Vietnam',
 'p103':'Iguazu waterfalls panorama',
 'p49':'Stonehenge megaliths',
 '':'a portrait, ordinary street, forest, lake, workshop or place without a distinctive landmark'
}
STYLE = ['an outstanding fine art travel photograph with strong composition, subject and lighting',
         'an ordinary snapshot with distracting elements, accidental framing or motion blur']
PLACES = json.loads((ROOT/'seyir-defteri/data/seed.json').read_text(encoding='utf8'))['places']
PLACES_BY_ID = {p['id']:p for p in PLACES}
EXTS={'.jpg','.jpeg','.webp','.tif','.tiff','.heic','.heif','.png','.avif'}

def sha(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()

def prepare():
    MODEL.mkdir(exist_ok=True,parents=True)
    for name,digest in FILES.items():
        path=MODEL/name
        if not path.exists():
            url='https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/'+REV+'/'+('onnx/' if name.endswith('onnx') else '')+name
            tmp=path.with_suffix('.part')
            urllib.request.urlretrieve(url,tmp)
            if sha(tmp)!=digest: raise ValueError('Model checksum mismatch: '+name)
            tmp.replace(path)
        if sha(path)!=digest: raise ValueError('Model checksum mismatch: '+name)

def engine():
    prepare()
    options=ort.SessionOptions()
    options.intra_op_num_threads=min(os.cpu_count() or 2,6)
    options.inter_op_num_threads=1
    def session(k):
        return ort.InferenceSession(str(MODEL/(k+'_model_quantized.onnx')),sess_options=options,providers=['CPUExecutionProvider'])
    tokenizer=Tokenizer.from_file(str(MODEL/'tokenizer.json'))
    tokenizer.enable_padding(pad_id=49407,pad_token='<|endoftext|>')
    labels=['a photo of '+s for s in [*TAGS.values(),*LANDMARKS.values()]]+STYLE
    tokens=np.array([enc.ids for enc in tokenizer.encode_batch(labels)],dtype=np.int64)
    text=session('text').run(None,{'input_ids':tokens})[0]
    text/=np.linalg.norm(text,axis=1,keepdims=True)
    vision=session('vision')
    def infer(pixels):
        vec=vision.run(None,{'pixel_values':np.stack(pixels)})[0]
        vec/=np.linalg.norm(vec,axis=1,keepdims=True)
        return vec@text.T
    return infer

def gps_hint(info):
    def angle(values,ref):
        return sum(float(v)/60**i for i,v in enumerate(values))*(-1 if ref in ['S','W'] else 1)
    lat,lon=angle(info[2],info[1]),angle(info[4],info[3])
    def km(p):
        a,b=math.radians(lat),math.radians(p['lat'])
        h=math.sin((a-b)/2)**2+math.cos(a)*math.cos(b)*math.sin(math.radians(p['lng']-lon)/2)**2
        return 12742*math.asin(math.sqrt(min(h,1)))
    p=min(PLACES,key=km)
    if km(p)<25: return p['id']

def process(img):
    meta={}
    try:
        exif=img.getexif()
        details=exif.get_ifd(34665)
        if 272 in exif: meta['camera']=str(exif[272]).strip()
        if 42036 in details: meta['lens']=str(details[42036]).strip()
        if 36867 in details: meta['date']=datetime.strptime(str(details[36867])[:10],'%Y:%m:%d').date().isoformat()
        if 34853 in exif: meta['point']=gps_hint(exif.get_ifd(34853))
    except (TypeError,ValueError,KeyError,ZeroDivisionError,IndexError):
        pass
    img.draft('RGB',(640,640))
    frame=ImageOps.exif_transpose(img).convert('RGB')
    tiny=ImageOps.fit(frame,(224,224),method=Image.Resampling.BICUBIC)
    a=np.asarray(tiny,dtype=np.float32)/255
    gray=a.mean(axis=2)
    meta['dark']=bool(gray.mean()<.025 or gray.std()<.02)
    meta['signature']=hashlib.sha256(frame.resize((32,32)).tobytes()).hexdigest()[:24]
    a-=[.48145466,.4578275,.40821073]
    a/=[.26862954,.26130258,.27577711]
    return a.transpose(2,0,1),meta

def describe(meta,scores):
    meta['tag']=list(TAGS)[scores[:len(TAGS)].argmax()]
    loc=scores[len(TAGS):-2]
    idx=loc.argmax()
    if meta.get('point'): meta['source']='gps-nearby'
    elif list(LANDMARKS)[idx] and loc[idx]>.235 and loc[idx]-loc[-1]>.023 and loc[idx]-np.partition(loc,-2)[-2]>.012:
        meta.update(point=list(LANDMARKS)[idx],source='visual')
    if meta.get('point'): meta['cc']=PLACES_BY_ID[meta['point']]['cc']
    meta['rank']=round(float(scores[-2]-scores[-1])*100,3)
    return meta

def scan(folder,dest):
    run=engine()
    db=sqlite3.connect(CACHE/'index.sqlite')
    db.execute('create table if not exists frames (id text primary key, result text not null)')
    scanned=0
    batch=[]
    seen={}
    def flush():
        if not batch: return
        values=run([v[1] for v in batch])
        for (key,_,meta),scores in zip(batch,values):
            db.execute('insert or replace into frames values (?,?)',(key,json.dumps(describe(meta,scores))))
        db.commit()
        batch.clear()
    paths=sorted(p for p in folder.rglob('*') if p.suffix.lower() in EXTS and p.is_file() and not p.is_symlink())
    rows=[]
    for path in paths:
        try:
            key=sha(path)
            if not db.execute('select 1 from frames where id=?',(key,)).fetchone() and key not in seen:
                with Image.open(path) as img: pixels,meta=process(img)
                batch.append((key,pixels,meta))
                if len(batch)>=8: flush()
            rows.append((path.name,key))
            seen[key]=True
            scanned+=1
            if scanned%100==0: print(f'{scanned}/{len(paths)}',flush=True)
        except (OSError,Image.DecompressionBombError,ValueError) as exc:
            print('Skipped',path.name,type(exc).__name__,file=sys.stderr)
    flush()
    index={}
    for name,key in rows:
        meta=json.loads(db.execute('select result from frames where id=?',(key,)).fetchone()[0])
        index[key]={'name':name,**meta}
    db.close()
    repeats=set()
    for item in sorted(index.values(),key=lambda d:-d['rank']):
        sig=item.pop('signature')
        item['repeat']=sig in repeats
        repeats.add(sig)
    dest.write_text(json.dumps(index,ensure_ascii=False),encoding='utf8')
    print(f'{len(rows)} images, {len(index)} unique files, {len(repeats)} different thumbnails. {dest}')

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder',type=Path)
    args=parser.parse_args()
    if not args.folder.is_dir():parser.error('Select a photo folder')
    scan(args.folder,CACHE/'secki.json')
