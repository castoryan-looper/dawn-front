"""Offline neural cast for Dawn Front. See audio/README.md for model names.
Only call sheets, edit points and the resulting Opus recordings ship to players.
"""
import argparse
import hashlib
import json
import os
import subprocess
from pathlib import Path

import imageio_ffmpeg
import numpy as np
from scipy.signal import butter, sosfilt, resample_poly

root = Path(__file__).resolve().parent
cast = json.loads((root / 'cast.json').read_text('utf8'))
scripts = json.loads((root / 'phrases.json').read_text('utf8'))
# Nine field operators and one command voice, in cast.json order.
voices = ['M1', 'M3', 'M5', 'F2', 'M4', 'M2', 'F3', 'F1', 'F5', 'F4']
chinese = [71, 85, 66, 15, 91, 79, 28, 9, 45, 33]
speeds = [1.13, 1.00, 1.04, 1.13, .99, 1.05, 1.10, 1.07, 1.09, 1.00]
# Control, naval, named select/move/attack triplets, then a bank per role.
network = [11,12,13,14,15,16,19,20,21,18]
personal = [1,2,4,5,7,8,9,10,11,17,18,22,23,24,25]
phonetic = {'ur':'hi','he':'tr','sw':'it','fa':'tr','af':'nl'}
variants = {
    "kp": {0:"준비됐습니다",1:"명령 주십시오",3:"전진합니다",7:"목표 포착",14:"지휘소입니다",15:"승리했습니다"},
    "au": {0:"Good to go",1:"Send it",3:"On the move",5:"No worries",14:"Command here",15:"Job done"},
    "gb": {0:"At the ready",1:"Receiving",3:"Moving now",5:"Right away",14:"Command standing by",15:"Objective secured"},
    "us": {0:"Reporting in",1:"Copy",4:"Oscar Mike",14:"Command online"},
    "eu": {0:"Opérationnel",2:"À vos ordres",3:"En mouvement",14:"Commandement allié en ligne"},
    "ar": {0:"A sus órdenes",3:"Avanzamos",4:"Allá vamos",14:"Comando en línea"},
    "ae": {0:"نَحْنُ جاهِزون",1:"نَسْمَعُك",3:"تَمّ التَّحَرُّك",14:"مَرْكَزُ القِيادَة جاهِز"},
    "eg": {0:"تَمام",1:"مَعَاك",3:"نِتْحَرَّك",4:"في السِّكَّة",14:"القِيادَة مَعَاك"},
}

# Some very short exclamations are barely audible for individual voices.
# Prefer complete, idiomatic acknowledgements over boosting a weak utterance.
retakes = {
    ("ru",3,8):"Цель вижу, открываю огонь", ("ru",5,8):"Открываем огонь",
    ("in",5,8):"निशाना लगाकर फायर करो",
    ("fr",3,1):"Je vous écoute", ("fr",3,25):"On riposte tout de suite",
    ("fr",5,8):"Ouvrez le feu", ("za",3,8):"Maak vuur op die teiken",
}

def setup(models, mandarin):
    global engine, styles
    if mandarin:
        import sherpa_onnx as sherpa
        d = models/'kokoro-int8-multi-lang-v1_1'
        cfg = sherpa.OfflineTtsKokoroModelConfig(
            model=str(d/'model.int8.onnx'), voices=str(d/'voices.bin'),
            tokens=str(d/'tokens.txt'), data_dir=str(d/'espeak-ng-data'),
            lexicon=str(d/'lexicon-zh.txt'))
        engine = sherpa.OfflineTts(sherpa.OfflineTtsConfig(
            model=sherpa.OfflineTtsModelConfig(kokoro=cfg,num_threads=2)))
    else:
        from supertonic import TTS
        engine = TTS(model_dir=models/'supertonic-3',auto_download=False,
                     intra_op_num_threads=1,inter_op_num_threads=1)
        styles = {v:engine.get_voice_style(voice_name=v) for v in voices}

def perform(text, role, speed, lang, voice, seed):
    if lang=='zh':
        out = engine.generate(text,sid=chinese[role],speed=speed)
        audio = np.asarray(out.samples)
    else:
        np.random.seed(seed)
        audio, _ = engine.synthesize(text,styles[voice],total_steps=5,
            speed=speed,lang=phonetic.get(lang,lang))
        audio=audio.ravel()
    rate=engine.sample_rate
    if rate!=24000:
        audio=resample_poly(audio,24000//np.gcd(rate,24000),rate//np.gcd(rate,24000))
    assert np.isfinite(audio).all() and np.max(abs(audio))>.002, (lang,text)
    # Keep word onsets and breathing space; do not bake the radio into the voice.
    active=np.flatnonzero(abs(audio)>np.max(abs(audio))*.012)
    audio=audio[max(0,active[0]-1450):active[-1]+2650]
    audio=sosfilt(butter(2,78,'highpass',fs=24000,output='sos'),audio)
    rms=np.sqrt(np.mean(audio*audio))
    audio=.82*np.tanh(audio*.248/max(rms,.002))
    fade=min(275,len(audio)//3)
    audio[:fade]*=np.linspace(0,1,fade)
    audio[-fade:]*=np.linspace(1,0,fade)
    if not (6000<len(audio)<24000*6) or np.mean(audio*audio)<.05**2:
        raise ValueError((lang,voice,text,len(audio)))
    return (audio*32767).astype('<i2').tobytes()

def record(args,idx,shard=0,parts=1):
    info=cast['sides'][idx]
    key=info['id']
    lang=info['tag'].split('-')[0]
    src=scripts[lang].get('reading',scripts[lang])
    lines=list(src["lines"])
    for i,text in variants.get(key,{}).items():
        lines[i]=text
    # Keep each operator recognizable in repeated acknowledgements and in distress.
    rot={'gb':1,'au':3,'eu':2,'kp':1,'ar':2,'ae':2,'eg':3}.get(key,0)
    palette=[]
    for v in voices:
        palette.append(v[0]+str((int(v[1])-1+rot)%5+1))
    roster=cast['units'][:37 if idx else 38]
    directory=args.cache/key
    directory.mkdir(parents=True,exist_ok=True)
    pcm=bytearray(2400)
    cuts=[]
    def order(cue,role,unit=None):
        text=src['distress'][role][cue-22] if cue>=22 and 'distress' in src else lines[cue]
        if unit is None:
            text=retakes.get((key,role,cue),text)
        if unit is not None:
            if lang=='zh':
                text=src['takes'][str(roster[unit])][cue//3]
            else:
                name=src['units'][unit]
                text=name+('、' if lang=='ja' else ', ')+text
        urgent=cue in (6,7,8,11,12,22,23,24,25)
        if lang!='zh':
            if lang in ('he','fa'):text=text.replace("sh","ş").replace("Sh","Ş").replace("ch","ç").replace("kh","h")
            if lang=='ar' and key in ('ae','eg') and cue<4:
                text=text.replace('ّ','')
            text=text.rstrip(' !。！.')+('!' if urgent else '.')
        speed = speeds[role] * (1.1 if urgent else 1) * (1+(idx%5-2)*.012)
        if lang=='zh':speed*=.985
        if lang=='ja':speed*=.94
        voice=palette[role]
        sig=hashlib.sha256(f"{lang}-{text}-{role}-{voice}-{speed}-v1".encode()).hexdigest()[:12]
        cache=directory/f"{len(cuts):03}-{sig}.pcm"
        if parts > 1 and len(cuts)%parts !=shard:
            cuts.append(None)
            return
        if not cache.exists():
            for retry in range(3):
                try:
                    data=perform(text,role,speed+retry*.025,lang,voice,int(sig[:7],16)+retry)
                    cache.write_bytes(data)
                    break
                except (AssertionError,ValueError) as e:
                    if retry==2:raise
        data=cache.read_bytes()
        cuts.append([round(len(pcm)/48000,6),round(len(data)/48000,6)])
        pcm.extend(data)
        pcm.extend(bytes(3360))
    for cue,role in zip(network,[9,9,9,9,9,9,2,2,6,4]):order(cue,role)
    for unit,_ in enumerate(roster):
        for cue in [0,3,6]:order(cue,cast["roles"][unit],unit)
    first_role=len(cuts)
    for role in range(9):
        for cue in personal:order(cue,role)
    if parts>1:return
    dest=root/'net'/(key+'.ogg')
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-loglevel','error','-y',
        '-f','s16le','-ar','24000','-ac','1','-i','pipe:0','-c:a','libopus',
        '-application','voip','-b:a','20k',str(dest)],input=pcm,check=True)
    entry=dict(**info,actor=chinese if lang=='zh' else palette,roleStart=first_role,cuts=cuts)
    (args.cache/(key+'.json')).write_text(json.dumps(entry,ensure_ascii=False),encoding='utf8')
    print(key,len(cuts),round(len(pcm)/48000),flush=True)

def worker(job):
    args,index,shard,parts=job
    global is_zh
    if 'engine' not in globals() or is_zh!=(index==0):
        is_zh=index==0
        setup(args.models,is_zh)
    record(args,index,shard,parts)

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument('models',type=Path)
    parser.add_argument('cache',type=Path)
    parser.add_argument('--jobs',type=int,default=6)
    parser.add_argument('--only',nargs='+')
    opts=parser.parse_args()
    wanted=[i for i,s in enumerate(cast['sides']) if not opts.only or s["id"] in opts.only]
    shards=min(4,opts.jobs)
    tasks=[(opts,0,i,shards) for i in range(shards)] if 0 in wanted else []
    import multiprocessing as mp
    with mp.get_context('spawn').Pool(opts.jobs) as pool:
        pool.map(worker,tasks+[(opts,i,0,1) for i in wanted if i],chunksize=1)
    if 0 in wanted and shards>1:record(opts,0)
    meta=[opts.cache/(s['id']+'.json') for s in cast['sides']]
    if all(f.exists() for f in meta):
        data=dict(units=cast['units'],roles=cast['roles'],network=network,personal=personal,
            factions=[json.loads(f.read_text('utf8')) for f in meta])
        (root/'voices.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
