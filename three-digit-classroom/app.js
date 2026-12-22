'use strict';
const names = ['백의 자리', '십의 자리', '일의 자리'];
const colors = ['hundreds', 'tens', 'ones'];
const sounds = ['영', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
const values = [null, null, null];
let active = null;
let speechEnabled = true;
const places = [...document.querySelectorAll('.place')];
const cards = document.querySelector('#cards');
const hint = document.querySelector('#hint');
const reading = document.querySelector('#reading');
const replay = document.querySelector('#replay');
const toggle = document.querySelector('#speech');
function koreanNumber(digits) {
  const [h, t, o] = digits;
  return (h ? (h === 1 ? '' : sounds[h]) + '백' : '') +
    (t ? (t === 1 ? '' : sounds[t]) + '십' : '') +
    (o ? sounds[o] : '') || '영';
}
function playSpeech(...texts) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const voice = window.speechSynthesis.getVoices().find(v => v.lang.toLowerCase().startsWith('ko'));
  for (const text of texts) {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ko-KR';
    utterance.rate = .8;
    if (voice) utterance.voice = voice;
    window.speechSynthesis.speak(utterance);
  }
}
function speak(...texts) {
  if (!speechEnabled) return;
  playSpeech(...texts);
}
function render() {
  const complete = values.every(v => v !== null);
  places.forEach((place, i) => {
    place.querySelector('.value').textContent = values[i] ?? '';
    place.classList.toggle('filled', values[i] !== null);
    place.setAttribute('aria-pressed', String(active === i));
    place.setAttribute('aria-label', `${names[i]}, ${values[i] ?? '비어 있음'}, 눌러서 ${values[i] === null ? '선택' : '수정'}`);
  });
  reading.hidden = !complete || active !== null;
  replay.hidden = !complete || active !== null;
  replay.disabled = !speechEnabled;
  reading.replaceChildren();
  if (complete && active === null) {
    reading.setAttribute('aria-label', koreanNumber(values));
    const parts = values.map((digit, i) => digit === 0 ? '' :
      (i < 2 && digit === 1 ? '' : sounds[digit]) + ['백', '십', ''][i]);
    if (values.every(digit => digit === 0)) parts[2] = '영';
    parts.forEach((part, i) => {
      const cell = document.createElement('span');
      cell.className = `reading-cell ${colors[i]}`;
      cell.setAttribute('aria-hidden', 'true');
      if (part) {
        const badge = document.createElement('span');
        badge.className = 'reading-badge';
        badge.textContent = part;
        cell.append(badge);
      }
      reading.append(cell);
    });
  }
  hint.hidden = complete;
  hint.textContent = active === null ? '숫자를 넣을 자리를 눌러 보세요' : `${names[active]}에 넣을 숫자를 골라 보세요`;
  cards.replaceChildren();
  cards.className = 'cards' + (active === null ? '' : ` ${colors[active]}`);
  if (active !== null) {
    cards.setAttribute('aria-label', `${names[active]} 숫자 카드`);
    for (let digit = 0; digit <= 9; digit++) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'digit';
      button.textContent = digit;
      button.setAttribute('aria-label', `${names[active]} ${digit}`);
      button.addEventListener('click', () => choose(digit));
      cards.append(button);
    }
  }
}
function choose(digit) {
  if (active === null) return;
  const selected = active;
  values[selected] = digit;
  const complete = values.every(v => v !== null);
  active = null;
  render();
  places[selected].focus({preventScroll:true});
  speak(sounds[digit], ...(complete ? [koreanNumber(values)] : []));
}
places.forEach((place, index) => place.addEventListener('click', () => { active = index; render(); }));
toggle.addEventListener('click', () => {
  speechEnabled = !speechEnabled;
  toggle.setAttribute('aria-checked', String(speechEnabled));
  toggle.querySelector('.switch-state').textContent = speechEnabled ? 'ON' : 'OFF';
  replay.disabled = !speechEnabled;
  if (!speechEnabled && 'speechSynthesis' in window) window.speechSynthesis.cancel();
});
replay.addEventListener('click', () => speak(koreanNumber(values)));
document.querySelector('#reset').addEventListener('click', () => {
  values.fill(null);
  active = null;
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  render();
});
render();
