/* Local previews. Only the explicitly selected original passes to the same-origin editor. */
(() => {
  const el=id=>document.getElementById(id);
  const event=(name,detail={})=>{if(window.gtag)window.gtag('event',name,detail)};
  function openOriginal(file,source,status){
    if(!file)return;
    const qa=window['ga-disable-G-HE8J29XL52']?'&sw_qa=1':'';
    const target=window.open('/?from='+source+qa+'#try','_blank');
    if(!target){status.textContent='Allow a new tab or open the editor and select this file again.';return}
    const stop=()=>window.removeEventListener('message',onReady);
    function onReady(e){
      if(e.origin!==location.origin||e.source!==target||e.data!=='sw-checker-ready')return;
      target.postMessage(file,location.origin);
      stop();clearTimeout(timer);
      status.textContent='Your original is open in the editor.';
    }
    const timer=setTimeout(()=>{stop();status.textContent='Choose your original in the editor if the image did not open.'},30000);
    window.addEventListener('message',onReady);
  }
  document.addEventListener('click',e=>{
    const a=e.target.closest('a');
    if(!a)return;
    if(a.hasAttribute('data-sample')||a.download?.startsWith('superwhite-')&&a.download.endsWith('.png'))event('hdr_sample_download');
    if(a.origin!==location.origin||a.dataset.trafficCta||a.hasAttribute('download'))return;
    if(a.pathname==='/'&&a.search.includes('from='))event('guide_cta_click',{placement:a.hash==='#demo'?'sample':'editor'});
  });
  const start=el('swFileStart');
  if(start){
    const info=el('swImageInfo'),pick=el('swFile'),open=el('swOpen');
    let original=null,seq=0;
    el('swChoose').onclick=()=>pick.click();
    pick.onchange=async()=>{
      const f=pick.files[0];pick.value='';if(!f)return;
      const n=++seq;open.hidden=true;original=null;
      let url;
      try{
        if(!/^image\/(jpeg|png|webp)$/.test(f.type))throw Error();
        const img=new Image();
        url=URL.createObjectURL(f);img.src=url;await img.decode();
        if(seq!==n)return;
        const w=img.naturalWidth,h=img.naturalHeight,edge=Math.max(w,h);
        let note=edge<=400?'Simple keeps your full size for €3.':edge<=1400?'Creator keeps your full size for €5. Simple makes a smaller copy.':'Choose an export up to 400 or 1,400 px, or up to 3,840 px with 4K (€9/month).';
        if(start.dataset.source==='logo-guide'&&f.type!=='image/jpeg'){
          const c=document.createElement('canvas');c.width=c.height=64;
          const b=c.getContext('2d');b.drawImage(img,0,0,64,64);
          if(b.getImageData(0,0,64,64).data.some((x,i)=>i%4===3&&x<255))note+=' Transparent areas will turn white. Add a dark background first if your lettering is white.';
        }
        original=f;info.textContent=w+' × '+h+' px. '+note;
        open.hidden=false;event('guide_image_selected',{surface:start.dataset.source});
      }catch{if(n===seq)info.textContent='Choose a readable JPEG, PNG or WebP.'}
      finally{if(url)URL.revokeObjectURL(url)}
    };
    open.onclick=()=>openOriginal(original,start.dataset.source,info);
  }
  if(el('read-test')){
    const guide={
      brighter:['This window shows highlights above page white. Compare a logo next. Even if the two brightest squares look alike, lower levels may still show a difference.','/?from=display-test#demo','Try the HDR logo demo'],
      flat:['Move this window fully onto the HDR screen, check the display’s HDR setting and reload. If the squares still match, compare the two JPEG samples in another viewer.','/hdr-jpeg#file-comparison','Download the two test JPEGs'],
      dim:['The browser may be mapping HDR into a smaller range. Try the test in another browser. For an effect that remains visible on a standard screen, use a soft halo.','/blog/make-image-glow-online#glow-editor','Try a soft glow']
    };
    const choices=el('read-test').querySelectorAll('[data-result]');
    choices.forEach(button=>button.onclick=()=>{
      const key=button.dataset.result, [text,url,label]=guide[key];
      choices.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
      el('swReading').textContent=text;el('swNext').href=url;el('swNext').textContent=label;
      event('hdr_test_answer',{answer:key});
    });
  }
  if(el('swWhitePanel')){
    const panel=el('swWhitePanel'),patch=panel.querySelector('img');
    let previous,hadFull=false;
    const close=()=>{
      if(panel.hidden)return;
      panel.hidden=true;
      if(document.fullscreenElement===panel)document.exitFullscreen().catch(()=>{});
      previous?.focus();
    };
    function show(hdr){
      previous=document.activeElement;hadFull=false;
      patch.hidden=!hdr;panel.hidden=false;
      panel.querySelector('button').focus();
      if(panel.requestFullscreen)panel.requestFullscreen().catch(()=>{});
      event('white_screen_open',{mode:hdr?'hdr':'sdr'});
    }
    el('whiteHDR').onclick=()=>show(true);
    el('whiteSDR').onclick=()=>show(false);
    panel.onclick=close;
    panel.onkeydown=e=>{
      if(e.key==='Escape')close();
      if(e.key==='Tab')e.preventDefault();
    };
    document.addEventListener('fullscreenchange',()=>{
      if(document.fullscreenElement===panel)hadFull=true;
      else if(hadFull)close();
    });
  }
  if(el('haloPreview')){
    const preview=el('haloPreview'),r=el('haloRadius'),color=el('haloHue'),status=el('haloStatus'),save=el('haloSave');
    const original=document.createElement('canvas'),mask=document.createElement('canvas');
    const ctx=preview.getContext('2d'),src=original.getContext('2d'),m=mask.getContext('2d');
    let seq=0,frame=0,lastUrl=null,revision=0,file=null,light=null;
    function prepare(img){
      const k=img?Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight)):1;
      const w=img?Math.max(1,Math.round(img.naturalWidth*k)):900,h=img?Math.max(1,Math.round(img.naturalHeight*k)):360;
      for(const canvas of [preview,original,mask]){canvas.width=w;canvas.height=h}
      src.fillStyle='#171229';src.fillRect(0,0,w,h);
      if(img)src.drawImage(img,0,0,w,h);
      else{
        src.fillStyle='white';src.font='bold 114px sans-serif';src.textAlign='center';src.textBaseline='middle';
        src.fillText('Superwhite',w/2,h/2,w*.78);
      }
      light=src.getImageData(0,0,w,h);
      for(let j=0;j<light.data.length;j+=4){
        const y=.2126*light.data[j]+.7152*light.data[j+1]+.0722*light.data[j+2];
        light.data[j+3]=Math.max(0,(y-148)*255/107);
      }
      m.putImageData(light,0,0);
      el('haloHDR').hidden=!file;draw();
    }
    function draw(){
      const n=++revision;
      save.hidden=true;
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(()=>{
        const w=preview.width,h=preview.height,size=Number(r.value);
        el('haloValue').textContent=size+' px';
        m.save();m.globalCompositeOperation='source-in';m.fillStyle=color.value;m.fillRect(0,0,w,h);m.restore();
        ctx.drawImage(original,0,0);
        if(size){
          ctx.save();ctx.globalCompositeOperation='screen';
          // Draw the shadow only, leaving the original letter edges intact.
          ctx.shadowColor=color.value;ctx.shadowOffsetX=w*2;
          for(const blur of [size*.5,size,size*2]){ctx.shadowBlur=blur;ctx.drawImage(mask,-2*w,0)}
          ctx.restore();
        }
        status.textContent=w+' × '+h+' px · '+(file?'Your image':'Sample');
        preview.toBlob(b=>{
          if(n!==revision||!file)return;
          if(!b){status.textContent='Could not prepare this PNG. Try a smaller image.';return}
          if(lastUrl)URL.revokeObjectURL(lastUrl);
          lastUrl=URL.createObjectURL(b);save.href=lastUrl;save.hidden=false;
        },'image/png');
      });
    }
    el('haloChoose').onclick=()=>el('haloFile').click();
    el('haloFile').onchange=async e=>{
      const f=e.target.files[0];e.target.value='';if(!f)return;
      const n=++seq;
      const url=URL.createObjectURL(f);
      try{
        const img=new Image();img.src=url;await img.decode();
        if(n===seq){file=f;prepare(img);event('halo_preview_ready')}
      }catch{if(n===seq)status.textContent='Could not read this image. Choose a PNG, JPEG or WebP.'}
      finally{URL.revokeObjectURL(url)}
    };
    el('haloReset').onclick=()=>{seq++;file=null;r.value=24;color.value='#9471ff';prepare()};
    r.oninput=color.oninput=draw;
    save.onclick=()=>{if(file)event('halo_download')};
    el('haloHDR').onclick=()=>openOriginal(file,'glow-guide',status);
    prepare();
  }
})();
