import {readFileSync as read,writeFileSync as write} from 'node:fs'
import assert from 'node:assert/strict'
const get=f=>read('workshop/mobile/'+f,'utf8')
const dir='deliverables/order-29/app/江城十景/'
const src=JSON.parse(read(dir+'作品清单.json')).map(o=>({...o,src:read(dir+'原稿/'+o.id+'.jpg','base64'),table:read(dir+'单张尺寸表/'+o.id+'.csv','base64')}))
assert(src.length===10 && new Set(src.map(o=>o.id)).size===10 && new Set(src.map(o=>o.w+'x'+o.h)).size===10 && new Set(src.map(o=>o.src)).size===10)
const archive=read('workshop/press.js','utf8').split('function archive(')[1].split('function batch(')[0]
const feature=read(dir+'统一尺寸表.csv','base64')
const parts={n:29,title:'印前工作台',note:'本地处理　·　设计稿不外传',body:get('print.html'),
 script:'function archive('+archive+'\n'+['marks.js','sheet29.js','print.js','queue29.js','feature29.js'].map(get).join('\n').replace('/*sources*/',()=>JSON.stringify(src)).replace('/*feature*/',()=>JSON.stringify(feature))}
new Function(parts.script)
const result=get('base.html').replace(/\{\{(\w+)\}\}/g,(_,k)=>parts[k])
write((process.argv[2]!=='print'&&process.argv[2])||'.cache/build28/print.html',result)
