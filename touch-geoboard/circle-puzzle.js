'use strict';
(()=>{
  const board=document.querySelector('#puzzle-board'),tray=document.querySelector('#piece-tray'),section=document.querySelector('#puzzle-activity'),status=document.querySelector('#puzzle-feedback');
  const geometry=ShapePiecesGeometry,namespace='http://www.w3.org/2000/svg';
  const cx=400,cy=190,r=158,colors={2:'#f47b27',4:'#efd526',6:'#58b9df'};
  let count=2,filled=new Set(),usedPieces=new Set(),chosen=null,active=null,ghost=null;
  function element(tag,attrs){const e=document.createElementNS(namespace,tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,v);return e}
  function pieceSvg(index,radius=100){
    const e=element('svg',{viewBox:'-124 -112 248 224','aria-hidden':'true'});
    e.append(element('path',{d:geometry.path(shape,count,index,0,0,radius),fill:colors[count],stroke:'#815329','stroke-width':2,'stroke-linejoin':'round'}));return e;
  }
  function renderBoard(){
    board.replaceChildren();
    const hint=chosen===null?null:geometry.suggestedSlot(shape,count,chosen,filled,r);
    for(let i=0;i<count;i++){
      if(i===hint&&!filled.has(i))continue;
      board.append(element('path',{d:geometry.path(shape,count,i,cx,cy,r),fill:filled.has(i)?colors[count]:'#d3d8df',stroke:'#fff','stroke-width':4,'stroke-linejoin':'round','data-slot':i}));
    }
    if(shape==='circle')board.append(element('circle',{cx,cy,r,fill:'none',stroke:'#c0cad8','stroke-width':2}));
    else board.append(element('path',{d:geometry.polygonPath(geometry.outer(shape,r),cx,cy),fill:'none',stroke:'#c0cad8','stroke-width':2}));
    if(hint!==null)board.append(element('path',{d:geometry.path(shape,count,hint,cx,cy,r),fill:'#ffe0ea',stroke:'#d7263d','stroke-width':10,'stroke-linejoin':'round','data-slot':hint}));
  }
  function updateSelection(){
    tray.querySelectorAll('button').forEach(b=>{const on=Number(b.dataset.piece)===chosen;b.classList.toggle('piece-selected',on);b.setAttribute('aria-pressed',String(on))});
    renderBoard();
  }
  function renderTray(){
    tray.replaceChildren();tray.style.setProperty('--piece-count',count);
    for(let i=0;i<count;i++){
      const button=document.createElement('button');button.type='button';button.className='circle-piece';button.dataset.piece=i;button.disabled=usedPieces.has(i);button.setAttribute('aria-label',(i+1)+'번 '+names[shape]+' 조각'+(usedPieces.has(i)?', 맞춤':''));button.setAttribute('aria-pressed',String(chosen===i));button.append(pieceSvg(i));
      button.addEventListener('pointerdown',e=>startPiece(e,i,button));
      button.addEventListener('pointermove',movePiece);
      button.addEventListener('pointerup',finishPiece);
      button.addEventListener('pointercancel',cancelPointer);
      button.addEventListener('lostpointercapture',cancelPointer);
      button.addEventListener('click',e=>{if(e.detail===0&&!active&&!usedPieces.has(i)&&mode==='puzzle'){chosen=i;updateSelection()}});
      tray.append(button);
    }
    updateSelection();
  }
  function clearPointer(){
    const previous=active;active=null;if(ghost){ghost.remove();ghost=null}
    if(previous)try{if(previous.node.hasPointerCapture(previous.id))previous.node.releasePointerCapture(previous.id)}catch{}
  }
  function reset(){
    clearPointer();clearCelebration();filled=new Set();usedPieces=new Set();chosen=null;done=false;status.textContent='조각을 끌어 '+names[shape]+'을 완성하세요.';status.style.color='#566b85';
    section.querySelectorAll('[data-pieces]').forEach(b=>{const on=Number(b.dataset.pieces)===count;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on))});
    renderBoard();renderTray();
  }
  function point(event){let p=board.createSVGPoint();p.x=event.clientX;p.y=event.clientY;return p.matrixTransform(board.getScreenCTM().inverse())}
  async function playPieceSnap(){
    if(!sound)return;
    unlock();if(!audio)return;
    try{
      await audio.resume();if(!sound)return;
      const start=audio.currentTime+.005,master=audio.createGain();
      master.gain.value=.42;master.connect(audio.destination);
      const buffer=audio.createBuffer(1,Math.ceil(audio.sampleRate*.016),audio.sampleRate),data=buffer.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/data.length,3);
      for(const [offset,level,frequency] of [[0,.34,1400],[.028,.22,820]]){
        const when=start+offset,noise=audio.createBufferSource(),filter=audio.createBiquadFilter(),noiseGain=audio.createGain();
        noise.buffer=buffer;filter.type='bandpass';filter.frequency.value=1800;filter.Q.value=.8;noiseGain.gain.value=level;
        noise.connect(filter);filter.connect(noiseGain);noiseGain.connect(master);noise.start(when);noise.stop(when+.02);
        const tone=audio.createOscillator(),gain=audio.createGain();
        tone.type='triangle';tone.frequency.setValueAtTime(frequency,when);tone.frequency.exponentialRampToValueAtTime(frequency*.46,when+.025);
        gain.gain.setValueAtTime(.0001,when);gain.gain.exponentialRampToValueAtTime(level*.65,when+.001);gain.gain.exponentialRampToValueAtTime(.0001,when+.032);
        tone.connect(gain);gain.connect(master);tone.start(when);tone.stop(when+.035);
      }
      setTimeout(()=>master.disconnect(),180);
    }catch{}
  }
  function place(index,event){
    if(mode!=='puzzle'||filled.size===count)return;
    if(usedPieces.has(index))return;
    const slot=geometry.matchSlot(shape,count,index,point(event),filled,cx,cy,r);
    if(slot===null){feedback(false);return}
    playPieceSnap();filled.add(slot);usedPieces.add(index);chosen=null;renderBoard();renderTray();
    if(filled.size===count){done=true;feedback(true)}
    else{status.textContent='';status.style.color='#566b85'}
  }
  function startPiece(event,index,button){
    if(mode!=='puzzle'||active||usedPieces.has(index)||event.button!==0)return;
    event.preventDefault();unlock();chosen=index;updateSelection();
    active={id:event.pointerId,index,node:button,x:event.clientX,y:event.clientY,moved:false,kind:'piece'};button.setPointerCapture(event.pointerId);
  }
  function movePiece(event){
    if(!active||active.kind!=='piece'||event.pointerId!==active.id)return;
    event.preventDefault();if(Math.hypot(event.clientX-active.x,event.clientY-active.y)>10)active.moved=true;
    if(!active.moved)return;
    if(!ghost){ghost=document.createElement('div');ghost.className='puzzle-ghost';ghost.setAttribute('aria-hidden','true');const image=element('svg',{viewBox:(-r)+' '+(-r)+' '+(2*r)+' '+(2*r)});image.append(element('path',{d:geometry.path(shape,count,active.index,0,0,r),fill:colors[count],stroke:'#815329','stroke-width':2}));ghost.append(image);document.body.append(ghost)}
    const m=board.getScreenCTM(),scale=Math.hypot(m.a,m.b),c=geometry.centroid(shape,count,active.index,r);
    ghost.style.width=2*r*scale+'px';ghost.style.height=2*r*scale+'px';ghost.style.left=event.clientX-(r+c.x)*scale+'px';ghost.style.top=event.clientY-(r+c.y)*scale+'px';
  }
  function finishPiece(event){
    if(!active||active.kind!=='piece'||event.pointerId!==active.id)return;
    event.preventDefault();const previous=active;const moved=previous.moved||Math.hypot(event.clientX-previous.x,event.clientY-previous.y)>10;clearPointer();
    if(moved)place(previous.index,event);
  }
  function cancelPointer(event){if(active&&active.id===event.pointerId)clearPointer()}
  board.addEventListener('pointerdown',event=>{
    if(mode!=='puzzle'||chosen===null||active||event.button!==0||filled.size===count)return;
    event.preventDefault();active={id:event.pointerId,index:chosen,node:board,kind:'target'};board.setPointerCapture(event.pointerId);
  });
  board.addEventListener('pointerup',event=>{if(!active||active.kind!=='target'||active.id!==event.pointerId)return;event.preventDefault();const index=active.index;clearPointer();place(index,event)});
  board.addEventListener('pointercancel',cancelPointer);
  board.addEventListener('lostpointercapture',cancelPointer);
  section.addEventListener('contextmenu',event=>event.preventDefault());
  section.addEventListener('selectstart',event=>event.preventDefault());
  window.addEventListener('blur',clearPointer);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clearPointer()});
  section.querySelectorAll('[data-pieces]').forEach(b=>b.addEventListener('click',()=>{count=Number(b.dataset.pieces);reset()}));
  document.querySelector('#puzzle-reset').addEventListener('click',reset);
  const geoboardActivity=window.enterActivity,geoboardHome=window.goHome,geoboardFeedback=window.feedback;
  window.feedback=function(ok){
    if(mode!=='puzzle'){geoboardFeedback(ok);return}
    status.textContent=ok?'완성':'다시 해보세요';status.style.color=ok?'#167747':'#a55420';playFeedback(ok,ok ? .09 : 0);if(ok)celebrate();
  };
  window.enterActivity=function(nextShape,nextMode=mode||'trace'){
    clearPointer();section.classList.add('hidden');document.querySelectorAll('[data-mode="puzzle"]').forEach(b=>b.classList.remove('hidden'));
    if(nextMode!=='puzzle'){geoboardActivity(nextShape,nextMode);return}
    shape=nextShape;mode='puzzle';lines=[];drag=null;live=null;selected=null;
    unlock();document.querySelector('#app-main').classList.remove('home-mode');document.querySelector('#home-screen').classList.add('hidden');document.querySelector('#home').classList.remove('hidden');document.querySelector('#activity').classList.add('hidden');section.classList.remove('hidden');
    document.querySelector('#heading').textContent=icons[shape]+' '+names[shape]+' 조각을 맞추세요.';
    section.setAttribute('aria-label',names[shape]+' 조각 맞추기');board.setAttribute('aria-label',names[shape]+' 조각을 맞추는 판');document.querySelector('#puzzle-hint').textContent='아래 조각을 '+names[shape]+'의 빈칸으로 끌어 놓으세요. 조각을 누른 뒤 빈칸을 눌러도 맞출 수 있어요.';
    document.querySelectorAll('[data-mode]').forEach(b=>{const on=b.dataset.mode===mode;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on))});reset();
  };
  window.goHome=function(){clearPointer();section.classList.add('hidden');geoboardHome()};
})();
