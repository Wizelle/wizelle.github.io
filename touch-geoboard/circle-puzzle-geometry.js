'use strict';
const CirclePiecesGeometry=(()=>{
  const TAU=2*Math.PI;
  function angle(count,index){return -Math.PI/2+(index+.5)*TAU/count}
  function centroid(count,index,r){const span=TAU/count,d=4*r*Math.sin(span/2)/(3*span),a=angle(count,index);return{x:d*Math.cos(a),y:d*Math.sin(a)}}
  function sectorPath(count,index,cx=0,cy=0,r=100){
    const a=-Math.PI/2+index*TAU/count,b=a+TAU/count;
    return 'M '+cx+' '+cy+' L '+(cx+r*Math.cos(a))+' '+(cy+r*Math.sin(a))+' A '+r+' '+r+' 0 0 1 '+(cx+r*Math.cos(b))+' '+(cy+r*Math.sin(b))+' Z';
  }
  function canPlace(count,index,p,filled,cx=400,cy=190,r=158){
    if(![2,4,6].includes(count)||index<0||index>=count||filled.has(index)||!Number.isFinite(p.x)||!Number.isFinite(p.y))return false;
    const x=p.x-cx,y=p.y-cy,d=Math.hypot(x,y);if(d>r+36)return false;
    if(d<r*.23)return true;
    const a=(Math.atan2(y,x)+Math.PI/2+TAU)%TAU,slot=Math.min(count-1,Math.floor(a/(TAU/count)));
    const c=centroid(count,index,r);
    return slot===index||Math.hypot(x-c.x,y-c.y)<=r*.44;
  }
  return Object.freeze({sectorPath,centroid,canPlace});
})();

const ShapePiecesGeometry=(()=>{
  function outer(shape,r){
    if(shape==='quad'){const s=r*.9;return[{x:-s,y:-s},{x:s,y:-s},{x:s,y:s},{x:-s,y:s}]}
    if(shape==='tri'){const x=2*r/Math.sqrt(3);return[{x:0,y:-r},{x,y:r},{x:-x,y:r}]}
    return [];
  }
  function midpoint(a,b){return{x:(a.x+b.x)/2,y:(a.y+b.y)/2}}
  function parts(shape,count,r=158){
    if(![2,4,6].includes(count))return [];
    if(shape==='quad'){
      const s=r*.9,cols=count===6?3:2,rows=count/cols,out=[];
      for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
        const x=-s+col*2*s/cols,y=-s+row*2*s/rows,w=2*s/cols,h=2*s/rows;
        out.push([{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}]);
      }return out;
    }
    if(shape==='tri'){
      const[a,b,c]=outer(shape,r),ab=midpoint(a,b),bc=midpoint(b,c),ca=midpoint(c,a);
      if(count===2)return[[a,b,bc],[a,bc,c]];
      if(count===4)return[[a,ab,ca],[ab,b,bc],[ca,bc,c],[ab,bc,ca]];
      const center={x:(a.x+b.x+c.x)/3,y:(a.y+b.y+c.y)/3};
      return[[center,a,ab],[center,ab,b],[center,b,bc],[center,bc,c],[center,c,ca],[center,ca,a]];
    }return [];
  }
  function polygonPath(vertices,cx=0,cy=0){return vertices.map((p,i)=>(i?'L ':'M ')+(cx+p.x)+' '+(cy+p.y)).join(' ')+' Z'}
  function path(shape,count,index,cx=0,cy=0,r=100){return shape==='circle'?CirclePiecesGeometry.sectorPath(count,index,cx,cy,r):polygonPath(parts(shape,count,r)[index],cx,cy)}
  function centroid(shape,count,index,r){
    if(shape==='circle')return CirclePiecesGeometry.centroid(count,index,r);
    const ps=parts(shape,count,r)[index];return{x:ps.reduce((s,p)=>s+p.x,0)/ps.length,y:ps.reduce((s,p)=>s+p.y,0)/ps.length};
  }
  function inside(p,ps){
    let hit=false;for(let i=0,j=ps.length-1;i<ps.length;j=i++){const a=ps[i],b=ps[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)hit=!hit}return hit;
  }
  function edgeDistance(p,a,b){const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy)));return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy)}
  function canPlace(shape,count,index,p,filled,cx=400,cy=190,r=158){
    if(shape==='circle')return CirclePiecesGeometry.canPlace(count,index,p,filled,cx,cy,r);
    const ps=parts(shape,count,r)[index];if(!ps||filled.has(index)||!Number.isFinite(p.x)||!Number.isFinite(p.y))return false;
    const q={x:p.x-cx,y:p.y-cy};return inside(q,ps)||ps.some((a,i)=>edgeDistance(q,a,ps[(i+1)%ps.length])<=r*.12);
  }
  function compatible(shape,count,piece,slot,r=158){
    if(shape==='circle')return piece===slot;
    const ps=parts(shape,count,r),a=ps[piece],b=ps[slot];if(!a||!b||a.length!==b.length)return false;
    const ca=centroid(shape,count,piece,r),cb=centroid(shape,count,slot,r),normalize=(poly,c)=>poly.map(p=>({x:p.x-c.x,y:p.y-c.y})).sort((u,v)=>Math.abs(u.x-v.x)>1e-7?u.x-v.x:u.y-v.y);
    const na=normalize(a,ca),nb=normalize(b,cb);return na.every((p,i)=>Math.hypot(p.x-nb[i].x,p.y-nb[i].y)<1e-7);
  }
  function suggestedSlot(shape,count,piece,filled,r=158){
    if(!filled.has(piece))return piece;
    for(let i=0;i<count;i++)if(!filled.has(i)&&compatible(shape,count,piece,i,r))return i;
    return null;
  }
  function matchSlot(shape,count,piece,p,filled,cx=400,cy=190,r=158){
    const preferred=suggestedSlot(shape,count,piece,filled,r);
    if(preferred!==null&&canPlace(shape,count,preferred,p,filled,cx,cy,r))return preferred;
    let best=null,distance=Infinity;
    for(let i=0;i<count;i++){
      if(!compatible(shape,count,piece,i,r)||!canPlace(shape,count,i,p,filled,cx,cy,r))continue;
      const c=centroid(shape,count,i,r),d=Math.hypot(p.x-cx-c.x,p.y-cy-c.y);if(d<distance){best=i;distance=d}
    }return best;
  }
  return Object.freeze({outer,parts,path,polygonPath,centroid,canPlace,compatible,suggestedSlot,matchSlot});
})();
