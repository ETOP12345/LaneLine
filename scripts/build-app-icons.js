const fs=require('node:fs');
const path=require('node:path');
const zlib=require('node:zlib');
function crc(buffer){let c=0xffffffff;for(const b of buffer){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
function chunk(type,data){const name=Buffer.from(type),length=Buffer.alloc(4),checksum=Buffer.alloc(4);length.writeUInt32BE(data.length);checksum.writeUInt32BE(crc(Buffer.concat([name,data])));return Buffer.concat([length,name,data,checksum]);}
for(const size of [180,192,512]){
  const pixels=Buffer.alloc((size*3+1)*size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    let color=[11,31,58];const u=x/size,v=y/size;
    for(const lane of [.30,.50,.70])if(u>.20&&u<.80&&Math.abs(v-lane-.025*Math.sin(u*15))<.027)color=Math.floor(u*28)%3===0?[100,220,234]:[233,249,255];
    const offset=y*(size*3+1)+1+x*3;pixels.set(color,offset);
  }
  const header=Buffer.alloc(13);header.writeUInt32BE(size);header.writeUInt32BE(size,4);header[8]=8;header[9]=2;
  fs.writeFileSync(path.join(__dirname,'../ui-media/app-icon-'+size+'.png'),Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',zlib.deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]));
}
