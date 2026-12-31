"use strict";
(()=>{
  // Classic ZIP, stored files only. Fixed DOS timestamp for byte-stable output.
  const crcTable=Uint32Array.from({length:256},(_,byte)=>{
    let v=byte;
    for(let i=0;i<8;i++)v=(v>>>1)^((v&1)?0xedb88320:0);
    return v;
  });
  function crc32(bytes){
    let crc=0xffffffff;
    for(const b of bytes)crc=(crc>>>8)^crcTable[(crc^b)&255];
    return (crc^0xffffffff)>>>0;
  }
  function archive(files){
    const enc=new TextEncoder();
    const entries=Object.entries(files).map(([filename,text])=>{
      if(typeof text!=="string")throw Error(filename+" requires text");
      const name=enc.encode(filename),data=enc.encode(text);
      return {name,data,crc:crc32(data)};
    });
    const size=entries.reduce((s,e)=>s+76+2*e.name.length+e.data.length,22);
    if(size>0xffffffff)throw Error("ZIP32 size exceeded");
    const bytes=new Uint8Array(size),view=new DataView(bytes.buffer);
    let at=0;
    const u16=x=>{view.setUint16(at,x,true);at+=2};
    const u32=x=>{view.setUint32(at,x,true);at+=4};
    const write=a=>{bytes.set(a,at);at+=a.length};
    function common(e){
      u16(20);u16(0x800);u16(0);u16(0);u16(33);
      u32(e.crc);u32(e.data.length);u32(e.data.length);
      u16(e.name.length);u16(0);
    }
    for(const e of entries){
      e.offset=at;
      u32(0x04034b50);common(e);write(e.name);write(e.data);
    }
    const offset=at;
    for(const e of entries){
      u32(0x02014b50);u16(20);common(e);
      u16(0);u16(0);u16(0);u32(0);u32(e.offset);write(e.name);
    }
    const length=at-offset;
    u32(0x06054b50);u16(0);u16(0);u16(entries.length);u16(entries.length);
    u32(length);u32(offset);u16(0);
    return bytes;
  }

  // This standalone script runs in the extracted directory, without browser
  // state, remote dependencies or any access to the exporting page.
  const replay=String.raw`"use strict";
const fs=require("node:fs");
const path=require("node:path");
const {createHash}=require("node:crypto");
const read=file=>fs.readFileSync(path.join(__dirname,file));
const current=JSON.parse(read("study.json").toString("utf8"));
const revision=createHash("sha256").update(read("solver.js")).digest("hex");
const runs=[["current",current]];
if(current.baseline!==null)runs.push(["baseline",current.baseline]);
for(const [name,run] of runs){
  if(!run||run.revision!==revision)throw Error(name+": solver.js SHA-256 mismatch");
  if(run.synthetic!==(run.id!=="wells"&&run.id!=="crosswell"))throw Error(name+": inconsistent data origin");
  if(typeof run.id!=="string"||run.id!==current.id||!run.v||!run.result)
    throw Error(name+": invalid study");
}
function compare(actual,saved,key){
  if(typeof actual==="number"&&typeof saved==="number"){
    const delta=Math.abs(actual-saved);
    const tolerance=1e-9+1e-8*Math.max(Math.abs(actual),Math.abs(saved));
    if(!Number.isFinite(actual)||!Number.isFinite(saved)||delta>tolerance)
      throw Error(key+": expected "+saved+", computed "+actual);
    return;
  }
  if(actual===saved)return;
  if(!actual||!saved||typeof actual!=="object"||typeof saved!=="object"||
     Array.isArray(actual)!==Array.isArray(saved))
    throw Error(key+": value or type mismatch");
  if(Array.isArray(actual)&&actual.length!==saved.length)
    throw Error(key+": length mismatch");
  for(const k of Object.keys(actual)){
    if(!Object.hasOwn(saved,k))throw Error(key+"."+k+": missing saved key");
    compare(actual[k],saved[k],key+"."+k);
  }
  for(const k of Object.keys(saved))
    if(!Object.hasOwn(actual,k))throw Error(key+"."+k+": unexpected saved key");
}
let response=null;
globalThis.onmessage=null;
globalThis.postMessage=message=>{
  if(message.progress)return;
  if(message.error)throw Error(message.error);
  if(response||!message.result)throw Error("Expected a single worker result");
  response=message.result;
};
require("./solver.js");
for(const [name,{id,v,result}] of runs){
  response=null;
  globalThis.onmessage({data:{id,v}});
  if(!response)throw Error(name+": missing worker result");
  compare(response,result,name+".result");
  console.log("PASS",name,id,"full result verified");
}
console.log("PASS solver.js SHA-256",revision);
`;
  const readme=`# Subtervium · offline experiment

## Replay

1. Extract all seven files together into an empty folder. Keep solver.js unchanged, including line endings.
2. Review both scripts before running them. Only run exports from a trusted source.
3. With Node.js 22 or newer installed, open a terminal in that folder and run:

    node replay.cjs

No packages, web server or network connection are needed. The command checks the SHA-256 of solver.js before loading it, runs the saved inputs and verifies every result field. A pinned baseline is rerun separately with the same solver. A mismatch stops execution and returns a nonzero exit code. Each numeric pair must differ by at most 1e-9 + 1e-8 times the larger absolute value. Arrays must match in order and length. Object keys, strings, booleans and nulls must match exactly.

## Files and limits

- study.json contains the study identifier, input parameters, synthetic flag, solver revision, full output and optional baseline.
- solver.js is the saved computational worker. replay.cjs invokes it locally.
- samples.csv, manuscript.md and figure.svg are presentation snapshots. Replay verifies the numerical record, not these renderings.
- The digest checks consistency with the enclosed record. It does not authenticate the archive. Floating-point differences across runtimes can affect comparisons.
- Check the synthetic flag and the assumptions in manuscript.md. Reproducing a simulation does not validate field applicability or provide operational guidance.
`;
  globalThis.TerraBundle=(current,baseline,modelSource,manuscript,csv,svg)=>archive({
    "study.json":JSON.stringify({...current,baseline:baseline??null}),
    "samples.csv":csv,
    "manuscript.md":manuscript,
    "figure.svg":svg,
    "solver.js":modelSource,
    "README.md":readme,
    "replay.cjs":replay
  });
})();
