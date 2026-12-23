import './creator.css';
import {THEMES, THEME_ORDER} from '../config/themes.js';
import neon from '../config/neon.js';
import {createTreeShare,MAX_SHARE_PHOTOS} from '../storage/TreeShare.js';
import {normalizeImageFile} from '../storage/PhotoStore.js';
import {TreeShareDialog} from './TreeShareDialog.js';

function paintTree(canvas, theme) {
  const c=canvas.getContext('2d');
  let seed=123;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const colors={classicEmerald:['#096450','#22b485','#ffd37a'],pinkGold:['#ad486b','#fa96b0','#ffe2ab'],auroraIce:['#237abb','#72dfff','#efffff'],violetNebula:['#6638af','#c692fb','#ffb5e3']}[theme];
  c.clearRect(0,0,960,960);
  c.save();c.translate(480,250);
  const glow=(x,y,r,col)=>{
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  };
  glow(0,380,477,colors[0]+'47');
  for(let i=0;i<500;i++){
    c.fillStyle='#e3edff88';const size=rand()**4*4+1;
    c.fillRect(rand()*960-480,rand()*960-250,size,size);
  }
  for(let i=0;i<12800;i++){
    const t=Math.sqrt(rand()),a=rand()*Math.PI*2,r=t*310*(.47+.53*rand()),x=r*Math.cos(a),y=t*610+Math.sin(a)*r*.18,s=rand()**2*3.6+1;
    c.fillStyle=colors[i%16===0?2:i%2];c.fillRect(x,y,s,s);
    if(i%92===0)glow(x,y,19,colors[2]+'cc');
  }
  for(let i=0;i<1480;i++){
    const t=i/1480,a=t*34+.45,x=Math.cos(a)*t*320,y=t*610+Math.sin(a)*t*61;
    if(Math.sin(a)<-.1)continue;
    glow(x,y,14,colors[2]+'44');c.fillStyle='#fff4d7';
    c.beginPath();c.arc(x,y,i%5===0?4:1.7,0,7);c.fill();
  }
  glow(0,0,105,'#ffdc86bb');c.fillStyle='#ffecac';c.shadowColor='#ffce65';c.shadowBlur=19;
  c.beginPath();
  for(let i=0;i<10;i++){const r=i%2?19:46;c.lineTo(Math.sin(i*Math.PI/5)*r,-Math.cos(i*Math.PI/5)*r)}
  c.closePath();c.fill();c.restore();
}

export function mountCreator(){
  const $=id=>document.getElementById(id);
  document.title='Tạo cây thông của bạn • Ngân Hà';
  document.body.className='creator';
  const app=document.createElement('main');
  app.id='maker';
  app.innerHTML=`
    <header><a href="/" id="back">← Cây thông Ngân Hà</a><button id="myLinks">Liên kết đã tạo</button></header>
    <div class="maker-grid">
      <section class="art"><canvas width="960" height="960" id="artTree"></canvas>
        <div class="art-name"><strong id="artTitle"></strong><span id="artTo"></span></div>
        <button type="button" id="watch">▷　Xem trước thiệp</button>
      </section>
      <form id="compose">
        <h1>Tạo cây thông <em>của bạn</em></h1>
        <fieldset id="fields">
          <div class="pair"><label>Người nhận<input id="who" maxlength="35" placeholder="Tên người nhận"></label><label>Người gửi<input id="from" maxlength="16" placeholder="Tên của bạn"></label></div>
          <label>Tiêu đề<input id="titleText" maxlength="60"></label>
          <label>Lời chúc<textarea id="words" rows="5" maxlength="960" required></textarea></label>
          <label>Chữ pháo hoa<input id="burstText" placeholder="Giáng sinh an lành" maxlength="24"></label>
          <div class="maker-row"><b>Màu cây</b><span id="themeName"></span></div>
          <div id="choices" role="group" aria-label="Màu cây"></div>
          <div class="maker-row"><b>Ảnh kỷ niệm</b><span id="total">0 / 25</span></div>
          <div id="pictures"></div>
          <input id="choose" type="file" accept="image/*" hidden multiple>
          <button id="add" type="button">＋ Thêm ảnh từ thiết bị</button>
        </fieldset>
        <p role="status" id="progress"></p>
        <button type="button" id="mobileWatch">▷　Xem trước thiệp</button><button class="primary" id="publish">Tạo link &amp; mã QR　→</button>
        <p class="privacy">Ai có link hoặc mã QR đều xem được ảnh và lời chúc.</p>
      </form>
    </div>
    <dialog id="showroom"><button id="edit" type="button">← Sửa thiệp</button></dialog>`;
  document.body.append(app);
  $('titleText').value=neon.title;
  $('words').value=neon.lines.join('\n');
  let themeId=THEME_ORDER[0], photos=[], replacement=-1;
  const text=id=>$(id).value.trim();
  function tree(){
    return {greeting:text('titleText')||neon.title,themeId,photos:[...photos],blessing:{
      to:text('who')?'GỬI: '+text('who'):neon.to,
      lines:text('words').split(/\r?\n/).map(s=>s.trim()).filter(Boolean),
      sender:text('from'),fireworkText:text('burstText')
    },captureTree:()=>$('artTree')};
  }
  const share=new TreeShareDialog(tree);
  $('myLinks').onclick=()=>{share.open('Liên kết trên trình duyệt này');share.manage()};
  function refresh(){
    const data=tree();
    $('artTitle').textContent=data.greeting;
    $('artTo').textContent=data.blessing.to;
    $('words').setCustomValidity(!data.blessing.lines.length?'Hãy viết lời chúc.':data.blessing.lines.length>12||data.blessing.lines.some(s=>s.length>80)?'Tối đa 12 dòng, mỗi dòng 80 ký tự.':'');
  }
  $('compose').oninput=refresh;
  refresh();
  for(const id of THEME_ORDER){
    const b=document.createElement('button');b.type='button';b.title=THEMES[id].name;
    b.setAttribute('aria-label',b.title);b.style.background=THEMES[id].swatch;
    b.onclick=()=>{
      themeId=id;
      for(const item of $('choices').children){item.setAttribute('aria-pressed',String(item===b));item.textContent=item===b?'✓':''}
      $('themeName').textContent=THEMES[id].name;
      paintTree($('artTree'),themeId);
    };
    $('choices').append(b);
  }
  $('choices').firstChild.click();
  function choose(i){replacement=i;$('choose').multiple=i<0;$('choose').click()}
  $('add').onclick=()=>choose(-1);
  function thumbnails(){
    $('total').textContent=photos.length+' / '+MAX_SHARE_PHOTOS;
    $('add').hidden=photos.length>=MAX_SHARE_PHOTOS;
    $('pictures').replaceChildren();
    photos.forEach((src,i)=>{
      const wrap=document.createElement('div'),swap=document.createElement('button'),remove=document.createElement('button'),img=new Image();
      swap.type=remove.type='button';img.src=src;img.alt='Thay ảnh '+(i+1);swap.append(img);
      remove.textContent='×';remove.setAttribute('aria-label','Xóa ảnh '+(i+1));
      swap.onclick=()=>choose(i);remove.onclick=()=>{photos.splice(i,1);thumbnails()};
      wrap.append(swap,remove);$('pictures').append(wrap);
    });
  }
  function lock(active){
    for(const id of ['publish','watch','fields','myLinks'])$(id).disabled=active;
  }
  $('choose').onchange=async e=>{
    const files=Array.from(e.target.files);
    e.target.value='';
    if(replacement<0 && files.length+photos.length>MAX_SHARE_PHOTOS){
      $('progress').textContent='Bạn có thể thêm tối đa '+(MAX_SHARE_PHOTOS-photos.length)+' ảnh nữa.';return;
    }
    lock(true);let skipped=0;
    try{
      for(const [i,file] of files.entries()){
        $('progress').textContent='Đang xử lý ảnh '+(i+1)+' / '+files.length;
        try{
          const {dataUrl}=await normalizeImageFile(file,{maxSide:900,quality:.76,maxBytes:300*1024});
          if(replacement<0)photos.push(dataUrl);else photos[replacement]=dataUrl;
        }catch{skipped++}
      }
      thumbnails();$('progress').textContent=skipped?'Không đọc được '+skipped+' ảnh. Hãy thử JPG hoặc PNG.':'';
    }finally{lock(false)}
  };
  const viewer=$('showroom');
  $('watch').onclick=()=>{
    if(!$('compose').reportValidity())return;
    const {photos,greeting,themeId,blessing}=tree();
    window.previewTree=()=>({greeting,themeId,blessing,photos:photos.map((url,i)=>({url,id:'photo-'+i}))});
    const frame=document.createElement('iframe');
    frame.title='Xem trước cây thông';frame.src='/?xemthu=1';frame.allow='autoplay';
    viewer.append(frame);viewer.showModal();
  };
  $('mobileWatch').onclick=()=>$('watch').click();
  $('edit').onclick=()=>viewer.close();
  viewer.onclose=()=>{viewer.querySelector('iframe')?.remove();delete window.previewTree};
  $('compose').onsubmit=async e=>{
    e.preventDefault();if($('publish').disabled)return;
    const data=tree();
    lock(true);
    try{
      const id=await createTreeShare(data,{compress:async url=>url,onProgress:s=>$('progress').textContent=s});
      $('progress').textContent='Đã tạo thiệp. Bạn có thể mở lại trong Liên kết đã tạo.';
      await share.showLink(id,{sharerName:data.blessing.sender,photoCount:photos.length});
    }catch(error){$('progress').textContent=error.message}
    finally{lock(false)}
  };
}
