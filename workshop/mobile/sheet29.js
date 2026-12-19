// Read only the first worksheet and shared strings. Workbooks stay in this browser.
async function workbook(file){
 if(file.size>8*1024*1024)throw Error('尺寸表超过 8 MB，请仅保留物料规格')
 const bytes=new Uint8Array(await file.arrayBuffer()),v=new DataView(bytes.buffer)
 const u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true)
 let e=bytes.length-22
 while(e>=0&&u32(e)!==0x06054b50)e--
 if(e<0)throw Error('无法解析 Excel 文件，请另存为 .xlsx 或 CSV')
 const files=new Map(),decoder=new TextDecoder()
 for(let n=u16(e+10),i=u32(e+16);n>0;n--){
  if(u32(i)!==0x02014b50)throw Error('工作簿目录不完整')
  const len=u16(i+28),name=decoder.decode(bytes.subarray(i+46,i+46+len))
  files.set(name,{pos:u32(i+42),len:u32(i+20),method:u16(i+10)})
  i+=46+len+u16(i+30)+u16(i+32)
 }
 async function xml(name){
  const entry=files.get(name)
  if(!entry)throw Error('未找到 Excel 的首张工作表')
  const {pos,len,method}=entry,offset=pos+30+u16(pos+26)+u16(pos+28)
  let stream=new Blob([bytes.subarray(offset,offset+len)]).stream()
  if(method===8)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'))
  else if(method!==0)throw Error('请另存为无密码的 .xlsx 文件')
  const reader=stream.getReader()
  let size=0,source=''
  while(true){
   const chunk=await reader.read()
   if(chunk.done)break
   if((size+=chunk.value.length)>8*1024*1024){reader.cancel();throw Error('工作表过大')}
   source+=decoder.decode(chunk.value,{stream:true})
  }
  source+=decoder.decode()
  if(/<!DOCTYPE/i.test(source))throw Error('不支持该 XML 工作簿')
  const doc=new DOMParser().parseFromString(source,'application/xml')
  if(doc.querySelector('parsererror'))throw Error('工作表结构异常')
  return doc
 }
 const list=(node,tag)=>[...node.getElementsByTagNameNS('*',tag)]
 const strings=files.has('xl/sharedStrings.xml')?list(await xml('xl/sharedStrings.xml'),'si').map(n=>list(n,'t').map(t=>t.textContent).join('')):[]
 const book=await xml('xl/workbook.xml'),sheet=list(book,'sheet')[0]
 const rels=await xml('xl/_rels/workbook.xml.rels')
 const id=sheet.getAttribute('r:id')||sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')
 const path=list(rels,'Relationship').find(r=>r.getAttribute('Id')===id)?.getAttribute('Target')
 const doc=await xml(path?.startsWith('/')?path.slice(1):'xl/'+path)
 return list(doc,'row').map(row=>{
  const cells=[]
  for(const cell of list(row,'c')){
   const col=cell.getAttribute('r')?.match(/^[A-Z]+/)?.[0]
   if(!col||col.length>2)continue
   const idx=[...col].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1
   if(idx>=50)continue
   const raw=list(cell,'v')[0]?.textContent||'',kind=cell.getAttribute('t')
   cells[idx]=String(kind==='s'?strings[+raw]??'':kind==='inlineStr'?list(cell,'t').map(t=>t.textContent).join(''):raw).trim()
  }
  return cells
 }).filter(row=>row.some(Boolean))
}
function parseTable(data){
 const rows=typeof data==='string'?parseCSV(data.replace(/^\ufeff/,'')):data
 const header=(rows[0]||[]).map(v=>v?.toLowerCase().replace(/[\s()（）_/]/g,''))
 const column=(...aliases)=>header.findIndex(v=>aliases.includes(v))
 const cols=[column('编号','物料编号','id','文件编号'),column('宽mm','净宽mm','宽','宽度mm','成品宽mm','净宽'),column('高mm','净高mm','高','高度mm','成品高mm','净高'),column('出血','出血mm','单边出血mm','四边出血mm'),column('材质','材料','纸张','材质与克重'),column('输出ppi','ppi','dpi','分辨率'),column('类别','物料类型','品类')]
 if([cols[0],cols[1],cols[2],cols[4]].includes(-1))throw Error('尺寸表需包含编号、宽 mm、高 mm、材质。可下载模板核对。')
 const ids=new Set()
 const result=rows.slice(1).map((row,i)=>{
  const [id,w,h,b,mat,dpi,kind]=cols.map(n=>row[n]?.trim()||'')
  const num=s=>Number(s.replace(/\s*mm$/i,''))
  const item={id,w:num(w),h:num(h),b:num(b||'3'),mat,dpi:+(dpi||300)}
  if(!id||!mat||!valid(item))throw Error('尺寸表第 '+(i+2)+' 行编号、尺寸或材质无效')
  if(ids.has(id.toLowerCase()))throw Error('尺寸表重复编号 '+id)
  ids.add(id.toLowerCase())
  const type=catalog.findIndex(c=>c[0]===kind)
  if(type>=0)item.type=type
  return item
 })
 if(!result.length)throw Error('尺寸表没有物料记录')
 return result
}
