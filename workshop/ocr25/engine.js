const assets=/*assets*/
const bytes=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0))
ort.env.wasm.numThreads=1
ort.env.wasm.wasmPaths={'ort-wasm-simd.wasm':URL.createObjectURL(new Blob([bytes(assets.wasm)],{type:'application/wasm'}))}
const chars=['',...assets.dict,' ']
let sessions
async function predict(session,img,isDet){
 const {width:w,height:h}=img,n=w*h
 const pixels=img.getContext('2d').getImageData(0,0,w,h).data
 const data=new Float32Array(3*n)
 for(let k=0;k<3;k++){
  const mean=isDet?[.485,.456,.406][k]:.5,sd=isDet?[.229,.224,.225][k]:.5
  for(let i=0;i<n;i++)data[k*n+i]=(pixels[4*i+2-k]/255-mean)/sd
 }
 const out=await session.run({[session.inputNames[0]]:new ort.Tensor('float32',data,[1,3,h,w])})
 return out[session.outputNames[0]]
}
// Group connected pixels of the DB text map and expand to the full line.
function regions(map,w,h){
 const queue=new Int32Array(map.length),boxes=[]
 for(let s=0;s<map.length;s++){
  if(map[s]<.27)continue
  let l=w,r=0,t=h,b=0,j=0,n=1,sum=0
  queue[0]=s;sum+=map[s];map[s]=0
  while(j<n){
   const p=queue[j++],x=p%w,y=p/w|0
   l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
   for(const z of [p-w,p+w,p-1,p+1])if(map[z]>=.27){sum+=map[z];map[z]=0;queue[n++]=z}
  }
  const a=r-l+1,d=b-t+1
  if(n<12||a<5||d<3||a<d*.55||sum/n<.48)continue
  const pad=Math.max(2,.84*a*d/(a+d))
  boxes.push({x:Math.max(0,l-pad),y:Math.max(0,t-pad),right:Math.min(w,r+1+pad),bottom:Math.min(h,b+1+pad),rank:sum/n+((t<h*.2||b>h*.8)?.25:0)})
 }
 return boxes.sort((a,b)=>b.rank-a.rank).slice(0,48)
}
async function readArea(im,det,rec,left,top,width,height,corner){
 const scale=corner?1.5:Math.min(2,1088/Math.max(width,height))
 const dim=d=>Math.max(32,Math.round(d*scale/32)*32)
 const w=dim(width),h=dim(height),img=new OffscreenCanvas(w,h),g=img.getContext('2d')
 g.fillStyle='white';g.fillRect(0,0,w,h);g.drawImage(im,left,top,width,height,0,0,w,h)
 const map=await predict(det,img,true)
 const lines=[]
 for(const box of regions(map.data,w,h).slice(0,corner?8:48)){
  // A clipped prefix can turn a denial into an apparent label.
  if(left&&box.x<3||top&&box.y<3||left+width<im.width&&box.right>w-3||top+height<im.height&&box.bottom>h-3)continue
  const x=(left+box.x*width/w)/im.width,y=(top+box.y*height/h)/im.height
  const a=(box.right-box.x)*width/w/im.width,b=(box.bottom-box.y)*height/h/im.height
  const cw=Math.max(32,Math.min(960,Math.ceil(48*a*im.width/(b*im.height))))
  const crop=new OffscreenCanvas(cw,48),ctx=crop.getContext('2d')
  ctx.fillStyle='white';ctx.fillRect(0,0,cw,48)
  ctx.drawImage(im,x*im.width,y*im.height,a*im.width,b*im.height,0,0,cw,48)
  const {data,dims}=await predict(rec,crop,false)
  let prev=-1,txt='',score=0,count=0
  for(let i=0;i<data.length;i+=dims[2]){
   let top=0
   for(let k=1;k<dims[2];k++)if(data[i+k]>data[i+top])top=k
   if(top&&prev!==top){txt+=chars[top]||'';score+=data[i+top];count++}
   prev=top
  }
  if(txt.trim()&&score/count>.44)lines.push({txt,score:score/count,x,y,a,b,corner})
 }
 return lines.sort((a,b)=>a.y-b.y||a.x-b.x)
}
async function recognize(im,det,rec){
 const {width:w,height:h}=im,aspect=w/h
 const full=await readArea(im,det,rec,0,0,w,h,false)
 const first=evidence(full,aspect)
 // Very small detections can be padded by several source pixels. Refine these too.
 if(Math.max(w,h)<=720||first.some(l=>l.b*h*1088/Math.max(w,h)>=18))return full
 const width=Math.min(w,512),height=Math.min(h,160)
 for(const top of new Set([h-height,0]))for(const left of new Set([w-width,0])){
  const local=await readArea(im,det,rec,left,top,width,height,true)
  const hits=evidence(local,aspect)
  if(!hits.length)continue
  // Keep other full-frame text but replace overlapping low-resolution readings.
  const rest=full.filter(l=>!hits.some(r=>l.x<r.x+r.a&&r.x<l.x+l.a&&l.y<r.y+r.b&&r.y<l.y+l.b))
  const merged=[...rest,...hits]
  if(evidence(merged,aspect).length)return merged
 }
 return full
}
onmessage=async({data:im})=>{
 try{
  sessions??=Promise.all(['det','rec'].map(key=>ort.InferenceSession.create(bytes(assets[key]),{executionProviders:['wasm']})))
  postMessage({lines:await recognize(im,...await sessions)})
 }catch(e){postMessage({error:String(e)})}finally{im.close()}
}
