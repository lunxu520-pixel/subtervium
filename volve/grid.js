"use strict";
// Metric corner-point subset. I is fastest. Offsets into the doubled ZCORN lattice.
globalThis.CornerGrid=(()=>{
 const assert=(v,k)=>{if(!v)throw Error(k)};
 const known=/^[ \t]*(SPECGRID|DIMENS|MAPAXES|COORD|ZCORN|ACTNUM|PORO|PERMX|GRIDUNIT|MAPUNITS|FIELD|INCLUDE|BOX|CARFIN|RADIAL|EDIT|ENDBOX)\b/gim;
 function block(text,k,count){
   const a=k==="ACTNUM"?new Uint8Array(count):new Float64Array(count);
   const re=/\S+/g,number=/^(?:(\d+)\*)?([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eEdD][+-]?\d+)?)$/;
   let n=0;
   for(let t;t=re.exec(text);){
     const m=number.exec(t[0]);assert(m,k+" · token "+(n+1));
     const repeat=+(m[1]??1),v=+m[2].replace(/d/i,"E");
     assert(repeat>=1&&n+repeat<=count&&Number.isFinite(v),k+" · length/value");
     if(k==="ACTNUM")assert(v===1||v===0,k);
     if(k==="PORO")assert(v>=0&&v<=1,k);
     if(k==="PERMX")assert(v>=0,k);
     if(repeat===1)a[n]=v;else a.fill(v,n,n+repeat);
     n+=repeat;
   }
   assert(n===count,k+" · "+n+" ≠ "+count);
   return a;
 }
 function parse(sources,progress=()=>{}){
   const blocks={},masks=[];
   for(let text of sources){
     text=text.replace(/--[^\r\n]*/g,"");
     const geom=/^[ \t]*ZCORN\b/im.test(text);
     for(const found of text.matchAll(known)){
       const k=found[1].toUpperCase();
       assert(!["FIELD","INCLUDE","CARFIN","RADIAL","BOX","EDIT","ENDBOX"].includes(k),"Unsupported · "+k);
       const end=text.indexOf("/",found.index);
       assert(end!==-1,k+" · /");
       const data=text.slice(found.index+found[0].length,end).trim();
       if(k==="ACTNUM"){masks.push({geom,data});continue}
       if(k==="GRIDUNIT"||k==="MAPUNITS"){assert(/^['"]?MET(?:RE|ER)S?\b/i.test(data),k+" · m");continue}
       assert(!(k in blocks),k+" · duplicate");blocks[k]=data;
     }
   }
   const shape=blocks.SPECGRID??blocks.DIMENS;
   assert(shape&&blocks.COORD&&blocks.ZCORN,"SPECGRID / DIMENS + COORD + ZCORN");
   const spec=shape.split(/\s+/),[nx,ny,nz]=spec.slice(0,3).map(Number),n=nx*ny*nz;
   assert([nx,ny,nz].every(x=>Number.isInteger(x)&&x>0&&x<=1024)&&n<=1500000,"IJK · ≤ 1500000");
   assert(spec.length<=5&&(!spec[3]||spec[3]==="1")&&(!spec[4]||spec[4].toUpperCase()==="F"),"Cartesian SPECGRID");
   assert(new Set(masks.map(x=>x.geom)).size===masks.length,"ACTNUM · duplicate");
   if(blocks.DIMENS&&blocks.SPECGRID)assert(blocks.DIMENS.split(/\s+/).map(Number).join()===[nx,ny,nz].join(),"DIMENS");
   const g={nx,ny,nz,n,geo:true,origin:[0,0],unit:[1,0,0,1]};
   if(blocks.MAPAXES){
     const [yx,yy,x,y,xx,xy]=block(blocks.MAPAXES,"MAPAXES",6);
     const a=Math.hypot(xx-x,xy-y),b=Math.hypot(yx-x,yy-y);
     assert(a*b>0&&Math.abs((xx-x)*(yy-y)-(xy-y)*(yx-x))>1e-9*a*b,"MAPAXES");
     g.origin=[x,y];g.unit=[(xx-x)/a,(xy-y)/a,(yx-x)/b,(yy-y)/b];
   }
   g.coord=block(blocks.COORD,"COORD",6*(nx+1)*(ny+1));progress(.1);
   g.z=block(blocks.ZCORN,"ZCORN",8*n);progress(.68);
   for(const p of ["PORO","PERMX"])if(blocks[p])g[p]=block(blocks[p],p,n);
   progress(.9);
   for(const m of masks)g[m.geom?"embedded":"external"]=block(m.data,"ACTNUM",n);
   if(!masks.length){g.all=new Uint8Array(n).fill(1)}
   g.counts={};
   for(const k of ["embedded","external","all"])if(g[k])g.counts[k]=g[k].reduce((s,v)=>s+v,0);
   progress(1);return g;
 }
 function corners(g,i,j,k){
   const {nx,ny,nz,coord,z,unit,origin}=g;
   assert([i,j,k].every((x,l)=>Number.isInteger(x)&&x>=0&&x<[nx,ny,nz][l]),"IJK");
   const out=[];
   for(let c=0;c<8;c++){
     const a=c&1,b=(c>>1)&1,d=c>>2;
     const h=z[2*i+a+2*nx*(2*j+b+2*ny*(2*k+d))],p=6*(i+a+(nx+1)*(j+b));
     const dz=coord[p+5]-coord[p+2];
     if(!dz)assert(coord[p]===coord[p+3]&&coord[p+1]===coord[p+4],"Degenerate pillar");
     const t=dz?(h-coord[p+2])/dz:0;
     const x=coord[p]+t*(coord[p+3]-coord[p]),y=coord[p+1]+t*(coord[p+4]-coord[p+1]);
     out.push([origin[0]+x*unit[0]+y*unit[2],origin[1]+x*unit[1]+y*unit[3],h]);
   }
   return out;
 }
 function layer(g,k,key){
   const cells=[];
   assert(g.counts[key]!=null,"ACTNUM");
   for(let j=0;j<g.ny;j++)for(let i=0;i<g.nx;i++){
     const ix=i+g.nx*(j+g.ny*k);
     if(!g[key][ix])continue;
     const c=corners(g,i,j,k),z=c.reduce((s,p)=>s+p[2],0)/8;
     const h=c.slice(0,4).reduce((s,p,b)=>s+c[b+4][2]-p[2],0)/4;
     cells.push({i,j,k,c,z,h,PORO:g.PORO?.[ix],PERMX:g.PERMX?.[ix]});
   }
   return cells;
 }
 return {parse,layer,corners,block};
})();