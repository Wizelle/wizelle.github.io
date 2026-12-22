'use strict';
const renamedSubjects=new Map([['왕자가','남자 아이가'],['공주가','여자 아이가']]);
const defaults={who:['고양이가','강아지가','토끼가','곰이','공룡이','펭귄이','로봇이','우주인이',...renamedSubjects.values()],how:['하늘을 나는','바다를 헤엄치는','춤을 추는','청소를 하는','공부를 하는','책을 읽는','학교에 가는','앉아서 버스를 타는','맛있는 걸 먹는','요리를 하는']};
const $=s=>document.querySelector(s);
let lists=structuredClone(defaults),selected={who:null,how:null},sound=true,picking=null;
try{
  const saved=JSON.parse(localStorage.getItem('picture-prompt-v1'));
  if(saved){
    const updateSubjects=!saved.subjectNamesUpdated;
    for(const key of ['who','how']){
      const savedWords=saved.lists?.[key];
      let word=saved.selected?.[key];
      const migrate=key==='who'&&updateSubjects;
      if(Array.isArray(savedWords)&&savedWords.length&&savedWords.every(item=>typeof item==='string')){
        lists[key]=savedWords.slice(0,30);
        if(migrate)lists[key]=[...new Set(lists[key].map(item=>renamedSubjects.get(item)??item))];
      }
      if(migrate)word=renamedSubjects.get(word)??word;
      if(lists[key].includes(word))selected[key]=word;
    }
    sound=saved.sound!==false;
  }
}catch{}
function persist(nextLists=lists,nextSelection=selected){
  try{
    localStorage.setItem('picture-prompt-v1',JSON.stringify({lists:nextLists,selected:nextSelection,sound,subjectNamesUpdated:true}));
    return true;
  }catch{
    if(!$('#teacher').open)toast('현재 브라우저에서는 저장할 수 없습니다.');
    return false;
  }
}
let toastTimer;
function toast(t){$('#toast').textContent=t;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),2800);}
let audio;
function beep(frequency=620,duration=.12,volume=.035){if(!sound)return;try{audio??=new(window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume().catch(()=>{});const o=audio.createOscillator(),g=audio.createGain();o.connect(g);g.connect(audio.destination);o.frequency.setValueAtTime(frequency,audio.currentTime);g.gain.setValueAtTime(volume,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);o.start();o.stop(audio.currentTime+duration+.01);}catch{}}
const spins=new Map();
function sentence(){return selected.who&&selected.how?selected.who+' '+selected.how+' 그림 그려줘':'';}
function render(){for(const k of ['who','how']){if(!spins.has(k))$('#'+k+' span').textContent=selected[k]||'—';$('#'+k).setAttribute('aria-expanded',String(k===picking));}
$('#sound').textContent=sound?'♪ 소리 켜짐':'♪ 소리 꺼짐';$('#sound').setAttribute('aria-pressed',String(sound));$('#result').hidden=!sentence()||!!picking;$('#picker').hidden=!picking;
if(picking){$('#picker-title').textContent=picking==='who'?'누구인지 골라 주세요':'어떤 모습인지 골라 주세요';$('#picker').dataset.kind=picking;$('#words').replaceChildren(...lists[picking].map(word=>{const b=document.createElement('button');b.textContent=word;b.dataset.word=word;b.setAttribute('aria-pressed',String(selected[picking]===word));return b;}));}}
function choose(k,word,animateTap=true){selected[k]=word;if(animateTap)picking=null;render();persist();beep();if(animateTap){const e=$('#'+k+' span');e.classList.remove('pop');void e.offsetWidth;e.classList.add('pop');}}

const spinSteps=[46,49,55,64,77,96,122,154,160,177];

function spin(k,direction){
  if(spins.has(k))return;
  const words=lists[k];
  const options=words.filter(word=>word!==selected[k]);
  const finalOptions=options.length?options:words;
  const result=finalOptions[Math.floor(Math.random()*finalOptions.length)];
  picking=null;
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){
    choose(k,result,false);
    return;
  }

  const slot=$('#'+k);
  const label=slot.querySelector('span');
  label.classList.remove('pop');
  const next=document.createElement('span');
  next.setAttribute('aria-hidden','true');
  slot.append(next);
  slot.classList.add('spinning');
  slot.setAttribute('aria-busy','true');
  const state={timer:null,animations:[],finish};
  spins.set(k,state);
  render();
  let index=words.indexOf(selected[k]);
  let step=0;

  function finish(commit){
    clearTimeout(state.timer);
    for(const animation of state.animations)animation.cancel();
    next.remove();
    slot.classList.remove('spinning');
    slot.removeAttribute('aria-busy');
    spins.delete(k);
    if(commit)choose(k,result,false);
  }

  function advance(){
    const duration=spinSteps[step];
    const last=step===spinSteps.length-1;
    index=(index+direction+words.length)%words.length;
    next.textContent=last?result:words[index];
    const distance=direction*slot.clientHeight;
    const timing={duration,fill:'both',easing:last?'ease-out':'linear'};
    state.animations=[
      label.animate([{transform:'translateY(0)'},{transform:`translateY(${distance}px)`}],timing),
      next.animate([{transform:`translateY(${-distance}px)`},{transform:'translateY(0)'}],timing)
    ];
    beep(380+step*13,.035,.027);
    state.timer=setTimeout(()=>{
      if(last){finish(true);return;}
      label.textContent=next.textContent;
      for(const animation of state.animations)animation.cancel();
      step++;
      advance();
    },duration);
  }
  advance();
}

function cancelSpins(){for(const state of spins.values())state.finish(false);}
function openPicker(key){if(spins.has(key))return;picking=key;render();beep();}
const contacts=new Set();let gesture=null;
document.addEventListener('pointerdown',e=>{contacts.add(e.pointerId);if(contacts.size>1){gesture=null;cancelTeacherHold();return;}if(e.button!==0&&e.pointerType==='mouse')return;
const b=e.target.closest('button');if(!b||b.closest('dialog, #result, #words, #teacher-trigger'))return;e.preventDefault();
if(b.dataset.slot){const key=b.dataset.slot;if(spins.has(key))return;gesture={id:e.pointerId,key,x:e.clientX,y:e.clientY,moved:false};b.setPointerCapture?.(e.pointerId);return;}
run(b.dataset.action);
},{passive:false});
document.addEventListener('pointermove',e=>{
  if(gesture?.id===e.pointerId&&Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)>12)gesture.moved=true;
},{passive:true});
function release(e){
  const singlePointer=contacts.size===1;
  contacts.delete(e.pointerId);
  if(gesture?.id!==e.pointerId)return;
  const {key,x,y,moved}=gesture;
  gesture=null;
  if(e.type!=='pointerup'||!singlePointer)return;
  const dx=e.clientX-x,dy=e.clientY-y;
  if(Math.abs(dy)>=42&&Math.abs(dy)>Math.abs(dx)*1.25)spin(key,Math.sign(dy));
  else if(!moved&&Math.hypot(dx,dy)<=12)openPicker(key);
}
document.addEventListener('pointerup',release);document.addEventListener('pointercancel',release);
window.addEventListener('blur',()=>{contacts.clear();gesture=null;});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.closest('dialog'))return;
if(b.closest('#result')){if(b.dataset.action==='copy')copyPrompt();if(b.dataset.action==='read')readPrompt();return;}
if(b.closest('#words')){if(picking&&b.dataset.word)choose(picking,b.dataset.word);return;}
if(e.detail!==0)return;
if(b.dataset.slot)openPicker(b.dataset.slot);else run(b.dataset.action);});

async function copyPrompt(){
  const text=sentence();
  if(!text)return;
  try{
    await navigator.clipboard.writeText(text);
    toast('프롬프트를 복사했습니다.');
  }catch{
    const dialog=$('#manual-copy');
    const field=$('#copy-text');
    field.value=text;
    if(!dialog.open)dialog.showModal();
    field.focus();
    field.select();
  }
}

let activeSpeech=null;
function stopSpeech(){
  if(!activeSpeech)return;
  clearTimeout(activeSpeech.startTimer);
  activeSpeech=null;
  window.speechSynthesis.cancel();
}

function readPrompt(){
  const text=sentence();
  if(!text)return;
  if(!sound){toast('소리를 켠 뒤 눌러 주세요.');return;}
  const synth=window.speechSynthesis;
  if(!synth||!window.SpeechSynthesisUtterance){
    toast('이 브라우저에서는 문장 읽기를 지원하지 않습니다.');
    return;
  }
  stopSpeech();
  const utterance=new window.SpeechSynthesisUtterance(text);
  utterance.lang='ko-KR';
  utterance.rate=.85;
  const voices=synth.getVoices();
  const voice=voices.find(item=>item.lang.toLowerCase()==='ko-kr')??voices.find(item=>/^ko(?:-|$)/i.test(item.lang));
  if(voice)utterance.voice=voice;
  const state={utterance,startTimer:null};
  activeSpeech=state;
  const finish=(failed=false)=>{
    if(activeSpeech!==state)return;
    clearTimeout(state.startTimer);
    activeSpeech=null;
    if(failed)toast('문장을 읽을 수 없습니다. 기기의 음량과 한국어 음성 설정을 확인해 주세요.');
  };
  utterance.onstart=()=>clearTimeout(state.startTimer);
  utterance.onend=()=>finish();
  utterance.onerror=()=>finish(true);
  state.startTimer=setTimeout(()=>{
    finish(true);
    synth.cancel();
  },5000);
  try{synth.speak(utterance);}catch{finish(true);}
}

function run(action){if(action==='reset'){cancelSpins();selected={who:null,how:null};picking=null;gesture=null;stopSpeech();render();persist();beep();}if(action==='close'){picking=null;render();}if(action==='sound'){sound=!sound;if(!sound)stopSpeech();persist();render();beep();}}

const teacherButton=$('#teacher-trigger');
const teacherDialog=$('#teacher');
const holdDuration=3000;
teacherButton.style.setProperty('--hold-duration',holdDuration+'ms');
let teacherHold=null;
let settingsToastTimer;

function cancelTeacherHold(){
  if(!teacherHold)return;
  clearTimeout(teacherHold.timer);
  teacherHold=null;
  teacherButton.classList.remove('holding');
}

function startTeacherHold(pointerId){
  if(teacherHold||teacherDialog.open||$('#manual-copy').open)return;
  const timer=setTimeout(()=>{
    cancelTeacherHold();
    for(const key of ['who','how'])$('#edit-'+key).value=lists[key].join('\n');
    $('#settings-error').textContent='';
    teacherDialog.showModal();
  },holdDuration);
  teacherHold={pointerId,timer};
  teacherButton.classList.add('holding');
}

teacherButton.addEventListener('pointerdown',event=>{
  if(!event.isPrimary||event.button!==0)return;
  startTeacherHold(event.pointerId);
  teacherButton.setPointerCapture(event.pointerId);
});

document.addEventListener('pointermove',event=>{
  if(teacherHold?.pointerId!==event.pointerId)return;
  const {left,right,top,bottom}=teacherButton.getBoundingClientRect();
  if(event.clientX<left||event.clientX>right||event.clientY<top||event.clientY>bottom)cancelTeacherHold();
});

function endTeacherPointer(event){
  if(teacherHold?.pointerId===event.pointerId)cancelTeacherHold();
}
for(const type of ['pointerup','pointercancel'])document.addEventListener(type,endTeacherPointer);
teacherButton.addEventListener('lostpointercapture',endTeacherPointer);
teacherButton.addEventListener('keydown',event=>{
  if(event.key==='Escape')cancelTeacherHold();
  if(event.code!=='Space')return;
  event.preventDefault();
  if(!event.repeat)startTeacherHold(null);
});
teacherButton.addEventListener('keyup',event=>{
  if(event.code==='Space'&&teacherHold?.pointerId===null)cancelTeacherHold();
});
teacherButton.addEventListener('blur',cancelTeacherHold);
window.addEventListener('blur',cancelTeacherHold);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelTeacherHold();});

function clearSettingsToast(){
  clearTimeout(settingsToastTimer);
  $('#settings-toast').textContent='';
}
teacherDialog.addEventListener('close',clearSettingsToast);

$('#save').addEventListener('click',()=>{
  clearSettingsToast();
  const error=$('#settings-error');
  error.textContent='';
  const nextLists={};
  const nextSelection={...selected};
  for(const key of ['who','how']){
    const words=[...new Set($('#edit-'+key).value.split('\n').map(word=>word.trim()).filter(Boolean))];
    if(!words.length||words.length>30||words.some(word=>word.length>40)){
      error.textContent='목록별로 1~30개, 단어당 40자 이내로 입력해 주세요.';
      return;
    }
    nextLists[key]=words;
    if(!words.includes(nextSelection[key]))nextSelection[key]=null;
  }
  if(!persist(nextLists,nextSelection)){
    error.textContent='현재 브라우저에서는 저장할 수 없습니다.';
    return;
  }
  cancelSpins();
  lists=nextLists;
  selected=nextSelection;
  picking=null;
  render();
  $('#settings-toast').textContent='저장 완료';
  settingsToastTimer=setTimeout(clearSettingsToast,3000);
});
document.addEventListener('contextmenu',e=>{if(!e.target.closest('input,textarea'))e.preventDefault();});
document.addEventListener('dragstart',e=>e.preventDefault());
document.addEventListener('gesturestart',e=>{if(!e.target.closest('dialog'))e.preventDefault();},{passive:false});
render();


