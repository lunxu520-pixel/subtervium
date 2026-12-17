"use strict";
// Only loaded on the subsurface route. No changes to the project schema.
globalThis.GeoLab=(()=>{
 const {check,arr,section:table}=Eng;
 const constants=Object.freeze({day:86400,year:365.25*86400,mD:9.869233e-16,
   G:6.67430e-11,mu0:4*Math.PI*1e-7,rad:Math.PI/180,water:4.18e6});
 const grid=(nx,ny,L,H)=>{
   check([nx,ny].every(x=>Number.isInteger(x)&&x>0)&&L>0&&H>0,"Grid");
   const dx=L/nx,dy=H/ny;
   return {nx,ny,dx,dy,cells:arr(nx*ny,i=>[(i%nx+.5)*dx,(Math.floor(i/nx)+.5)*dy])};
 };
 const models={};
 function add(id,name,fields,formula,scope,ref,compute,links){
   Eng.register(id,name,fields,formula,scope,"",compute);
   models[id]={...Eng.modules[id],ref,links};
 }
 function run(id,v={}){
   check(Object.hasOwn(models,id),"Model");
   const r=Eng.run(id,v);
   for(const a of r.maps||[])check(a.data.length===a.nx*a.ny&&a.data.every(x=>x===null||Number.isFinite(x)),"Invalid field");
   return r;
 }
 const map=(name,unit,nx,ny,data,axes,extra={})=>({name,unit,nx,ny,data,axes,...extra});
 return {constants,grid,models,add,run,table,map,solve:PetroScience};
})();
