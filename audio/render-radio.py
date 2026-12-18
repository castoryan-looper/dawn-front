"""Bake the non-Mandarin faction radio for offline play.

Optional build tool. Run python audio/render-radio.py with numpy, scipy,
espeakng-loader 0.2.4 and imageio-ffmpeg installed. No player dependencies.
The two existing Chinese banks retain their own takes and timing.
"""
import ctypes as ct
import json
import subprocess
from pathlib import Path

import espeakng_loader as loader
import imageio_ffmpeg
import numpy as np
from scipy.signal import butter, sosfilt

root = Path(__file__).resolve().parent
folder = root / "net"
folder.mkdir(exist_ok=True)
scripts = json.loads((root / "phrases.json").read_text(encoding="utf-8-sig"))
units = [0,1,2,4,5,6,7,14,15,16,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,48,49,50,51,52,53]
# ID, script, synthesis voice, language tag, display name, pace, pitch.
# The language tag describes the language choice, not a native accent guarantee.
factions = [
    ("us","en","en-US","en-US","English · US",165,38),
    ("ru","ru","ru","ru","Русский",166,37),
    ("kp","ko","ko","ko-KP","조선말",154,34),
    ("africa","sw","sw","sw","Kiswahili",165,46),
    ("eu","fr","fr-BE","fr-BE","Français",157,45),
    ("in","hi","hi","hi","हिन्दी",154,42),
    ("sam","es","es-419","es-419","Español",168,42),
    ("gb","en","en-GB-x-rp","en-GB","English · UK",156,41),
    ("fr","fr","fr","fr-FR","Français",165,38),
    ("de","de","de","de","Deutsch",159,39),
    ("il","he","he","he","עברית",147,44),
    ("ir","fa","fa","fa","فارسی",161,39),
    ("sa","ar","ar","ar-SA","العربية",153,38),
    ("ae","ar","ar","ar-AE","العربية",165,45),
    ("br","pt","pt-BR","pt-BR","Português",161,46),
    ("ar","es","es-419","es-AR","Español",158,36),
    ("jp","ja","ja","ja","日本語",161,46),
    ("kr","ko","ko","ko-KR","한국어",168,47),
    ("tr","tr","tr","tr","Türkçe",161,41),
    ("pk","ur","ur","ur","اردو",146,48),
    ("au","en","en","en-AU","English · AU",173,45),
    ("eg","ar","ar","ar-EG","العربية",158,46),
    ("za","af","af","af","Afrikaans",163,40),
]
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
engine = loader.load_library()
rate = engine.espeak_Initialize(2,0,str(Path(loader.get_data_path()).parent).encode(),0x8000)
assert rate > 0
samples = []
band = butter(2,[185,4850],fs=rate,btype="bandpass",output="sos")

@ct.CFUNCTYPE(ct.c_int,ct.POINTER(ct.c_short),ct.c_int,ct.c_void_p)
def output(data,n,events):
    if data and n:
        samples.append(ct.string_at(data,2*n))
    return 0

engine.espeak_SetSynthCallback(output)

def synth(text,pace,pitch):
    samples.clear()
    engine.espeak_SetParameter(1,pace,0)
    engine.espeak_SetParameter(3,pitch,0)
    engine.espeak_SetParameter(4,44,0)
    words = text.encode("utf-8")
    if engine.espeak_Synth(words,len(words)+1,0,1,0,0x101,None,None):
        raise RuntimeError(text)
    data = np.frombuffer(b"".join(samples),dtype="<i2").astype(float)
    voiced = np.flatnonzero(abs(data)>85)
    if len(voiced)<50:
        raise RuntimeError("Silent line "+text)
    data = data[max(0,voiced[0]-300):voiced[-1]+650]
    filtered = sosfilt(band,data)
    signal = np.tanh(filtered/(np.sqrt(np.mean(filtered**2))*2.3))
    signal[600:] += .065*signal[:-600]
    signal[-140:] *= np.linspace(1,0,140)
    return (signal*25900).astype("<i2").tobytes()

def bake(entry):
    key,language,voice,tag,label,pace,pitch = entry
    if engine.espeak_SetVoiceByName(voice.encode()):
        raise RuntimeError(voice)
    script = scripts[language]
    lines = [variants.get(key,{}).get(i,l) for i,l in enumerate(script["lines"])]
    assert len(script["units"])==len(units) and len(lines)==22
    buf = bytearray(1200)
    cuts = []
    def record(words,delta,voice_offset):
        start = len(buf)
        buf.extend(synth(words,pace+delta,pitch+voice_offset))
        cuts.append([round(start/(2*rate),6),round((len(buf)-start)/(2*rate),6)])
        buf.extend(bytes(1710))
    for i,line in enumerate(lines):
        record(line,0,5 if 11<=i<=16 else 0)
    for i,(unit,call) in enumerate(zip(units,script["units"])):
        # Selection, movement and contact all have a crew-specific first read.
        for cue in [0,3,6]:
            phrase = call + ("、" if language=="ja" else ", ") + lines[cue]
            record(phrase,(i%4)*3-5,(i*7)%23-10)
    path = folder/(key+".ogg")
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),"-loglevel","error","-y",
        "-f","s16le","-ar",str(rate),"-ac","1","-i","pipe:0","-c:a","libopus",
        "-application","voip","-ar","24000","-b:a","16k",str(path)],input=buf,check=True)
    print(key,len(cuts),len(buf)//(rate*2),path.stat().st_size,flush=True)
    return dict(id=key,tag=tag,label=label,cuts=cuts)

if __name__=="__main__":
    catalog = [{"id":"cn","tag":"zh-CN","label":"普通话"}]+[bake(f) for f in factions]
    (root/"voices.json").write_text(json.dumps(dict(units=units,factions=catalog),ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf8")
