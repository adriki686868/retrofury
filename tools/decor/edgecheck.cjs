// node decorcheck.cjs <racine du jeu> <circuits séparés par des virgules> <dossier de sortie> [captures=6]
const { chromium } = require('playwright'); const http=require('http'),fs=require('fs'),path=require('path');
const [,, root, list, outDir] = process.argv;
const types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.mp3':'audio/mpeg'};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]); let f=path.join(root,u); if(f.endsWith('/')) f+='index.html'; fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return;} r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'}); r.end(d);});}).listen(0);
// Contrôle des bords de carte : depuis 12 points de la piste, à hauteur de caméra, des rayons sous l'horizon
// tout autour doivent toucher un sol (terrain, mer, fond lointain). Un rayon sans rien = vide / sol invisible.
(async()=>{
 fs.mkdirSync(outDir,{recursive:true});
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const res={};
 for (const t of list.split(',')) {
  const p=await b.newPage({viewport:{width:960,height:540}});
  await p.route(/cdn\.jsdelivr\.net\/npm\/three@0\.170\.0\/(.*)/, async (rt)=>{const m=rt.request().url().match(/three@0\.170\.0\/(.*)$/)[1]; try{await rt.fulfill({body:fs.readFileSync('/home/user/tools/gt/node_modules/three/'+m),contentType:'text/javascript'});}catch(e){await rt.abort();}});
  await p.route(/es-module-shims|fonts\.g/, rt=>rt.abort());
  p.on('pageerror',e=>console.log('ERR',t,e.message));
  try {
   await p.goto('http://localhost:'+srv.address().port+'/index.html#debug'); await p.waitForFunction('window.__rf',null,{timeout:60000});
   await p.evaluate(t=>window.__rf.startRace('tt',{track:t}),t); await p.waitForTimeout(15000);
   const out = await p.evaluate(async ()=>{
    const THREE=await import('three'); const W=window.__rf.world,T=window.__rf.track,c=window.__rf.cam,R=window.__rf.renderer, scene=W.root.parent;
    const sky=[]; scene.traverse(o=>{ if(o.isMesh&&o.geometry.type==='SphereGeometry'&&o.frustumCulled===false&&o.visible){ sky.push(o); o.visible=false; } });
    const bg=scene.background; scene.background=new THREE.Color(0x00ff00);
    const w=320,h=180; R.setSize(w,h,false); const gl=R.getContext(), px=new Uint8Array(w*h*4), H=W.heightAt||(()=>0);
    const bad=[]; let worst=null;
    for(let k=0;k<16;k++){ const i=Math.floor(k/16*T.N), x=T.px[i], z=T.pz[i], y=H(x,z)+2.5;
      for(let az=0;az<360;az+=45){ const a=az*Math.PI/180; c.position.set(x,y,z); c.lookAt(x+Math.cos(a)*100,y-3,z+Math.sin(a)*100); c.updateMatrixWorld(); R.render(scene,c);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px); let n=0;
        for(let yy=0;yy<Math.floor(h*0.45);yy++) for(let xx=0;xx<w;xx+=2){ const q=(yy*w+xx)*4; if(px[q]<40&&px[q+1]>200&&px[q+2]<40) n++; }
        if(n>8){ bad.push({f:+(k/16).toFixed(3),az,n}); if(!worst||n>worst.n) worst={k,az,n,x,y,z,a}; } } }
    let shot=null; if(worst){ c.position.set(worst.x,worst.y,worst.z); c.lookAt(worst.x+Math.cos(worst.a)*100,worst.y-3,worst.z+Math.sin(worst.a)*100); c.updateMatrixWorld(); R.setSize(960,540,false); R.render(scene,c); shot=R.domElement.toDataURL('image/jpeg',0.8);
      sky.forEach(o=>o.visible=true); scene.background=bg; R.render(scene,c); shot=[shot,R.domElement.toDataURL('image/jpeg',0.8)]; }
    return {miss:bad.length, tot:16*8, ex:bad.slice(0,6), shot};
   });
   if(out.shot){ fs.writeFileSync(path.join(outDir,t+'_vide.jpg'),Buffer.from(out.shot[0].split(',')[1],'base64')); fs.writeFileSync(path.join(outDir,t+'_bord.jpg'),Buffer.from(out.shot[1].split(',')[1],'base64')); delete out.shot; }
   res[t]=out; console.log(t,'vues avec du vide',out.miss+'/'+out.tot, JSON.stringify(out.ex));
  } catch(e){ console.log('ERR',t,e.message); }
  await p.close();
 }
 fs.writeFileSync(path.join(outDir,'bords.json'),JSON.stringify(res,null,1)); await b.close(); srv.close();
})();
