from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import threading,io,base64,json,math
from pathlib import Path
import pypdfium2 as pdf
from PIL import Image
from pypdf import PdfReader
lock=threading.Lock()
def render(raw):
    with lock:
        doc=pdf.PdfDocument(raw)
        try:
            if len(doc)!=1:return {'error':'请先将多页 PDF 拆分为单页设计稿'}
            page=doc[0]
            w,h=page.get_size()
            if not(1<w<5000 and 1<h<5000):return {'error':'PDF 版面大小超出范围'}
            info=PdfReader(io.BytesIO(raw)).pages[0]
            box=info.trimbox
            tw,th=map(float,(box.width,box.height))
            if page.get_rotation()%180:tw,th=th,tw
            if not 0<tw<=w+.05 or not 0<th<=h+.05:tw,th=w,h
            scale=min(340/72,math.sqrt(12000000/(w*h)))
            bitmap=page.render(scale=scale)
            im=bitmap.to_pil().convert('RGB')
            label=''
            # Exclude existing slug/crop marks when an explicit BleedBox exists.
            if '/BleedBox' in info and not page.get_rotation() and not info.cropbox.left and not info.cropbox.bottom:
                b=info.bleedbox
                if 0<=float(b.left)<float(b.right)<=w+.02 and 0<=float(b.bottom)<float(b.top)<=h+.02:
                    if h-float(b.top)>4:
                        strip=im.crop((0,0,im.width,max(1,int((h-float(b.top))*scale))))
                        bb=io.BytesIO();strip.save(bb,format='JPEG',quality=96)
                        label='data:image/jpeg;base64,'+base64.b64encode(bb.getvalue()).decode()
                    im=im.crop((float(b.left)*scale,(h-float(b.top))*scale,float(b.right)*scale,(h-float(b.bottom))*scale))
            buf=io.BytesIO();im.save(buf,format='JPEG',quality=98)
            return dict(label=label,w=round(tw*25.4/72,2),h=round(th*25.4/72,2),src='data:image/jpeg;base64,'+base64.b64encode(buf.getvalue()).decode())
        finally:doc.close()


from fastapi import FastAPI,Request,HTTPException
from fastapi.responses import FileResponse,Response
import subprocess,sys,asyncio
app=FastAPI(openapi_url=None,docs_url=None,redoc_url=None)
@app.get("/health")
def health():return {"ok":True}
@app.get("/")
@app.get("/29")
def home():return FileResponse("index.html")
@app.get("/ocr.js")
def ocr():return FileResponse("ocr.js")
gate=asyncio.Lock()
@app.post("/api/pdf")
async def convert(request:Request):
 if request.headers.get("origin") not in (None,"https://p29.fuyoupeng.net","https://fuyoupeng-p29.onrender.com","http://127.0.0.1:18229"):raise HTTPException(403)
 n=request.headers.get("content-length","")
 if not n.isdecimal() or len(n)>8 or not 0<int(n)<=12000000 or request.headers.get("transfer-encoding"):raise HTTPException(413)
 if gate.locked():return {"error":"服务忙，请稍后再试"}
 async with gate:
  raw=await request.body()
  if raw.startswith(b"%PDF-"):
   try:
    result=await asyncio.to_thread(subprocess.run,[sys.executable,"server.py"],input=raw,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,timeout=15,check=True)
    return Response(result.stdout,media_type="application/json")
   except subprocess.SubprocessError:pass
  return {"error":"无法解析此 PDF"}
if __name__=="__main__":
 if sys.platform=="linux":
  import resource
  resource.setrlimit(resource.RLIMIT_AS,(390000000,390000000))
 print(json.dumps(render(sys.stdin.buffer.read())))
