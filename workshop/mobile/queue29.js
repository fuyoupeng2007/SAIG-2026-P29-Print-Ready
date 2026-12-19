let tableError='',sheetName='',filter='全部',exampleMode=false
function makeJob(o,s){
 o.fallback={id:o.id,w:o.w,h:o.h,b:o.b,mat:o.mat,dpi:o.dpi,reason:o.reason,type:o.type}
 if(s)bindSpec(o,s)
 return o
}
function bindSpec(o,s){
 Object.assign(o,s,{sheet:s.id,reason:'已匹配尺寸表 · '+s.id,approved:true})
}
function errors(o){
 if(tableError)return '表格无效'
 if(!safeId(o.id))return '编号无效'
 if(specs.length&&(!o.sheet||!specs.some(s=>s.id===o.id&&o.sheet===s.id)))return '未匹配'
 if(!valid(o))return '规格无效'
 if(items.some(t=>t!==o&&t.id.toLowerCase()===o.id.toLowerCase()))return '编号重复'
 if(!geometry(o).pass)return '像素不足'
 return ''
}
function ok(o){return !errors(o)}
function stateOf(o){
 const e=errors(o)
 if(e)return {label:e,group:'需处理',css:'fail'}

 if(!o.approved)return {label:'待确认',group:'需处理',css:'wait'}
 return {label:'可出稿',group:'可出稿',css:''}
}
function family(o){
 if(/不干胶|背胶|磁贴|贴纸|标签/.test(o.mat))return '贴纸磁贴'
 if(/写真|展板|KT|喷绘|雪弗|展架|灯布/i.test(o.mat))return '展板喷绘'
 if(/纸|白卡|铜版|哑粉/.test(o.mat))return '纸品印刷'
 return '其他物料'
}
function missing(){return specs.filter(s=>!items.some(o=>o.sheet===s.id&&o.id===s.id))}
function resetFilters(){filter='全部';$('family').selectedIndex=0;$('query').value=''}
function showSummary(){
 const absent=missing(),n=items.filter(o=>o.sheet).length,todo=items.filter(o=>stateOf(o).group==='需处理').length
 $('summary').textContent=tableError?'尺寸表导入失败，请重新导入或新建批次。'+tableError:specs.length?[sheetName+' · '+specs.length+' 行','匹配 '+n,'缺稿 '+absent.length,'需处理 '+todo].join('　/　'):items.length?'本机 OCR 与文件名识别　·　已预检 '+items.length+' 份　·　需处理 '+todo+' 份':'可多选图片、单页 PDF 和 Excel / CSV 尺寸表。按编号匹配，分版打包。'
 $('missing').hidden=!absent.length
 $('missing').textContent='表内缺稿 '+absent.length+' 份　'+absent.map(s=>s.id).join('、')
}
function queue(){
 const q=$('query').value.trim().toLowerCase(),f=$('family').value
 const list=items.map((o,i)=>({o,i,...stateOf(o)})).filter(({o})=>(f==='全部类别'||family(o)===f)&&[o.stem,o.id,o.mat,o.artTitle].join(' ').toLowerCase().includes(q))
 const visible=list.filter(r=>filter==='全部'||r.group===filter)
 $('statusTabs').innerHTML=['全部','可出稿','需处理'].map(label=>'<button class="'+(filter===label?'on':'')+'" data-view="'+label+'">'+label+' '+list.filter(r=>label==='全部'||r.group===label).length+'</button>').join('')
 $('queue').innerHTML=visible.map(({o,i,label,css})=>'<button data-idx="'+i+'" aria-pressed="'+(idx===i)+'" class="job '+(idx===i?'current':'')+'"><span class=thumb><img src="'+o.thumb+'" alt=""></span><span class=txt><span class="row between"><b>'+esc(o.id||'未编号')+(o.artTitle?'　'+esc(o.artTitle):'')+'</b><span class="state '+css+'">'+label+'</span></span><small>'+o.w+' × '+o.h+' mm　·　出血 '+o.b+' mm</small><small>'+esc(o.mat)+'　·　'+(o.sheet?'尺寸表':o.approved?'手动确认':'自动识别')+'</small></span></button>').join('')||'<p class="sub notice">没有符合筛选条件的稿件。</p>'
 $('count').textContent=visible.length+' / '+items.length+' 份'
}
function buttons(){
 const pass=items.filter(ok).length,absent=missing(),n=items.length
 $('zip').disabled=working||!n||pass!==n||!!absent.length||items.some(o=>stateOf(o).group==='需处理')
 const qty=n*($('editionPick').value==='both'?2:1)
 $('zip').textContent='批量导出 PDF'+(qty?' · '+qty:'')
 $('zip').title=$('zip').disabled?'请先解决缺稿、规格待确认或像素不足':'导出全部队列，共 '+qty+' 份 PDF'
 $('approveAll').hidden=items.filter(o=>ok(o)&&!o.approved).length<2
 $('rerun').disabled=working||!n
 if(!n){showSummary();return}
 const o=items[idx]
 $('pdf').disabled=$('proofPDF').disabled=working||stateOf(o).group!=='可出稿'
 $('approve').disabled=!ok(o)||o.approved
 $('approve').textContent=o.approved?'已确认':'确认编号与规格'
 $('outName').replaceChildren(...(stateOf(o).group==='可出稿'?[false,true].map(v=>{const e=document.createElement('div');e.textContent=productionName(o,v);return e}):['核对编号与规格后可导出']))
 $('featureFiles').hidden=!(exampleMode&&o.artTitle)
 $('assignRow').hidden=!specs.length||!!o.sheet
 $('assign').innerHTML='<option value="">手动关联到尺寸表</option>'+absent.map(v=>'<option>'+esc(v.id)+'</option>').join('')
 showSummary();queue()
}
function preview(){
 const o=items[idx],g=geometry(o)
 buttons()
 $('provenance').className=o.approved?'notice':'warn'
 $('provenance').textContent=errors(o)==='未匹配'?'请在下方选择尺寸表中的物料编号。':!safeId(o.id)?'请填写有效编号，可用中英文、数字、下划线和短横线。':o.reason
 $('source').textContent=o.stem+'\n'+(o.text||'采用尺寸表或文件信息')+'\n'+o.im.width+' × '+o.im.height+' px'
 $('check').className='warn'
 if(!valid(o)){
  for(const k of ['stage','markedStage'])$(k).textContent='请核对规格'
  $('check').textContent='规格无效，无法导出';$('info').textContent='';return
 }
 const art=paint(o,true)
 $('markedStage').replaceChildren(renderPage(o,true,art));$('stage').replaceChildren(art)
 $('info').innerHTML='<div><b>'+esc(o.id)+(o.artTitle?' · '+esc(o.artTitle):'')+'</b><p>'+o.w+' × '+o.h+' mm　·　'+esc(o.mat)+'　·　<strong>出血 '+o.b+' mm</strong></p></div><div><b>'+o.dpi+' ppi</b><p id=ppi>原稿 '+Math.floor(g.ppi)+' ppi</p></div>'
 const e=errors(o)
 $('check').className=e||g.crop>.06||stateOf(o).group==='需处理'?'warn':'notice'
 $('check').textContent=(e==='像素不足'?'像素不足，当前规格至少需要 '+size(g.extend?o.w:g.aw,o.dpi)+' × '+size(g.extend?o.h:g.ah,o.dpi)+' px。':e?e+'，请修改后再出稿。':(g.extend?'自动居中裁切 · 镜像补边':'自动居中裁切 · 满版出血')+' · 裁去约 '+Math.round(g.crop*100)+'%'+(g.crop>.06?'，请检查边缘文字。':'。'))+(o.pdf?' PDF 仅按渲染像素计算。':'')+(!e&&stateOf(o).group==='需处理'?' 请确认物料编号与规格后出稿。':'')
}
function show(i){
 idx=i;const o=items[i]
 $('intro').hidden=!!o;$('work').hidden=!o
 if(!o){buttons();return}
 for(const item of items)if(!item.thumb){
  const c=canvas(112,126),k=Math.min(112/item.im.width,126/item.im.height)
  c.getContext('2d').drawImage(item.im,(112-item.im.width*k)/2,(126-item.im.height*k)/2,item.im.width*k,item.im.height*k);item.thumb=c.toDataURL()
 }
 for(const k of ['w','h','b','mat','dpi','mode','type'])$(k).value=o[k]
 $('code').value=o.id;preview()
}
function setWorking(v){
 working=v;for(const id of ['images','spec','example','featureLoad','zip','pdf','rerun','editionPick'])$(id).disabled=v
 $('work').inert=v
}
for(const k of ['w','h','b','mat','dpi','mode','code'])$(k).oninput=()=>{
 const o=items[idx];o[k==='code'?'id':k]=['w','h','b','dpi'].includes(k)?+$(k).value:$(k).value.trim()
 if(k==='code'){const s=specs.find(s=>s.id.toLowerCase()===o.id.toLowerCase());if(s){bindSpec(o,s);show(idx);return}o.sheet=''}
 o.approved=false;o.reason='手动调整 · 请复核成品规格';preview()
}
$('type').onchange=()=>{
 const i=+$('type').value,[name,w,h,b,mat,dpi]=catalog[i]
 Object.assign(items[idx],{type:i,w,h,b,mat,dpi,approved:false,reason:'采用'+name+'预设 · 可按印厂要求调整'});show(idx)
}
$('images').onchange=e=>{loadFiles([...e.target.files]);e.target.value=''}
ondragover=e=>e.preventDefault();ondrop=e=>{e.preventDefault();loadFiles([...e.dataTransfer.files])}
$('spec').onchange=e=>{loadFiles([...e.target.files]);e.target.value=''}
$('type').innerHTML=catalog.map(([name],i)=>'<option value="'+i+'">'+name+'</option>').join('')
$('stock').innerHTML=catalog.map(c=>'<option>'+c[4]+'</option>').join('')
$('presetRows').innerHTML='<table><tr>'+['物料','宽 mm','高 mm','出血 mm','建议材质','ppi'].map(v=>'<th>'+v+'</th>').join('')+'</tr>'+catalog.map(c=>'<tr>'+c.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</table>'
$('table').onclick=()=>sheetTable(items)
$('pdf').onclick=()=>pdf(items[idx]);$('proofPDF').onclick=()=>pdf(items[idx],true)
$('zip').onclick=()=>batch(items)
$('query').oninput=queue;$('family').onchange=queue
$('statusTabs').onclick=e=>{if(e.target.dataset.view){filter=e.target.dataset.view;queue()}}
$('queue').onclick=e=>{const b=e.target.closest('[data-idx]');if(b)show(+b.dataset.idx)}
$('approve').onclick=()=>{const o=items[idx];o.approved=true;o.reason='已人工确认 · '+o.mat;preview()}
$('assign').onchange=e=>{const s=specs.find(v=>v.id===e.target.value);if(s){bindSpec(items[idx],s);show(idx)}}
$('remove').onclick=()=>{items.splice(idx,1);if(!items.length&&exampleMode){exampleMode=false;sheetName='';specs=[]}show(Math.max(0,Math.min(idx,items.length-1)))}
$('reset').onclick=()=>{if(confirm('清空本批次的队列和规格？原件与已下载文件保留。')){items=[];specs=[];sheetName='';tableError='';exampleMode=false;resetFilters();show(0)}}
$('rerun').onclick=()=>{
 resetFilters()
 for(const o of items){const spec=findSpec(o.stem);if(!o.approved&&!o.sheet&&spec&&o.id===spec.id)bindSpec(o,spec)}
 const problem=items.findIndex(o=>stateOf(o).group==='需处理')
 show(problem<0?idx:problem)
 tell(problem>=0?'已定位第一份需处理的稿件':missing().length?'请补齐尺寸表中缺少的设计稿':'已完成全队列尺寸、出血和像素检查')
}
// ZIP is read directly into memory. Only design files and specification tables are used.
async function readPack(file){
 if(file.size>220*1024*1024)throw Error('请分批导入，每个 ZIP 最多 220 MB')
 const buf=new Uint8Array(await file.arrayBuffer()),v=new DataView(buf.buffer)
 const u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true)
 let e=buf.length-22
 while(e>=Math.max(0,buf.length-65557)&&u32(e)!==0x06054b50)e--
 if(e<0||u32(e)!==0x06054b50)throw Error('ZIP 格式不完整')
 const entries=[],dec=new TextDecoder()
 for(let n=u16(e+10),i=u32(e+16);n>0;n--){
  if(u32(i)!==0x02014b50)throw Error('无法读取 ZIP 目录')
  const len=u16(i+28),path=dec.decode(buf.subarray(i+46,i+46+len)),name=path.split(/[\\/]/).pop()
  if(!path.includes('__MACOSX')&&!name.startsWith('.')&&/\.(jpg|jpeg|webp|png|pdf|xlsx|csv)$/i.test(name)){
   if(u16(i+8)&1)throw Error('请先解密 ZIP')
   entries.push({name,path,pos:u32(i+42),length:u32(i+20),method:u16(i+10),size:u32(i+24),crc:u32(i+16)})
  }
  i+=46+len+u16(i+30)+u16(i+32)
 }
 const input=entries.filter(f=>/\.(jpg|jpeg|webp|png|pdf)$/i.test(f.name))
 const hasDesign=input.some(f=>!f.name.endsWith('.pdf')&&/\.(jpg|jpeg|webp|png)$/i.test(f.name))
 let picks=entries
 if(hasDesign&&entries.some(f=>/^(原稿|01_设计稿)\//.test(f.path)))picks=entries.filter(f=>/^(原稿|01_设计稿)\//.test(f.path)||/\.(xlsx|csv)$/i.test(f.name))
 if(!picks.length||picks.length>96||picks.reduce((s,f)=>s+f.size,0)>240*1024*1024)throw Error('请检查压缩包内容，或分批导入')
 const result=[]
 for(const f of picks){
  const p=f.pos+30+u16(f.pos+26)+u16(f.pos+28)
  let reader=new Blob([buf.subarray(p,p+f.length)]).stream()
  if(f.method===8)reader=reader.pipeThrough(new DecompressionStream('deflate-raw'))
  else if(f.method!==0)throw Error('请使用标准 ZIP 压缩方式')
  const parts=[],stream=reader.getReader()
  let size=0,crc=-1
  while(true){
   const {done,value}=await stream.read()
   if(done)break
   size+=value.length
   if(size>f.size){stream.cancel();throw Error('ZIP 记录大小不匹配')}
   for(const n of value){crc^=n;for(let j=0;j<8;j++)crc=crc&1?(crc>>>1)^0xedb88320:crc>>>1}
   parts.push(value)
  }
  if(size!==f.size||(~crc>>>0)!==f.crc)throw Error('压缩包文件损坏，请重新选择')
  const type=({jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',pdf:'application/pdf'})[f.name.split('.').pop().toLowerCase()]
  result.push(new File(parts,f.name,{type:type||'application/octet-stream'}))
 }
 return result
}
async function loadFiles(files,demo=false){
 if(working||!files.length)return
 const previous={items,specs,idx,sheetName,exampleMode,tableError}
 setWorking(true)
 try{
  if(files.filter(f=>/\.zip$/i.test(f.name)).length>1)throw Error('每批可选一个 ZIP，也可多选原图和尺寸表')
  const batch=[]
  for(const file of files)batch.push(...(/\.zip$/i.test(file.name)?await readPack(file):[file]))
  const tables=batch.filter(f=>/\.(xlsx|csv)$/i.test(f.name)),images=batch.filter(f=>/\.(png|jpe?g|webp|pdf)$/i.test(f.name))
  if(images.length+tables.length!==batch.length)throw Error('请仅选择设计稿或尺寸表')
  const reset=demo||exampleMode
  if((reset?0:items.length)+images.length>30||tables.length>65)throw Error('请拆分批次，每批最多 30 件物料')
  if(tables.length){
   const joined=new Map()
   for(const f of tables){
    if(f.size>8*1024*1024)throw Error('尺寸表超过 8 MB')
    const data=parseTable(/\.xlsx$/i.test(f.name)?await workbook(f):await f.text())
    for(const row of data){
     const key=row.id.toLowerCase(),old=joined.get(key)
     if(old&&['w','h','b','mat','dpi'].some(k=>row[k]!==old[k]))throw Error('多表规格冲突，请核对 '+row.id)
     if(!old||row.type!=null)joined.set(key,row)
    }
   }
   if(joined.size>30)throw Error('请拆分尺寸表，每批最多 30 件物料')
   specs=[...joined.values()];tableError='';sheetName=tables.length===1?tables[0].name:tables.length+' 张表合并'
  }else if(reset){specs=[];sheetName='';tableError=''}
  const existing=reset?[]:items.map(o=>({...o}))
  if(tables.length)for(const o of existing){
   const s=findSpec(o.stem)||specs.find(v=>v.id.toLowerCase()===o.id.toLowerCase())
   if(s)bindSpec(o,s)
   else if(o.sheet){Object.assign(o,o.fallback);o.sheet='';o.approved=false}
  }
  const result=[]
  for(const f of images){
   $('summary').textContent='正在匹配和预检 '+(result.length+1)+' / '+images.length+'　'+f.name
   result.push(await readImage(f))
  }
  items=existing.concat(result);exampleMode=demo;resetFilters();show(result.length?existing.length:Math.max(0,Math.min(idx,items.length-1)))
  $('queue').querySelector('.current')?.scrollIntoView({block:'nearest'})
  $('msg').textContent=''
 }catch(e){
  ;({items,specs,idx,sheetName,exampleMode,tableError}=previous)
  show(idx);tell(e.message||'批次未导入，请检查文件',true)
 }finally{setWorking(false);buttons()}
}
function openSheet(marked){
 const o=items[idx]
 if(!o||!valid(o))return
 $('largeName').textContent=o.id+'　'+variant(marked)+'　·　'+o.w+' × '+o.h+' mm'
 $('zoomSheet').replaceChildren(renderPage(o,marked,paint(o,!geometry(o).pass)))
 $('large').showModal()
}
$('stage').onclick=()=>openSheet(false)
$('markedStage').onclick=()=>openSheet(true)
$('editionPick').onchange=buttons
$('approveAll').onclick=()=>{
 const list=items.filter(o=>ok(o)&&!o.approved)
 if(!list.length||!confirm('已逐项核对这 '+list.length+' 份稿件的编号、尺寸、出血和材质，确认按当前规格出稿吗？'))return
 for(const o of list){o.approved=true;o.reason='已批量确认 · '+o.mat}
 preview()
}
