// A dependency-free WebGL first scene. All geometry is original and made here.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const canvas = $('world'), gate = $('gate'), status = $('load-status');
  const embedded = new URLSearchParams(location.search).get('portal') === '1' && parent !== window;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let calm = reduced.matches, playing = false, paused = false, found = false, modal = null;
  const keys = new Set(), touchKeys = new Set();
  const notify = type => { if (embedded) parent.postMessage({type},location.origin); };
  const exit = () => { if (embedded) notify('nv-exit'); else location.href='index.html'; };
  $('exit').onclick = exit; $('pause-exit').onclick = exit;
  function fail(message) {
    playing=false; gate.hidden=false; status.textContent=message;
    $('begin').hidden=true; notify('nv-error');
  }
  const gl = canvas.getContext('webgl', {antialias:true,alpha:false,powerPreference:'low-power'});
  if (!gl) { fail('Your browser couldn’t start 3D graphics. Try a recent browser with graphics acceleration enabled, or return to the portfolio.'); return; }
  canvas.addEventListener('webglcontextlost', event => {event.preventDefault();fail('The graphics connection was interrupted. Reload this page to try again.');});
  const vertexSource = `attribute vec3 aPosition; attribute vec3 aNormal; attribute vec3 aColor; attribute float aGlow;
    uniform mat4 uViewProjection; uniform mat4 uModel; uniform vec3 uEye;
    varying vec3 vColor; varying float vFog;
    void main(){ vec4 world=uModel*vec4(aPosition,1.0); vec3 n=normalize(mat3(uModel)*aNormal);
      float light=.37+.63*max(dot(n,normalize(vec3(.35,.8,.45))),0.0);
      vColor=aColor*mix(light,1.25,aGlow); vFog=smoothstep(17.0,90.0,distance(world.xyz,uEye));
      gl_Position=uViewProjection*world; gl_PointSize=2.0; }`;
  const fragmentSource = `precision mediump float; varying vec3 vColor; varying float vFog;
    void main(){gl_FragColor=vec4(mix(vColor,vec3(.027,.043,.092),vFog*.85),1.0);}`;
  function shader(type,source) {
    const s=gl.createShader(type); gl.shaderSource(s,source); gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  let program;
  try {
    program=gl.createProgram(); gl.attachShader(program,shader(gl.VERTEX_SHADER,vertexSource));
    gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragmentSource)); gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error('Graphics setup failed');
    gl.useProgram(program);
  } catch(error) { console.error(error);fail('The 3D scene couldn’t start on this device. You can return to the portfolio.');return; }
  gl.enable(gl.DEPTH_TEST); gl.clearColor(.027,.043,.092,1);
  const U = Object.fromEntries(['ViewProjection','Model','Eye'].map(n=>[n,gl.getUniformLocation(program,'u'+n)]));
  const attributes=[['aPosition',3,0],['aNormal',3,12],['aColor',3,24],['aGlow',1,36]].map(([n,size,offset])=>({index:gl.getAttribLocation(program,n),size,offset}));
  const identity=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
  function multiply(a,b) {
    const out=new Float32Array(16);
    for(let c=0;c<4;c++) for(let r=0;r<4;r++) for(let k=0;k<4;k++) out[c*4+r]+=a[k*4+r]*b[c*4+k];
    return out;
  }
  const normalize=v=>{const n=Math.hypot(...v)||1;return v.map(x=>x/n);};
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
  function view(eye,target) {
    const z=normalize(eye.map((n,i)=>n-target[i])), x=normalize(cross([0,1,0],z)), y=cross(z,x);
    return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]);
  }
  function perspective(aspect) {
    const f=1/Math.tan(Math.PI/7), near=.1, far=200;
    return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0]);
  }
  function transform(x,y,z,angle=0) {
    const c=Math.cos(angle),s=Math.sin(angle);
    return new Float32Array([c,0,-s,0,0,1,0,0,s,0,c,0,x,y,z,1]);
  }
  // Each vertex stores position, normal, colour and whether it emits light.
  let vertices=[];
  function triangle(a,b,c,color,glow=0) {
    const n=normalize(cross(b.map((v,i)=>v-a[i]),c.map((v,i)=>v-a[i])));
    for(const p of [a,b,c]) vertices.push(...p,...n,...color,glow);
  }
  function quad(a,b,c,d,color,glow=0) {triangle(a,b,c,color,glow);triangle(a,c,d,color,glow);}
  function box(x,y,z,w,h,d,color,glow=0) {
    const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,n=z-d/2,f=z+d/2;
    quad([l,b,f],[r,b,f],[r,t,f],[l,t,f],color,glow);
    quad([r,b,n],[l,b,n],[l,t,n],[r,t,n],color,glow);
    quad([r,b,f],[r,b,n],[r,t,n],[r,t,f],color,glow);
    quad([l,b,n],[l,b,f],[l,t,f],[l,t,n],color,glow);
    quad([l,t,f],[r,t,f],[r,t,n],[l,t,n],color,glow);
    quad([l,b,n],[r,b,n],[r,b,f],[l,b,f],color,glow);
  }
  function sphere(x,y,z,r,color,glow=0) {
    const p=(a,b)=>[x+r*Math.sin(a)*Math.cos(b),y+r*Math.cos(a),z+r*Math.sin(a)*Math.sin(b)];
    for(let i=0;i<10;i++)for(let j=0;j<18;j++)quad(p(i*Math.PI/10,j*Math.PI/9),p(i*Math.PI/10,(j+1)*Math.PI/9),p((i+1)*Math.PI/10,(j+1)*Math.PI/9),p((i+1)*Math.PI/10,j*Math.PI/9),color,glow);
  }
  function ring(x,y,z,r,tube,color,glow=0,horizontal=false) {
    function p(a,b) {const u=(r+tube*Math.cos(b))*Math.cos(a),v=(r+tube*Math.cos(b))*Math.sin(a),w=tube*Math.sin(b);return horizontal?[x+u,y+w,z+v]:[x+u,y+v,z+w];}
    for(let i=0;i<40;i++)for(let j=0;j<6;j++)quad(p(i*Math.PI/20,j*Math.PI/3),p((i+1)*Math.PI/20,j*Math.PI/3),p((i+1)*Math.PI/20,(j+1)*Math.PI/3),p(i*Math.PI/20,(j+1)*Math.PI/3),color,glow);
  }
  function upload(data,mode=gl.TRIANGLES) {const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);return {buffer,count:data.length/10,mode};}
  const violet=[.55,.35,.85], cyan=[.25,.8,.86], gold=[.95,.57,.28];
  const walls=[];
  function building(x,z,w,d,h,color) {
    box(x,h/2,z,w,h,d,color);
    walls.push({x,z,w:w/2+.38,d:d/2+.38});
    box(x,h+.15,z,w+.35,.3,d+.35,[.17,.13,.26]);
    for(let floor=1;floor<h;floor+=1.4)for(let i=-w/2+.55;i<w/2;i+=1.15)
      box(x+i,floor,z+d/2+.025,.45,.65,.04,floor%2<1?gold:cyan,1);
    box(x-w/2+.1,h/2,z+d/2+.06,.08,h,.08,cyan,1);
  }
  // A floating arrival plaza, warm market façades and a distant skyline.
  box(0,-.6,-1,29,1,27,[.11,.14,.22]);
  box(0,-.04,-1,28,.12,26,[.19,.22,.3]);
  for(let x=-12;x<=12;x+=2)box(x,.025,-1,.025,.015,24,[.28,.3,.38]);
  for(let z=-12;z<=10;z+=2)box(0,.026,z,26,.015,.025,[.28,.3,.38]);
  for(const x of [-3.3,3.3])box(x,.05,-1,.06,.03,23,cyan,1);
  for(const x of [-13,13]) {box(x,.5,-1,.15,1,26,[.2,.25,.37]);box(x,1,-1,.12,.08,26,violet,1);}
  box(0,.5,-13.6,28,1,.15,[.2,.25,.37]);
  box(0,1,-13.6,28,.08,.12,violet,1);
  building(-9,-7,5.5,6,6,[.18,.24,.3]);
  building(9,-7,5.5,6,8,[.26,.18,.32]);
  building(-10,3,4,5,4,[.32,.24,.23]);
  building(10,3,4,5,5,[.15,.28,.3]);
  // Café awning and a softly glowing round sign.
  box(-8.7,3.1,-3.4,6,.25,2,[.64,.32,.26]);
  for(let i=0;i<6;i++)box(-11.2+i,3.24,-3.4,.45,.02,2,[.93,.62,.38]);
  sphere(-8.7,4.25,-3.8,.65,gold,1);
  ring(-8.7,4.25,-3.75,.82,.06,cyan,1);
  // Terminal: our opening detective clue.
  box(-5,.65,-5,.7,1.3,.7,[.16,.23,.33]);
  box(-5,1.45,-5,1.1,.65,.28,[.09,.16,.23]);
  box(-5,1.45,-4.84,.85,.43,.025,cyan,1);
  for(let i=0;i<3;i++)box(-5,1.32+i*.12,-4.82,.5-i*.1,.025,.02,[.75,.98,.96],1);
  ring(-5,.07,-5,1.25,.025,cyan,1,true);
  // Arrival arch behind the player, not a Kuro character.
  ring(0,2.5,8,2.6,.22,[.24,.18,.35]);
  ring(0,2.5,7.95,2.35,.065,violet,1);
  box(-2.4,.5,8,.7,1,.9,[.27,.23,.37]);box(2.4,.5,8,.7,1,.9,[.27,.23,.37]);
  // Lamps and alien planters.
  for(const x of [-5.5,5.5])for(const z of [-10,1,7]) {
    box(x,1.7,z,.1,3.4,.1,[.2,.25,.32]);sphere(x,3.5,z,.2,gold,1);
    box(x+1,.25,z,1,.5,1,[.27,.22,.35]);
    sphere(x+1,.8,z,.5,[.24,.4,.4]);sphere(x+1.2,1.1,z,.3,[.4,.3,.55]);
  }
  // Original distant towers and planet beyond the dock.
  let seed=17;const random=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646;};
  for(let i=0;i<24;i++) {
    const x=(i-12)*4.2,z=-32-random()*15,h=4+random()*17;
    box(x,h/2-3,z,2+random()*2,h,3,[.08+random()*.06,.11,.21]);
    box(x,h-2,z,.12,2,.12,cyan,1);
  }
  sphere(24,25,-65,10,[.3,.23,.43]);
  ring(24,25,-65,14,.16,[.49,.4,.64],1,true);
  const scenery=upload(vertices);vertices=[];
  // A tiny stylised traveler as the player's temporary original avatar.
  box(0,.9,0,.65,.9,.4,[.4,.31,.62]);
  box(-.2,.28,0,.22,.55,.28,[.14,.18,.28]);box(.2,.28,0,.22,.55,.28,[.14,.18,.28]);
  sphere(0,1.6,0,.32,[.78,.64,.62]);
  box(0,1.62,-.28,.45,.15,.05,cyan,1);
  box(-.46,.94,0,.2,.7,.24,[.28,.25,.43]);box(.46,.94,0,.2,.7,.24,[.28,.25,.43]);
  box(0,1,.3,.5,.6,.25,[.17,.22,.3]);
  const traveler=upload(vertices);vertices=[];
  // Distant stars use point rendering rather than hundreds of meshes.
  for(let i=0;i<500;i++)vertices.push((random()-.5)*180,8+random()*80,-25-random()*100,0,1,0,.55+random()*.4,.6+random()*.4,1,1);
  const stars=upload(vertices,gl.POINTS);vertices=[];
  function draw(mesh,model) {
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
    for(const a of attributes){gl.enableVertexAttribArray(a.index);gl.vertexAttribPointer(a.index,a.size,gl.FLOAT,false,40,a.offset);}
    gl.uniformMatrix4fv(U.Model,false,model);gl.drawArrays(mesh.mode,0,mesh.count);
  }
  let x=0,z=5,yaw=0,heading=0,elevation=5.5,last=0,elapsed=0;
  let eye=[0,7,15], cameraReady=false, near=false, drag=null;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function collides(px,pz) {return walls.some(w=>Math.abs(px-w.x)<w.w&&Math.abs(pz-w.z)<w.d);}
  function resetKeys(){keys.clear();touchKeys.clear();drag=null;}
  function openModal(id) {resetKeys();paused=true;modal=$(id);modal.hidden=false;modal.querySelector('button').focus();}
  function closeModal() {if(modal)modal.hidden=true;modal=null;paused=false;canvas.focus();}
  function inspect() {
    if(!near||!playing||paused)return;
    found=true;openModal('clue');
    document.querySelector('.objective p').textContent='Navigation fragment recovered.';
  }
  $('inspect').onclick=inspect; $('clue-close').onclick=closeModal; $('resume').onclick=closeModal;
  function start(){if(playing)return;gate.hidden=true;playing=true;canvas.focus();}
  $('begin').onclick=start;
  $('motion').onclick=()=>{calm=!calm;$('motion').setAttribute('aria-pressed',String(calm));};
  $('motion').setAttribute('aria-pressed',String(calm));
  reduced.addEventListener('change',event=>{calm=event.matches;$('motion').setAttribute('aria-pressed',String(calm));});
  window.addEventListener('message',event=>{if(embedded&&event.origin===location.origin&&event.source===parent&&event.data?.type==='nv-start')start();});
  window.addEventListener('keydown',event=>{
    const key=event.key.toLowerCase();
    if(key==='escape'&&playing){event.preventDefault();if(modal)closeModal();else openModal('pause');return;}
    if(modal&&key==='tab') {
      const buttons=[...modal.querySelectorAll('button,a')];
      const index=buttons.indexOf(document.activeElement);event.preventDefault();buttons[(index+(event.shiftKey?-1:1)+buttons.length)%buttons.length].focus();return;
    }
    if(!playing||paused||event.ctrlKey||event.metaKey||event.altKey)return;
    if(['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d','q','e','f'].includes(key)){
      event.preventDefault();keys.add(key);if(key==='f'&&!event.repeat)inspect();
    }
  });
  window.addEventListener('keyup',event=>keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur',resetKeys);
  document.addEventListener('visibilitychange',()=>{resetKeys();if(document.hidden&&playing&&!paused)openModal('pause');});
  canvas.addEventListener('pointerdown',event=>{if(!playing||paused)return;canvas.focus();drag={x:event.clientX,y:event.clientY,id:event.pointerId};canvas.setPointerCapture(event.pointerId);});
  canvas.addEventListener('pointermove',event=>{if(!drag||drag.id!==event.pointerId)return;yaw-=(event.clientX-drag.x)*.008;elevation=clamp(elevation+(event.clientY-drag.y)*.025,3,11);drag.x=event.clientX;drag.y=event.clientY;});
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,()=>{drag=null;});
  for(const button of document.querySelectorAll('[data-move]')) {
    const name=button.dataset.move;
    button.addEventListener('pointerdown',event=>{event.preventDefault();if(!playing||paused)return;touchKeys.add(name);button.setPointerCapture(event.pointerId);});
    for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,()=>touchKeys.delete(name));
  }
  function render(now) {
    const dt=Math.min((now-last)/1000||0,.05);last=now;elapsed+=dt;
    const width=Math.max(1,Math.round(canvas.clientWidth*Math.min(devicePixelRatio||1,1.5)));
    const height=Math.max(1,Math.round(canvas.clientHeight*Math.min(devicePixelRatio||1,1.5)));
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;gl.viewport(0,0,width,height);}
    let moving=false;
    if(playing&&!paused&&!document.hidden) {
      yaw+=((keys.has('q')?1:0)-(keys.has('e')?1:0))*dt*1.5;
      let forward=(keys.has('w')||keys.has('arrowup')||touchKeys.has('forward')?1:0)-(keys.has('s')||keys.has('arrowdown')||touchKeys.has('back')?1:0);
      let side=(keys.has('d')||keys.has('arrowright')||touchKeys.has('right')?1:0)-(keys.has('a')||keys.has('arrowleft')||touchKeys.has('left')?1:0);
      const length=Math.hypot(forward,side)||1;forward/=length;side/=length;
      const dx=(-Math.sin(yaw)*forward+Math.cos(yaw)*side)*dt*3.5;
      const dz=(-Math.cos(yaw)*forward-Math.sin(yaw)*side)*dt*3.5;
      const nx=clamp(x+dx,-12.5,12.5),nz=clamp(z+dz,-12.7,10.4);
      if(!collides(nx,z))x=nx;if(!collides(x,nz))z=nz;
      moving=!!(forward||side);if(moving)heading=Math.atan2(-dx,-dz);
    }
    const desired=[x+Math.sin(yaw)*9, elevation, z+Math.cos(yaw)*9];
    const ease=calm||!cameraReady?1:1-Math.exp(-6*dt);
    eye=eye.map((v,i)=>v+(desired[i]-v)*ease);cameraReady=true;
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const vp=multiply(perspective(width/height),view(eye,[x,1.2,z]));
    gl.uniformMatrix4fv(U.ViewProjection,false,vp);gl.uniform3fv(U.Eye,eye);
    draw(stars,identity());draw(scenery,identity());
    draw(traveler,transform(x,moving&&!calm?Math.sin(elapsed*14)*.045:0,z,heading));
    const distance=Math.hypot(x+5,z+5);near=distance<2.5;
    $('inspect').hidden=!near||paused||!playing;
    $('inspect').textContent=found?'Review signal':'Inspect signal';
    $('distance').textContent=near?'Signal within reach':`${Math.round(distance)} m to signal`;
    requestAnimationFrame(render);
  }
  try {
    render(performance.now());
    status.textContent='You’ve reached Lumen Dock. Your first clue is waiting by a blue terminal.';
    $('begin').hidden=false;
    if(embedded){gate.hidden=true;notify('nv-ready');}else $('begin').focus();
  } catch(error) {console.error(error);fail('Something interrupted the arrival scene. Reload to try again or return to the portfolio.');}
})();
