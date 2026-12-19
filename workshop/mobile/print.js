const catalog=[
 ['名片',90,54,3,'300g 铜版纸',300],['明信片',148,100,3,'300g 白卡纸',300],['宣传单',210,297,3,'157g 铜版纸',300],['海报',297,420,3,'200g 铜版纸',300],['不干胶贴纸',60,60,3,'铜版不干胶',300],['胸牌',90,120,3,'PVC',300],['书签',50,150,3,'250g 哑粉纸',300],['邀请函',210,148,3,'250g 特种纸',300],['展板',600,900,3,'5mm KT板覆写真',150],['易拉宝',800,2000,3,'PP 合成纸',100],['横幅',1200,400,3,'喷绘布',100],['艺术卡',105,148,3,'书纸',300]
]
const fields=['物料编号','宽mm','高mm','出血mm','材质','输出ppi']
const examples=/*sources*/
for(const o of examples){
 if(!catalog.some(row=>row[0]===o.kind))catalog.push([o.kind,o.w,o.h,o.b,o.mat,o.dpi])
 o.type=catalog.findIndex(c=>c[0]===o.kind)
}
const size=(v,d)=>Math.ceil(v*d/25.4)
let items=[],idx=0,specs=[],working=false
function safeId(id){return /^[a-zA-Z0-9_\-\u4e00-\u9fff]{1,40}$/.test(id)&&!/^(CON|PRN|AUX|NUL|COM\d|LPT\d)$/i.test(id)}
function sheetTable(rows){csv('尺寸表.csv',[fields,...rows.map(o=>[o.id,o.w,o.h,o.b,o.mat,o.dpi||300])])}
function parseCSV(s){
 const data=[],row=[]
 let word='',quoted=false
 for(let i=0;i<s.length;i++){
  const c=s[i]
  if(c==='"'){if(quoted&&s[i+1]==='"'){word+='"';i++}else quoted=!quoted}
  else if(!quoted&&(c===','||c==='\n'||c==='\r')){row.push(word.trim());word='';if(c!==','){if(row.some(Boolean))data.push(row.splice(0));else row.length=0}}
  else word+=c
 }
 if(quoted)throw Error('尺寸表引号不完整')
 if(word||row.length){row.push(word.trim());data.push(row)}
 return data
}
function valid(o){
 return safeId(o.id)&&o.mat.trim().length>0&&o.mat.length<=36&&o.w>=10&&o.h>=10&&o.b>=1&&o.b<=15&&[100,150,300].includes(o.dpi)&&Math.max(size(o.w+2*o.b,o.dpi),size(o.h+2*o.b,o.dpi))<=16000&&size(o.w+2*o.b,o.dpi)*size(o.h+2*o.b,o.dpi)<=26000000
}
function geometry(o){
 const {w,h,b,dpi,im}=o,aw=w+2*b,ah=h+2*b,r=im.width/im.height
 const extend=o.mode==='extend'||(o.mode==='auto'&&Math.abs(Math.log(r*h/w))<Math.abs(Math.log(r*ah/aw)))
 const ww=extend?w:aw,hh=extend?h:ah
 const ppi=Math.min(im.width*25.4/ww,im.height*25.4/hh)
 return {aw,ah,extend,ppi,crop:1-Math.min(r*hh/ww,ww/(r*hh)),pass:valid(o)&&im.width>=size(ww,dpi)&&im.height>=size(hh,dpi)}
}
function paint(o,preview){
 const {aw,ah,extend,pass}=geometry(o)
 if(!preview&&!pass)throw Error('请先处理像素或尺寸问题')
 const d=preview?Math.min(900/Math.max(aw,ah),o.dpi/25.4):o.dpi/25.4
 const c=canvas(Math.ceil(aw*d),Math.ceil(ah*d)),g=c.getContext('2d'),im=o.im
 const W=c.width,H=c.height,x=extend?Math.round(W*o.b/aw):0,y=extend?Math.round(H*o.b/ah):0
 const w=W-2*x,h=H-2*y,k=Math.max(w/im.width,h/im.height)
 g.fillStyle='white';g.fillRect(0,0,W,H)
 g.imageSmoothingQuality='high'
 for(const ix of extend?[-1,0,1]:[0])for(const iy of extend?[-1,0,1]:[0]){
  g.save();g.translate(x+(ix>0?2*w:0),y+(iy>0?2*h:0));g.scale(ix?-1:1,iy?-1:1)
  g.beginPath();g.rect(0,0,w,h);g.clip()
  g.drawImage(im,(w-im.width*k)/2,(h-im.height*k)/2,im.width*k,im.height*k);g.restore()
 }

 return c
}
function suggest(filename,text,im,source){
 const all=(filename+'|'+text).normalize('NFKC').replace(/(\d)\s+(?=\d)/g,'$1|').replace(/\s+/g,'')
 const wh=all.match(/(\d{2,4}(?:\.\d+)?)(mm|cm)?[xX×*](\d{2,4}(?:\.\d+)?)(mm|cm)/i)
 const bleed=all.match(/出血[:：]?(\d+(?:\.\d+)?)/)
 const mat=all.replace(/出血[:：]?\d+(?:\.\d+)?(?:mm)?/ig,'|').match(/(?:\d{1,3}(?:g|克|mm))?(?:铜版不干胶|不干胶|白卡纸?|哑粉纸?|铜版纸?|双胶纸|合成纸|特种纸|书纸|背胶|磁贴|KT板|PVC|喷绘布|写真纸|油画布|雪弗板)/i)
 const aliases=[/名片|businesscard/i,/明信片|postcard/i,/宣传单|传单|单页|flyer/i,/海报|poster/i,/贴纸|不干胶|标签/,/胸牌|工作证|参会证/,/书签/,/邀请函|请柬/,/展板|KT板/i,/易拉宝|立式展架/,/横幅|条幅/,/艺术卡|artcard/i]
 const kind=aliases.findIndex(re=>re.test(all)),r=im.width/im.height
 let preset=kind>=0?kind:(r>2.6?10:r<.48?9:r>1.59?0:r>1.3?1:r>.9&&r<1.12?4:2)
 const paper=all.match(/\bA([3456])\b/i)||filename.match(/A([3456])/i)
 const [name,pw,ph,b,material,dpi]=catalog[preset]
 let [w,h]=[pw,ph]
 if(paper)[w,h]=({3:[297,420],4:[210,297],5:[148,210],6:[105,148]})[paper[1]]
 if((r>1)!==(w>h))[w,h]=[h,w]
 if(source){w=source.w;h=source.h}
 if(wh&&!source){w=+wh[1]*((wh[2]||wh[4]).toLowerCase()==='cm'?10:1);h=+wh[3]*(wh[4].toLowerCase()==='cm'?10:1)}
 // When no physical size is supplied, keep the actual aspect ratio if it deviates from the preset.
 const inferred=kind<0&&!paper&&!wh&&!source
 if(inferred){
  const scale=Math.min(Math.max(w,h)/Math.max(im.width,im.height),25.4/dpi)
  w=Math.floor(im.width*scale*10)/10;h=Math.floor(im.height*scale*10)/10
 }
 return {w,h,b:bleed?+bleed[1]:b,mat:mat?.[0]||material,dpi,type:preset,reason:(wh?'标注尺寸':source?'PDF 页面尺寸':paper?'纸型 '+paper[0]:inferred?'按比例与像素估算':'按物料预设')+' · '+(kind>=0?'识别为':'建议')+name+' · '+(mat?'已读到材质':'材质待确认')}
}
function findSpec(stem){
 const name=stem.toLowerCase()
 return specs.filter(s=>name===s.id.toLowerCase()||name.startsWith(s.id.toLowerCase()+'_')).sort((a,b)=>b.id.length-a.id.length)[0]
}
async function readImage(file){
 let src,source
 if(/\.pdf$/i.test(file.name)){
  if(location.protocol==='file:')throw Error('离线版请导入 JPG、PNG 或 WebP。单页 PDF 请在本机工作台导入。')
  source=await (await fetch('/api/pdf',{method:'POST',body:file})).json()
  if(source.error)throw Error(source.error)
  src=source.src
 }else src=await dataURL(file)
 const im=await bitmap(src)
 if(im.width*im.height>50000000)throw Error('单张输入不得超过 5000 万像素')
 const stem=file.name.replace(/\.[^.]+$/,''),spec=findSpec(stem)
 const art=examples.find(o=>o.id===stem&&src==='data:image/jpeg;base64,'+o.src)
 let text=''
 if(!spec&&!art&&location.protocol!=='file:')try{text=(source?.label?await words(await bitmap(source.label))+' ':'')+await words(im)}catch{text='文字识别不可用，采用文件信息'}
 const guess=suggest(stem,text,im,source)
 if(art)Object.assign(guess,{type:art.type,w:art.w,h:art.h,b:art.b,mat:art.mat,dpi:art.dpi,reason:'江城十景 · '+art.title})
 const tag=stem.match(/^(.+?)_[\d.]+×[\d.]+mm_(.+?)_出血([\d.]+)mm_(\d+)ppi_(纯打印稿|标识稿)$/)
 if(tag)Object.assign(guess,{mat:tag[2],b:+tag[3],dpi:+tag[4]})
 const prefix=stem.match(/^([A-Za-z0-9\u4e00-\u9fff-]+)_(?=.*\d+(?:mm|cm)?[xX×*]\d+(?:mm|cm))/i)
 const code=tag?.[1]||prefix?.[1]||stem
 const id=safeId(code)?code:''
 return makeJob({im,stem,id,text,artTitle:art?.title,mode:'auto',mark:'本机印前',...guess,pdf:!!source},spec)
}
