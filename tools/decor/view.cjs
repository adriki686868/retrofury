// node view.cjs <racine> <circuit> <sortie.jpg> <vues JSON : [[frac, lat, haut, fracVisée, latVisée], ...]>
const { chromium } = require('playwright'); const http=require('http'),fs=require('fs'),path=require('path');
const [,, root, t, out, viewsJ, evalJ] = process.argv; const views=JSON.parse(viewsJ);
const types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]); let f=path.join(root,u); if(f.endsWith('/')) f+='index.html'; fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return;} r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'}); r.end(d);});}).listen(0); const PORT=()=>srv.address().port;
(async()=>{
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:960,height:540}});
 await p.route(/cdn\.jsdelivr\.net\/npm\/three@0\.170\.0\/(.*)/, async (rt)=>{const m=rt.request().url().match(/three@0\.170\.0\/(.*)$/)[1]; try{await rt.fulfill({body:fs.readFileSync('/home/user/tools/gt/node_modules/three/'+m),contentType:'text/javascript'});}catch(e){await rt.abort();}});
 await p.route(/es-module-shims|fonts\.g/, rt=>rt.abort());
 p.on('pageerror',e=>console.log('ERR',e.message)); p.on('console',m=>{if(/rror|décor|fond/i.test(m.text()))console.log('C',m.text().slice(0,200))});
 await p.goto('http://localhost:'+PORT()+'/index.html#debug'); await p.waitForFunction('window.__rf',null,{timeout:60000});
 await p.evaluate(t=>window.__rf.startRace('tt',{track:t}),t); await p.waitForTimeout(18000);
 if (evalJ) console.log(await p.evaluate(evalJ));
 const shots=[];
 for (const v of views) { shots.push(await p.evaluate((v)=>{ const [f,lat,h,f2,lat2]=v; const R=window.__rf.renderer,c=window.__rf.cam,T=window.__rf.track,W=window.__rf.world; const P=(f,l)=>{const i=Math.floor(((f%1)+1)%1*T.N); return [T.px[i]+T.rx[i]*l, T.pz[i]+T.rz[i]*l];}; const [x,z]=P(f,lat); let [x2,z2]=typeof f2==='string'?[0,0]:P(f2,lat2); let ty=null; if(typeof f2==='string'&&f2.startsWith('xyz:')){const a=f2.slice(4).split(',').map(Number);x2=a[0];ty=a[1];z2=a[2];} else if(typeof f2==='string'){const o=W.root.getObjectByName(f2); const v3=o.getWorldPosition(new o.position.constructor()); x2=v3.x; z2=v3.z; ty=v3.y+(lat2||0);} const H=W.heightAt||(()=>0);
   c.position.set(x,H(x,z)+h,z); c.lookAt(x2,ty!==null?ty:H(x2,z2)+1.5,z2); c.updateMatrixWorld(); R.render(W.root.parent,c); return R.domElement.toDataURL('image/jpeg',0.8); }, v)); }
 const html=`<body style="margin:0;display:grid;grid-template-columns:repeat(${Math.min(2,shots.length)},480px)">${shots.map(s=>`<img src="${s}" width=480>`).join('')}</body>`;
 await p.setContent(html); await p.setViewportSize({width:Math.min(2,shots.length)*480,height:Math.ceil(shots.length/2)*270}); await p.screenshot({path:out,type:'jpeg',quality:80});
 await b.close(); srv.close();
})();
