import {readFileSync as read} from 'node:fs'
export function pack(html){
 const dep='workshop/ocr25/node_modules/',ort=dep+'onnxruntime-web/dist/',assets=dep+'@gutenye/ocr-models/assets/'
 const model=k=>read(assets+'ch_PP-OCRv4_'+k+'_infer.onnx','base64')
 const worker=read(ort+'ort.wasm.min.js','utf8')+'\n'+read('workshop/ocr25/engine.js','utf8')
 const src=worker.replace('/*assets*/',()=>JSON.stringify({
   dict:read(assets+'ppocr_keys_v1.txt','utf8').trimEnd().split(/\r?\n/),
   wasm:read(ort+'ort-wasm-simd.wasm','base64'),det:model('det'),rec:model('rec')
 }))
 const samples=JSON.parse(read('deliverables/order-25/expected.json','utf8')).map(({name})=>({name,raw:read('deliverables/order-25/samples/'+name,'base64'),type:name.endsWith('png')?'image/png':'image/jpeg'}))
 html=html.replace('/*guide*/',()=>read('workshop/ocr25/guide.js','utf8'))
 html=html.replace('/*examples*/',()=>JSON.stringify(samples)).replace('/*metadata*/',()=>read('workshop/ocr25/metadata.js','utf8')+'\n'+read('workshop/ocr25/forms.js','utf8'))
 return html.replace('/*worker*/',()=>JSON.stringify(src).replaceAll('<','\\u003c'))
}
