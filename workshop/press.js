// Millimetres at trim, full bleed artwork, separate 12 mm slug. PDF offsets are byte counts.
const pt=v=>+(v*72/25.4).toFixed(5),px=v=>Math.ceil(v*300/25.4)
function jpeg(c){return atob(c.toDataURL('image/jpeg',.99).split(',')[1])}
function sheet(o){
 const {id,w,h,b,mat}=o,aw=w+2*b,ah=h+2*b
 if(!(w>=10&&h>=10&&b>=1&&b<=10&&px(aw)*px(ah)<=26000000))throw Error('请检查成品尺寸和出血，画布上限 2600 万像素')
 const c=canvas(px(aw),px(ah)),g=c.getContext('2d')
 if(o.draw){g.save();g.scale(c.width/aw,c.height/ah);o.draw(g,aw,ah,o);g.restore()}
 else{
  const im=o.im,k=Math.max(c.width/im.width,c.height/im.height)
  if(k>1)throw Error(id+' 原图不足 300 ppi，需至少 '+c.width+' × '+c.height+' px')
  g.drawImage(im,(c.width-im.width*k)/2,(c.height-im.height*k)/2,im.width*k,im.height*k)
 }
 return c
}
function press(o){
 const {id,w,h,b,mat}=o,aw=w+2*b,ah=h+2*b,W=aw+24,H=ah+24
 const art=sheet(o),lab=canvas(px(W-4),px(7)),g=lab.getContext('2d')
 g.fillStyle='white';g.fillRect(0,0,lab.width,lab.height);g.fillStyle='black';g.font='bold 29px Microsoft YaHei'
 g.fillText(id+'   /   '+mat+'   /   '+w+' × '+h+' mm   /   出血 '+b+' mm   /   300 ppi   /   '+(o.mark||'自拟示例 · AI 辅助设计'),2,49,lab.width-5)
 const box=(m)=>[m,m,W-m,H-m].map(pt).join(' ')
 let ops='q '+pt(aw)+' 0 0 '+pt(ah)+' '+pt(12)+' '+pt(12)+' cm /Artwork Do Q\nq '+pt(W-4)+' 0 0 '+pt(7)+' '+pt(2)+' '+pt(H-7)+' cm /Label Do Q\n0 G 0.28 w\n'
 for(let x of [12+b,W-12-b])for(let y of [12+b,H-12-b]){
  const a=x<W/2?5:W-5,d=x<W/2?11:W-11,e=y<H/2?5:H-7.4,f=y<H/2?11:H-11
  ops+=pt(a)+' '+pt(y)+' m '+pt(d)+' '+pt(y)+' l S\n'+pt(x)+' '+pt(e)+' m '+pt(x)+' '+pt(f)+' l S\n'
 }
 const stream=(s,extra='')=>'<< /Length '+s.length+' '+extra+' >>\nstream\n'+s+'\nendstream'
 const img=c=>stream(jpeg(c),'/Type /XObject /Subtype /Image /Width '+c.width+' /Height '+c.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode')
 let pdf='%PDF-1.4\n%\xe2\xe3\xcf\xd3\n',offsets=[]
 const objs=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
 '<< /Type /Page /Parent 2 0 R /MediaBox ['+box(0)+'] /TrimBox ['+box(12+b)+'] /BleedBox ['+box(12)+'] /Resources << /XObject << /Artwork 5 0 R /Label 6 0 R >> >> /Contents 4 0 R >>',stream(ops),img(art),img(lab)]
 objs.forEach((s,i)=>{offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+s+'\nendobj\n'})
 const pos=pdf.length
 pdf+='xref\n0 7\n0000000000 65535 f \n'+offsets.map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n'+pos+'\n%%EOF\n'
 const data=new Uint8Array(pdf.length);for(let i=0;i<data.length;i++)data[i]=pdf.charCodeAt(i)
 return data
}
function proof(o){
 let c=sheet(o),small=canvas(800,Math.round(800*c.height/c.width)),g=small.getContext('2d')
 g.drawImage(c,0,0,small.width,small.height)
 g.strokeStyle='#ff3277';g.setLineDash([10,7]);g.lineWidth=2
 let x=800*o.b/(o.w+2*o.b),y=small.height*o.b/(o.h+2*o.b)
 g.strokeRect(x,y,800-2*x,small.height-2*y)
 return small.toDataURL('image/jpeg',.92)
}
function pdf(o){save(o.id+'.pdf',press(o),'application/pdf')}
function archive(list){
 const bytes=s=>new TextEncoder().encode(s),word=n=>[n&255,n>>8&255],long=n=>[...word(n),...word(n>>>16)]
 let parts=[],records=[],pos=0
 for(let [name,buf] of list){
  let code=-1
  for(let n of buf){code^=n;for(let i=0;i<8;i++)code=code&1?(code>>>1)^0xedb88320:code>>>1}
  let key=bytes(name),meta=[20,0,0,8,0,0,0,0,33,0,...long(~code),...long(buf.length),...long(buf.length),...word(key.length),0,0]
  let head=new Uint8Array([80,75,3,4,...meta,...key])
  records.push(new Uint8Array([80,75,1,2,20,0,...meta,...Array(10).fill(0),...long(pos),...key]))
  parts.push(head,buf);pos+=head.length+buf.length
 }
 const count=word(list.length),size=records.reduce((a,b)=>a+b.length,0)
 return new Blob([...parts,...records,new Uint8Array([80,75,5,6,0,0,0,0,...count,...count,...long(size),...long(pos),0,0])])
}
function batch(items){save('印刷文件.zip',archive(items.map(o=>[o.id+'.pdf',press(o)])),'application/zip')}