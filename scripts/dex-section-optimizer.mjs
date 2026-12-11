// Pure partition optimizer. Does not repaint artwork or change control identities.
// Candidate generation is deliberately separate from the production README.
import assert from 'node:assert/strict';
export const identity=z=>z?z.kind==='hardware'?'hw:'+z.id:z.kind+':'+(z.i??''):'decor';
export function optimize(d,base,{maxGap=64,maxExtend=24,minWidth=24,maxExtraFraction=.16}={}){
 const n=base.length;
 function candidate(i,j){
  const y=base[i][0].y,h=base[j-1][0].y+base[j-1][0].h-y;
  const ranges=new Map();
  for(let k=i;k<j;k++)for(const b of base[k])if(b.z){
   const id=identity(b.z),r=ranges.get(id)||{z:b.z,l:b.x,r:b.x+b.w,t:b.y,b:b.y+b.h};
   r.l=Math.min(r.l,b.x);r.r=Math.max(r.r,b.x+b.w);r.t=Math.min(r.t,b.y);r.b=Math.max(r.b,b.y+b.h);ranges.set(id,r);
  }
  const a=[...ranges.values()].sort((a,b)=>a.l-b.l);
  if(a.some(r=>r.t-y>maxExtend||y+h-r.b>maxExtend))return null;
  for(let k=1;k<a.length;k++)if(a[k].l<a[k-1].r)return null;
  // Only decorative gutters can be absorbed, never a different active tile.
  if(a.length){
   if(a[0].l<=maxGap)a[0].l=0;
   if(d.width-a.at(-1).r<=maxGap)a.at(-1).r=d.width;
   for(let k=1;k<a.length;k++){
    const p=a[k-1],q=a[k],gap=q.l-p.r;
    if(gap<=maxGap){const cut=Math.round((p.r+q.l)/2);p.r=cut;q.l=cut;}
   }
  }
  const row=[];let x=0;
  for(const r of a){if(r.l>x)row.push({x,y,w:r.l-x,h});row.push({x:r.l,y,w:r.r-r.l,h,z:r.z});x=r.r;}
  if(x<d.width)row.push({x,y,w:d.width-x,h});
  if(row.some(b=>b.w<minWidth||b.h<23))return null;
  for(let k=i;k<j;k++)for(const b of base[k])if(b.z&&!row.some(r=>identity(r.z)===identity(b.z)&&r.x<=b.x&&r.x+r.w>=b.x+b.w))return null;
  const extra=row.reduce((v,b)=>v+(b.z?b.w*h:0),0)-base.slice(i,j).flat().reduce((v,b)=>v+(b.z?b.w*b.h:0),0);
  if(extra>d.width*h*maxExtraFraction)return null;
  return {row,extra};
 }
 const dp=Array(n+1).fill(null);dp[0]={score:0,rows:[],extra:0};
 for(let j=1;j<=n;j++)for(let i=0;i<j;i++){
  if(!dp[i])continue;const c=candidate(i,j);if(!c)continue;
  const score=dp[i].score+c.row.length*1e6+c.extra;
  if(!dp[j]||score<dp[j].score)dp[j]={score,rows:[...dp[i].rows,c.row],extra:dp[i].extra+c.extra};
 }
 return dp[n]||{rows:base,extra:0,score:Infinity};
}
export function validate(d,base,rows){
 let y=0;
 for(const row of rows){
  assert.ok(row.length);let x=0;const h=row[0].h;
  for(const b of row){
   assert.ok([b.x,b.y,b.w,b.h].every(Number.isInteger));assert.equal(b.x,x);assert.equal(b.y,y);assert.equal(b.h,h);assert.ok(b.w>=24&&h>=23);x+=b.w;
  }
  assert.equal(x,d.width);y+=h;
 }
 assert.equal(y,d.height);
 const all=rows.flat();
 let protectedArea=0,expandedArea=0;
 // Exact rectangular area coverage, not only nine sample points.
 for(const b of base.flat()){
  let covered=0;
  for(const r of all){
   const area=Math.max(0,Math.min(b.x+b.w,r.x+r.w)-Math.max(b.x,r.x))*Math.max(0,Math.min(b.y+b.h,r.y+r.h)-Math.max(b.y,r.y));
   if(!area)continue;
   if(b.z){assert.equal(identity(r.z),identity(b.z),'remapped active source rectangle '+d.id);protectedArea+=area;}
   else if(r.z)expandedArea+=area;
   covered+=area;
  }
  assert.equal(covered,b.w*b.h);
 }
 assert.ok(all.length<=base.flat().length);
 return {protectedArea,expandedArea,expandedFraction:expandedArea/(d.width*d.height)};
}
// When an inactive screen row has the self-state destination, combine it with
// adjacent inactive pieces. Preserve active hardware IDs even when actions match.
export function coalesceInactive(rows,isActive){
 const out=[];
 for(const old of rows){
  const row=[];
  for(const b of old){
   const c={...b,z:b.z&&isActive(b.z)?b.z:undefined};
   const p=row.at(-1);
   if(p&&!p.z&&!c.z)p.w+=c.w;else row.push(c);
  }
  const prev=out.at(-1);
  if(prev&&prev.length===row.length&&prev.every((b,i)=>b.x===row[i].x&&b.w===row[i].w&&identity(b.z)===identity(row[i].z))){
   for(const [i,b] of prev.entries())b.h+=row[i].h;
  }else out.push(row);
 }
 return out;
}
