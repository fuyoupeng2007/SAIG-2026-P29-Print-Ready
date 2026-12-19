const fullTable=/*feature*/
const decode64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
const asJpg=o=>new File([decode64(o.src)],o.jpg,{type:'image/jpeg'})
const asCsv=(s,name)=>new File([decode64(s)],name,{type:'text/csv'})
let feature=examples.at(-1)
function chooseArt(o){
 feature=o
 $('art').src='data:image/jpeg;base64,'+o.src
 $('art').alt=o.title
 $('viewArt').setAttribute('aria-label','放大查看《'+o.title+'》')
 $('viewArt').style.setProperty('--ratio',o.w/o.h)
 Object.assign($('art').style,{width:(100*o.aw/o.w)+'%',height:(100*o.ah/o.h)+'%',top:(-100*o.b/o.h)+'%',left:(-100*o.b/o.w)+'%'})
 $('artTitle').textContent=o.title
 $('edition').textContent='江城十景　/　'+o.id+'　·　'+o.kind
 $('artSize').textContent=o.w+' × '+o.h+' mm　·　'+o.mat+'　·　'+o.dpi+' ppi'
 $('artDialog').setAttribute('aria-label',o.title+'，点击关闭')
 for(const b of $('film').children)b.setAttribute('aria-pressed',b.value===o.id)
}
for(const o of examples){
 const b=document.createElement('button')
 b.value=o.id;b.title=o.id+' · '+o.title+'　'+o.w+' × '+o.h+' mm'
 b.setAttribute('aria-label',b.title)
 const im=new Image;im.src='data:image/jpeg;base64,'+o.src;im.alt=''
 b.append(im);b.onclick=()=>chooseArt(o);$('film').append(b)
}
chooseArt(feature)
$('viewArt').onclick=()=>{
 $('fullArt').src=$('art').src;$('fullArt').alt=feature.title
 $('artDialog').showModal()
}
$('artDialog').onclick=()=>$('artDialog').close()
async function demoLoad(all){
 if(working)return
 if((specs.length||items.length)&&!exampleMode&&!confirm('导入演示稿会替换当前批次，继续吗？'))return
 const pick=feature,rows=all?examples:[pick]

 const file=asCsv(all?fullTable:pick.table,all?'统一尺寸表.csv':pick.id+'.csv')
 await loadFiles([file,...rows.map(asJpg)],true)
 const ix=items.findIndex(o=>o.id===pick.id)
 if(ix>=0)show(ix)
 $('queue').querySelector('.current')?.scrollIntoView({block:'nearest'})
}
$('featureLoad').onclick=()=>demoLoad(false)
$('example').onclick=()=>demoLoad(true)
function downloadArt(o){
 if(o)save(o.id+'_设计稿.zip',archive([[o.jpg,decode64(o.src)],[o.id+'.csv',decode64(o.table)]]),'application/zip')
}
$('downloadArt').onclick=()=>downloadArt(feature)
$('featureFiles').onclick=()=>downloadArt(examples.find(e=>e.id===items[idx].stem))
$('template').onclick=()=>save('统一尺寸表.csv',decode64(fullTable),'text/csv')
$('allFiles').onclick=()=>save('江城十景_十稿与尺寸表.zip',archive([
 ['统一尺寸表.csv',decode64(fullTable)],
 ...examples.map(o=>['原稿/'+o.jpg,decode64(o.src)]),...examples.map(o=>['单张尺寸表/'+o.id+'.csv',decode64(o.table)])
]),'application/zip')
