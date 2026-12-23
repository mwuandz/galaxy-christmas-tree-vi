import neon from '../config/neon.js';
import { BlessingFinale } from './BlessingFinale.js';
import { THEMES } from '../config/themes.js';
import { Controls, waitForLetter } from './Controls.js';
import { TreeShareDialog } from './TreeShareDialog.js';
import { normalizeImageFile } from '../storage/PhotoStore.js';

export function flatCard(canvas,sound,shared){
  const $=id=>document.getElementById(id);
  document.body.classList.remove('intro-pending');
  document.body.classList.add('flat');
  const letter={card:$('neon-card'),letter:$('neon-letter'),blessing:shared?.blessing||Controls.prototype._loadBlessing()};
  const title=$('greeting');
  title.textContent=shared?.greeting||localStorage.getItem('galaxy_tree_greeting')||neon.title;
  const finale = new BlessingFinale($('blessing-finale'), () => THEMES.auroraIce,
    (type, detail) => sound.playFireworkEvent(type, detail));
  let generation = 0;
  function cancelShow() {
    generation++;
    finale.cancel();
  }
  async function render() {
    cancelShow();
    const run = generation;
    Controls.prototype.renderLetter.call(letter);
    if (await waitForLetter(letter.card) && run === generation) {
      finale.play(letter.blessing, () => {});
    }
  }
  render();
  const photos=shared?.photos.map(p=>p.url)||[];
  const row=document.createElement('div');
  row.className='flat-buttons';
  const button=(label,action)=>{
    const b=document.createElement('button');b.textContent=label;b.onclick=action;row.append(b);return b;
  };
  document.body.append(row);
  const album=document.createElement('dialog');
  album.className='flat-album';
  document.body.append(album);
  const openAlbum=()=>{
    album.replaceChildren();
    for(const src of photos){
      const img=new Image();img.src=src;album.append(img);
    }
    const b=document.createElement('button');b.textContent='Đóng';b.onclick=()=>album.close();album.append(b);
    if(!album.open)album.showModal();
  };
  if(!shared){
    title.contentEditable='true';
    title.onblur=()=>{title.textContent=title.innerText.trim().slice(0,60)||neon.title;localStorage.setItem('galaxy_tree_greeting',title.textContent)};
    const to=$('input-blessing-to'),body=$('input-blessing-body'),sender=$('input-blessing-sender'),fire=$('input-blessing-firework'),modal=$('blessing-modal');
    function fill(v){to.value=v.to;body.value=v.lines.join('\n');sender.value=v.sender||'';fire.value=v.fireworkText||''}
    letter.letter.onclick=()=>{cancelShow();fill(letter.blessing);modal.classList.remove('hidden')};
    $('btn-blessing-reset').onclick=()=>fill(neon);
    $('btn-blessing-close').onclick=$('btn-blessing-cancel').onclick=()=>modal.classList.add('hidden');
    $('btn-blessing-save').onclick=()=>{
      letter.blessing={to:to.value,lines:body.value.split('\n').filter(Boolean).slice(0,12),sender:sender.value,fireworkText:fire.value};
      localStorage.setItem('galaxy_tree_blessing',JSON.stringify(letter.blessing));render();modal.classList.add('hidden');
    };
    const picker=document.createElement('input');picker.type='file';picker.multiple=true;picker.accept='image/*';
    const upload=button('Chọn ảnh',()=>picker.click());
    picker.onchange=async()=>{
      upload.disabled=true;
      const fresh=[];
      for(const f of [...picker.files].slice(0,25)){
        try{fresh.push((await normalizeImageFile(f)).dataUrl)}catch{}
      }
      if(fresh.length){photos.splice(0,photos.length,...fresh);upload.textContent='Đổi ảnh ('+photos.length+')';openAlbum()}
      else upload.textContent='Thử ảnh khác';
      upload.disabled=false;
    };
    const share=new TreeShareDialog(()=>({greeting:title.textContent,blessing:letter.blessing,themeId:'auroraIce',photos}));
    button('Chia sẻ',()=>share.selectPhotos());
    button('Liên kết',()=>{share.open('Quản lý liên kết');share.manage()});
  }else{
    if(photos.length)button('Xem ảnh',openAlbum);

  }
  const music=$('btn-sound');
  music.onclick=()=>sound.toggle();
  sound.setOnChange(()=>{
    music.classList.toggle('active',sound.isPlaying);
    music.classList.toggle('pending',sound.isPendingUnlock);
    music.setAttribute('aria-pressed',String(sound.isPlaying));
    music.title=sound.isPlaying?'Tắt nhạc':'Bật nhạc';
    music.setAttribute('aria-label',music.title);
  });
  sound.markSceneReady();
  const palette = {
    pinkGold:['#ff9fc4','#ffdfa2','#ffbacc','#dd759a','#fff5de'],
    classicEmerald:['#3dbb84','#b6edd4','#51cb92','#197351','#fbe7ae'],
    violetNebula:['#9983ff','#e7dbff','#ed83e3','#8c6ae0','#ffc6e5'],
  }[shared?.themeId] || ['#81cfff','#e7f6ff','#aa97ed','#609bd8','#fbe7ae'];
  const c=canvas.getContext('2d'),rand=Math.random;
  const stars=Array.from({length:460},()=>[rand(),rand(),rand()**4*2+.35]);
  const dots=Array.from({length:5200},(_,i)=>{
    const y=Math.sqrt(rand()),a=rand()*Math.PI*2;
    return [y,a,(.19+rand()*.2)*y,rand()*1.5+.5,palette[i%5]];
  });
  let last=-100;
  function draw(time){
    requestAnimationFrame(draw);if(time-last<50)return;last=time;
    const w=innerWidth,h=innerHeight,d=Math.min(devicePixelRatio,2);
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}
    c.setTransform(d,0,0,d,0,0);
    const narrow=w<=h,x=w*(narrow?.5:.265),top=h*(narrow?.085:.14),size=Math.min(h*(narrow?.43:.72),w*(narrow?.94:.58));
    const g=c.createRadialGradient(x,top+size*.6,0,x,top+size*.6,size*.9);
    g.addColorStop(0,'#142e5c');g.addColorStop(1,'#030510');c.fillStyle=g;c.fillRect(0,0,w,h);
    c.fillStyle='#d4edff';
    for(const [a,b,s] of stars){c.globalAlpha=.45+.4*Math.sin(a*60+time*.001);c.fillRect(a*w,(b*h+time*.003*s)%h,s,s)}
    c.translate(x,top);c.scale(size/500,size/500);
    for(const [y,a,r,s,color] of dots){
      const t=a+time*.00024;c.globalAlpha=.53+.45*Math.sin(t);c.fillStyle=color;c.fillRect(Math.cos(t)*r*500,y*500+Math.sin(t)*r*80,s,s)
    }
    c.globalAlpha=1;c.shadowColor='#66caff';c.shadowBlur=12;
    for(let i=0;i<680;i++){
      const y=i/680,t=y*36+time*.00045;
      if(Math.sin(t)<-.15)continue;
      c.fillStyle=i%5?palette[1]:palette[4];c.beginPath();c.arc(Math.cos(t)*y*202,y*493+Math.sin(t)*y*36,1.5+i%3*.55,0,7);c.fill();
    }
    c.shadowBlur=24;c.fillStyle='#fff1b6';c.font='52px serif';c.textAlign='center';c.fillText('★',0,12);c.shadowBlur=0;
  }
  draw(0);
}
