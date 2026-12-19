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
            scale=min(340/72,math.sqrt(24000000/(w*h)))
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

class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=self.path.split('?')[0]
  if path not in ('/','/29','/ocr.js'):return self.send_error(404)
  js=path=='/ocr.js'
  self.respond(Path('ocr.js' if js else 'index.html').read_bytes(),'application/javascript' if js else 'text/html; charset=utf-8')
 def respond(self,data,mime):
  self.send_response(200)
  self.send_header('Content-Type',mime)
  self.send_header('Content-Length',str(len(data)))
  self.end_headers()
  self.wfile.write(data)
 def do_POST(self):
  if self.path!='/api/pdf' or self.headers.get('Origin') not in (None,'http://127.0.0.1:18229'):return self.send_error(403)
  try:
   n=int(self.headers.get('Content-Length','0'))
   if not 0<n<=31457280:return self.send_error(413)
   result=render(self.rfile.read(n))
  except Exception:result={'error':'无法解析此 PDF'}
  self.respond(json.dumps(result).encode(),'application/json')
if __name__=='__main__':ThreadingHTTPServer(('127.0.0.1',18229),Handler).serve_forever()
