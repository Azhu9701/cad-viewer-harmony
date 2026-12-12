// SPDX-License-Identifier: GPL-3.0-or-later
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {createHash}=require("node:crypto");
const transfer=require("../../entry/src/main/resources/rawfile/viewer/linked/studio/cloud-transfer.js");
const reference=bytes=>createHash("sha256").update(bytes).digest("hex");

test("incremental SHA-256 handles padding boundaries, offset views and uneven chunks", async()=>{
  for (const n of [0,1,55,56,63,64,65,127,128,513,2*1024*1024+127]) {
    const bytes=Uint8Array.from({length:n+7},(_,i)=>(i*139)%251).subarray(7);
    const h=new transfer.Sha256();
    for (let i=0;i<n;i+=117) h.update(bytes.subarray(i,i+117));
    assert.equal(h.hex(),reference(bytes)); assert.equal(transfer.hash(bytes),reference(bytes));
    if (n) assert.equal(await transfer.digest({size:n,read:(o,l)=>bytes.subarray(o,o+l)},null,()=>{}),reference(bytes));
  }
});

test("pause, retry and validate identity before transferring a single byte",async()=>{
  const bytes=new Uint8Array(11).fill(2), sha256=reference(bytes), seen=[];
  const target={workspaceId:"w",folderId:"",name:"a.dxf"};
  const job={...target,sha256,size:11,chunkSize:4,chunkCount:3,received:[0,2],receivedBytes:7,fileId:"",status:"open"};
  const result={...target,size:11,sha256,version:1};
  const args={job,target,sha256,source:{size:11,read:(o,l)=>bytes.subarray(o,o+l)},progress:()=>{},
    chunk(index,sha256,part){seen.push(index);assert.equal(reference(part),sha256);
      if (seen.length===1) throw Object.assign(Error(),{retryable:true}); return {index,sha256};},finish:()=>result};
  await assert.rejects(transfer.send({...args,sha256:"bad"}),/SHA-256/);
  await assert.rejects(transfer.send({...args,target:{...target,folderId:"elsewhere"}}),/目标/);
  await assert.rejects(transfer.send({...args,signal:AbortSignal.abort()}),{name:"AbortError"});
  assert.deepEqual(seen,[]); assert.deepEqual(await transfer.send(args),result); assert.deepEqual(seen,[1,1]);
  const completed={...job,received:[0,1,2],receivedBytes:11,status:"completed",result};
  assert.deepEqual(await transfer.send({...args,job:completed,finish:()=>assert.fail()}),result);
  assert.deepEqual(seen,[1,1]);
});
