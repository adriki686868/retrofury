// node decorcheck.cjs <racine du jeu> <circuits séparés par des virgules> <dossier de sortie> [captures=6]
const { chromium } = require('playwright'); const http=require('http'),fs=require('fs'),path=require('path');
const [,, root, tracks, outdir, nshots='6'] = process.argv;
const types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.mp3':'audio/mpeg'};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]); let f=path.join(root,u); if(f.endsWith('/')) f+='index.html'; fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return;} r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'}); r.end(d);});}).listen(0);
(async()=>{
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:1280,height:720}});
 await p.route(/cdn\.jsdelivr\.net\/npm\/three@0\.170\.0\/(.*)/, async (rt)=>{const m=rt.request().url().match(/three@0\.170\.0\/(.*)$/)[1]; const f='/home/user/tools/gt/node_modules/three/'+m; try{await rt.fulfill({body:fs.readFileSync(f),contentType:'text/javascript'});}catch(e){await rt.abort();}});
 await p.route(/es-module-shims|fonts\.g/, rt=>rt.abort());
 p.on('pageerror',e=>console.log('ERR',e.message)); p.on('console',m=>{if(/rror|introuvable|décor|fond/i.test(m.text()))console.log('C',m.text().slice(0,200))});
 await p.goto('http://localhost:'+srv.address().port+'/index.html#debug'); await p.waitForFunction('window.__rf',null,{timeout:60000});
 const report={};
 for (const t of tracks.split(',')) {
   await p.evaluate(t=>window.__rf.startRace('tt',{track:t}),t);
   await p.waitForTimeout(20000);
   const res = await p.evaluate(async()=>{ const {checkDecor}=await import('/src/client/decor/check.js'); const W=window.__rf.world; const iss=checkDecor(W.root, window.__rf.track, W.groundAt || W.heightAt); let calls=0; W.root.traverse(o=>{ if(o.isMesh) calls++; }); return {issues:iss, meshes:calls}; });
   report[t]=res; console.log(t,'objets',res.meshes,'problèmes',res.issues.length, "\n"+res.issues.map(g=>`  ${g.n} × ${g.kind} · ${g.name} ${JSON.stringify(g.at.slice(0,2))}`).join("\n"));
   let gi=0; for(const g of res.issues.slice(0,6)){ const a=g.at[0]; await p.evaluate(({a})=>{ const R=window.__rf.renderer,c=window.__rf.cam,W=window.__rf.world; const y=W.heightAt?W.heightAt(a.x,a.z):0; c.position.set(a.x+9,y+6,a.z+9); c.lookAt(a.x,y+1,a.z); c.updateMatrixWorld(); R.render(W.root.parent,c); window.__shot=R.domElement.toDataURL('image/jpeg',0.8); },{a}); const data=await p.evaluate(()=>window.__shot); fs.writeFileSync(`${outdir}/${t}_pb${gi++}.jpg`, Buffer.from(data.split(',')[1],'base64')); }
   const n=+nshots;
   for(let k=0;k<n;k++){
     await p.evaluate(({k,n})=>{ const R=window.__rf.renderer, c=window.__rf.cam, T=window.__rf.track, W=window.__rf.world; const i=Math.floor(T.N*(k+0.5)/n), j=(i+12)%T.N; const y=(W.heightAt?W.heightAt(T.px[i],T.pz[i]):0);
       c.position.set(T.px[i],y+3.2,T.pz[i]); c.lookAt(T.px[j],y+2.2,T.pz[j]); c.updateMatrixWorld(); R.render(W.root.parent,c); window.__shot=R.domElement.toDataURL('image/jpeg',0.8); },{k,n});
     const data=await p.evaluate(()=>window.__shot); fs.writeFileSync(`${outdir}/${t}_${k}.jpg`, Buffer.from(data.split(',')[1],'base64'));
   }
 }
 fs.writeFileSync(`${outdir}/rapport.json`, JSON.stringify(report,null,1));
 await b.close(); srv.close();
})();
