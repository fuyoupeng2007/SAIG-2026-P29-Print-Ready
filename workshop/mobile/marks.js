const pt=v=>+(v*72/25.4).toFixed(5)
function dimensions(o,marked=false){
 const {aw,ah}=geometry(o)
 const x=marked?7:0,top=marked?17:0
 return {aw,ah,x,top,W:aw+2*x,H:ah+top+x}
}
function band(o){
 const {W}=dimensions(o,true),w=W-6,h=10
 const k=Math.min(20,9600/w),c=canvas(Math.ceil(w*k),Math.max(1,Math.round(h*k))),g=c.getContext('2d')
 g.scale(c.width/w,c.height/h)
 g.fillStyle='#eef3f2';g.fillRect(0,0,w,h)
 const font=(s,bold)=>g.font=(bold?'700 ':'500 ')+s+'px "Microsoft YaHei",sans-serif'
 const draw=(t,x,y,cap,s,color,bold=true)=>{
  font(s,bold);g.textBaseline='middle';g.fillStyle=color;g.fillText(t,x,y,Math.max(.1,cap))
 }
 const a=o.w+' × '+o.h+' mm',b='出血 '+o.b+' mm',p=o.dpi+' ppi'
 font(3.1,true)
 const left=Math.min(w*.32,Math.max(16,g.measureText(o.id).width+5))
 g.fillStyle='#13483f';g.fillRect(0,0,left,h)
 const id=Array.from(o.id)
 if(id.length>10&&g.measureText(o.id).width>left){
  const mid=Math.ceil(id.length/2)
  draw(id.slice(0,mid).join(''),1,2.7,left-2,2.35,'#fff');draw(id.slice(mid).join(''),1,7.2,left-2,2.35,'#fff')
 }else draw(o.id,Math.min(2,left*.09),5,left*.82,3.1,'#fff')
 const s=left+1.8,rest=w-s-1.4
 if(rest>=72&&o.mat.length<10){
  let pos=s
  for(const [t,f,sz] of [[a,.31,3.2],[o.mat,.32,3.1],[b,.22,2.75],[p,.15,2.55]]){
   draw(t,pos,5,rest*f-.85,sz,'#153c36',t!==p);pos+=rest*f
  }
 }else{
  draw(a+'    /    '+o.mat,s,2.65,rest,2.8,'#133c35')
  draw(b+'    ·    '+p,s,7.25,rest,2.45,'#36554f',false)
 }
 return c
}
function marks(o){
 const {W,H,x,top}=dimensions(o,true),lines=[]
 for(const u of [x+o.b,W-x-o.b])for(const v of [x+o.b,H-top-o.b]){
  lines.push([u<W/2?1:W-1,v,u<W/2?6:W-6,v],[u,v<H/2?1:H-top+1,u,v<H/2?6:H-top+6])
 }
 return lines
}
function renderPage(o,marked=false,art=paint(o,true)){
 if(!marked)return art
 const {W,H,aw,ah,x,top}=dimensions(o,true),d=Math.min(20,2160/Math.max(W,H))
 const c=canvas(Math.round(W*d),Math.round(H*d)),g=c.getContext('2d')
 g.scale(c.width/W,c.height/H)
 g.fillStyle='white';g.fillRect(0,0,W,H)
 g.drawImage(art,x,top,aw,ah);g.drawImage(band(o),3,.6,W-6,10)
 g.lineWidth=Math.max(.18,1.5/d);g.strokeStyle='#111'
 for(const [u,v,r,t] of marks(o)){g.beginPath();g.moveTo(u,H-v);g.lineTo(r,H-t);g.stroke()}
 return c
}
function fileBase(o){
 const stock=o.mat.normalize('NFKC').replace(/[\\/:*?"<>|\u0000-\u001F]+/g,'-').trim()
 return o.id+'_'+o.w+'×'+o.h+'mm_'+stock+'_出血'+o.b+'mm_'+o.dpi+'ppi'
}
const variant=marked=>marked?'标识稿':'纯打印稿'
function productionName(o,marked=false){
 if(!items.includes(o)||stateOf(o).group!=='可出稿')throw Error('请先核对物料编号和规格')
 return fileBase(o)+'_'+variant(marked)+'.pdf'
}
function press(o,marked=false,art=paint(o,false)){
 if(!geometry(o).pass)throw Error('请先完成印前检查')
 const {W,H,aw,ah,x,top}=dimensions(o,marked)
 const box=(m,n=m)=>[m,m,W-m,H-n].map(pt).join(' ')
 const draw=(name,w,h,x,y)=>'q '+[w,0,0,h,x,y].map(pt).join(' ')+' cm /'+name+' Do Q\n'
 let ops=draw('Artwork',aw,ah,x,x)
 if(marked){
  ops+=draw('Label',W-6,10,3,H-10.6)+'0 G 0.5 w\n'
  for(const [u,v,r,t] of marks(o))ops+=[u,v].map(pt).join(' ')+' m '+[r,t].map(pt).join(' ')+' l S\n'
 }
 const stream=(s,extra='')=>'<< /Length '+s.length+' '+extra+' >>\nstream\n'+s+'\nendstream'
 const img=c=>stream(atob(c.toDataURL('image/jpeg',.99).split(',')[1]),'/Type /XObject /Subtype /Image /Width '+c.width+' /Height '+c.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode')
 const utf=s=>'<FEFF'+s.split('').map(t=>t.charCodeAt(0).toString(16).padStart(4,'0')).join('')+'>'
 const objs=['<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>','<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
 '<< /Type /Page /Parent 2 0 R /MediaBox ['+box(0)+'] /CropBox ['+box(0)+'] /TrimBox ['+box(x+o.b,top+o.b)+'] /BleedBox ['+box(x,top)+'] /Resources << /XObject << /Artwork 5 0 R'+(marked?' /Label 6 0 R':'')+' >> >> /Contents 4 0 R >>',stream(ops),img(art)]
 if(marked)objs.push(img(band(o)))
 objs.push('<< /Title '+utf(fileBase(o)+'_'+variant(marked))+' /Subject '+utf('材质 '+o.mat+' · 成品 '+o.w+' × '+o.h+' mm · 出血 '+o.b+' mm · '+o.dpi+' ppi')+' >>')
 let out='%PDF-1.6\n%\xe2\xe3\xcf\xd3\n',offsets=[]
 objs.forEach((s,i)=>{offsets.push(out.length);out+=(i+1)+' 0 obj\n'+s+'\nendobj\n'})
 const pos=out.length
 out+='xref\n0 '+(objs.length+1)+'\n0000000000 65535 f \n'+offsets.map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+(objs.length+1)+' /Root 1 0 R /Info '+objs.length+' 0 R >>\nstartxref\n'+pos+'\n%%EOF\n'
 const data=new Uint8Array(out.length);for(let i=0;i<data.length;i++)data[i]=out.charCodeAt(i)
 return data
}
function pdf(o,marked=false){save(productionName(o,marked),press(o,marked),'application/pdf')}
async function batch(list){
 if(working)return
 if(!list.length||missing().length||list.length!==items.length||new Set(list).size!==list.length)throw Error('请补齐本批次全部设计稿')
 const type=$('editionPick').value,versions=type==='both'?[false,true]:[type==='marked']
 list.forEach(o=>productionName(o))
 const files=[]
 setWorking(true)
 try{
  for(const [i,o] of list.entries()){
   $('summary').textContent='正在生成 '+(i+1)+' / '+list.length+'　'+o.id
   await new Promise(ok=>setTimeout(ok,8))
   const art=paint(o,false)
   for(const v of versions)files.push([(versions.length>1?variant(v)+'/':'')+productionName(o,v),press(o,v,art)])
   art.width=1
  }
  save('印刷文件_'+(versions.length===2?'双版':variant(versions[0]))+'_'+list.length+'件.zip',archive(files),'application/zip')
  tell('已打包 '+list.length+' 件物料，共 '+files.length+' 份 PDF')
 }finally{setWorking(false);buttons()}
}
