const fs=require('node:fs');
const path=require('node:path');
const zlib=require('node:zlib');
function crc(buffer){let c=0xffffffff;for(const b of buffer){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
function chunk(type,data){const name=Buffer.from(type),length=Buffer.alloc(4),checksum=Buffer.alloc(4);length.writeUInt32BE(data.length);checksum.writeUInt32BE(crc(Buffer.concat([name,data])));return Buffer.concat([length,name,data,checksum]);}
// The same two cubic wave paths used by the navigation logo.
const curves=[[[2,12],[4,8],[6,6],[8,6]],[[8,6],[10,6],[12,10],[14,10]],[[14,10],[16,10],[18,4],[20,4]]];
const points=curves.flatMap(c=>Array.from({length:25},(_,i)=>{const t=i/24,s=1-t;return [0,1].map(k=>s*s*s*c[0][k]+3*s*s*t*c[1][k]+3*s*t*t*c[2][k]+t*t*t*c[3][k]);}));
function distance(x,y,offset){let best=Infinity;for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],dx=b[0]-a[0],dy=b[1]-a[1];const t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1]-offset)*dy)/(dx*dx+dy*dy||1)));best=Math.min(best,Math.hypot(x-a[0]-t*dx,y-a[1]-offset-t*dy));}return best;}
for(const size of [180,192,512]){
  const pixels=Buffer.alloc((size*3+1)*size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    let color=[11,31,58];const u=((x+.5)/size-.15)*24/.7,v=((y+.5)/size-.15)*24/.7;
    for(const [offset,opacity] of [[0,1],[6,.4]]){const coverage=Math.max(0,Math.min(1,(.75-distance(u,v,offset))*size*.7/24+.5))*opacity;color=color.map((c,k)=>Math.round(c*(1-coverage)+[45,187,218][k]*coverage));}
    const offset=y*(size*3+1)+1+x*3;pixels.set(color,offset);
  }
  const header=Buffer.alloc(13);header.writeUInt32BE(size);header.writeUInt32BE(size,4);header[8]=8;header[9]=2;
  fs.writeFileSync(path.join(__dirname,'../ui-media/app-icon-'+size+'.png'),Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',zlib.deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]));
}
