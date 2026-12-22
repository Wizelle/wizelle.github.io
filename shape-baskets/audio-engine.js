'use strict';
class FeedbackAudio {
  constructor({onComplete,onFailure,completeOffset}) {
    this.onComplete=onComplete;this.onFailure=onFailure;this.completeOffset=completeOffset;
    this.run=0;this.context=null;this.resumePromise=null;this.sources=new Set();this.media={};this.loads={};this.buffers={};this.decodes={};this.frame=null;
    this.files={correct:'correct.wav',incorrect:'incorrect.wav',complete:'success-complete.wav'};
    for(const name of Object.keys(this.files)) {this.createMedia(name);this.loadBytes(name).catch(()=>{});}
  }
  createMedia(name) {
    const previous=this.media[name];if(previous){previous.onplaying=null;previous.onended=null;previous.onerror=null;previous.pause();}
    const media=new Audio('audio/'+this.files[name]);media.preload='auto';media.volume=.65;media.setAttribute('playsinline','');media.load();this.media[name]=media;return media;
  }
  loadBytes(name) {
    if(this.loads[name])return this.loads[name];
    const load=async()=>{let error;for(let attempt=0;attempt<2;attempt++){try{const response=await fetch('audio/'+this.files[name]);if(!response.ok)throw Error('Audio HTTP '+response.status);return await response.arrayBuffer();}catch(e){error=e}}throw error};
    const task=load();this.loads[name]=task;task.catch(()=>{if(this.loads[name]===task)delete this.loads[name]});return task;
  }
  unlock() {
    try{
      if(!this.context||this.context.state==='closed'){
        const Constructor=window.AudioContext||window.webkitAudioContext;if(!Constructor)return;
        this.context=new Constructor();
      }
      const context=this.context;
      if(context.state!=='running')this.resumePromise=Promise.resolve(context.resume()).catch(()=>{});
      // Start a silent sample within the user gesture, including after iOS interruptions.
      const source=context.createBufferSource();source.buffer=context.createBuffer(1,1,context.sampleRate);source.connect(context.destination);source.start();source.onended=()=>source.disconnect();
      for(const name of Object.keys(this.files))this.loadBuffer(name,context).catch(()=>{});
    }catch{}
  }
  loadBuffer(name,context) {
    if(this.buffers[name])return Promise.resolve(this.buffers[name]);
    if(this.decodes[name])return this.decodes[name];
    const task=this.loadBytes(name).then(bytes=>context.decodeAudioData(bytes.slice(0))).then(buffer=>{this.buffers[name]=buffer;return buffer});this.decodes[name]=task;
    task.catch(()=>{if(this.decodes[name]===task)delete this.decodes[name]});return task;
  }
  stop() {
    this.run++;if(this.frame!==null)cancelAnimationFrame(this.frame);this.frame=null;
    for(const media of Object.values(this.media)){media.onplaying=null;media.onended=null;media.onerror=null;media.pause();try{media.currentTime=0}catch{}}
    for(const source of this.sources){try{source.stop()}catch{}}this.sources.clear();
  }
  play(name) {
    this.stop();const run=this.run;this.unlock();let media=this.media[name];
    if(!media||media.error||media.networkState===3)media=this.createMedia(name);
    let recovered=false,completed=false;
    const finish=()=>{if(run!==this.run||completed||name!=='complete')return;completed=true;this.onComplete()};
    const watch=()=>{if(name!=='complete'||run!==this.run||completed)return;if(media.currentTime>=this.completeOffset){finish();return}this.frame=requestAnimationFrame(watch)};
    const recover=()=>{if(run!==this.run||recovered)return;recovered=true;media.onplaying=null;media.onended=null;media.onerror=null;media.pause();if(this.frame!==null)cancelAnimationFrame(this.frame);this.frame=null;this.fallback(name,run,finish).catch(error=>{if(run!==this.run)return;finish();this.onFailure?.(error)})};
    media.onplaying=()=>{if(run===this.run&&name==='complete'&&this.frame===null)this.frame=requestAnimationFrame(watch)};
    media.onended=finish;media.onerror=recover;
    try{media.currentTime=0;const playback=media.play();if(playback&&playback.catch)playback.catch(recover)}catch{recover()}
  }
  async fallback(name,run,finish) {
    const context=this.context;if(!context)throw Error('Audio unavailable');
    const buffer=await this.loadBuffer(name,context);if(run!==this.run)return;
    if(context.state!=='running'){
      let timer;try{await Promise.race([this.resumePromise||Promise.resolve(),new Promise(resolve=>{timer=setTimeout(resolve,800)})])}finally{clearTimeout(timer)}
      if(run!==this.run)return;if(context.state!=='running')throw Error('Audio interrupted');
    }
    const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer;gain.gain.value=.65;source.connect(gain);gain.connect(context.destination);this.sources.add(source);source.onended=()=>{this.sources.delete(source);source.disconnect();gain.disconnect();if(run===this.run)finish()};const start=context.currentTime+.005;source.start(start);
    if(name==='complete'){const watch=()=>{if(run!==this.run)return;if(context.currentTime>=start+this.completeOffset){finish();return}this.frame=requestAnimationFrame(watch)};this.frame=requestAnimationFrame(watch)}
  }
}
