// Corrige l'orientation des roues de la Tournée H en éditant le JSON du GLB (binaire intact).
const fs = require('fs');
for (const f of process.argv.slice(2)) {
  const b = fs.readFileSync(f); const jl = b.readUInt32LE(12); const j = JSON.parse(b.slice(20, 20 + jl).toString().trim());
  const s = Math.SQRT1_2;
  for (const n of j.nodes) {
    if (!/^wheel_(front|rear)_[lr]$/.test(n.name)) continue;
    const left = n.name.endsWith('_l'); const w = j.nodes[n.children[0]];
    const obj = j.nodes[w.children[0]]; const tire = obj.children.map((i) => j.nodes[i]).find((x) => /tire/.test(x.name));
    const cz = (obj.translation[2] + tire.translation[2]) * w.scale[2]; // centre de la roue sur son axe
    w.rotation = [0, left ? s : -s, 0, s];
    w.translation = [left ? -cz : cz, 0, 0];
    console.log(f.split('/').slice(-2).join('/'), n.name, w.translation.map((x) => +x.toFixed(3)));
  }
  let js = Buffer.from(JSON.stringify(j)); const pad = (4 - (js.length % 4)) % 4; js = Buffer.concat([js, Buffer.alloc(pad, 0x20)]);
  const rest = b.slice(20 + jl); const head = Buffer.alloc(20);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(20 + js.length + rest.length, 8); head.writeUInt32LE(js.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
  fs.writeFileSync(f, Buffer.concat([head, js, rest]));
}
