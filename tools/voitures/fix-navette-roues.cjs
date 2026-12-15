// Navette 1.5 : les roues avant du modèle sont braquées de 22° dans la géométrie. Elles tournaient donc autour d'un
// axe faux (roue qui « valse ») et le liseré du tuning ne pouvait pas épouser le pneu. On place le maillage dans un
// nœud enfant tourné de 22° autour de Y : dans le repère de la roue, l'essieu redevient l'axe X (JSON seul, binaire intact).
const fs = require('fs');
const deg = 22.2 * Math.PI / 180, q = [0, Math.sin(deg / 2), 0, Math.cos(deg / 2)];
for (const f of process.argv.slice(2)) {
  const b = fs.readFileSync(f); const jl = b.readUInt32LE(12); const j = JSON.parse(b.slice(20, 20 + jl).toString().trim());
  for (const n of [...j.nodes]) {
    if (!/^wheel_front_[lr]$/.test(n.name) || n.mesh == null) continue;
    const child = { name: n.name.replace('wheel_front', 'pneu_avant'), mesh: n.mesh, rotation: q };
    j.meshes[n.mesh].name = child.name; // sinon les sous-maillages « wheel_front_l_1 » seraient pris pour des roues
    delete n.mesh; j.nodes.push(child); n.children = [...(n.children || []), j.nodes.length - 1];
    console.log(f, n.name, '→ enfant tourné de 22,2°');
  }
  let js = Buffer.from(JSON.stringify(j)); const pad = (4 - (js.length % 4)) % 4; js = Buffer.concat([js, Buffer.alloc(pad, 0x20)]);
  const rest = b.slice(20 + jl); const head = Buffer.alloc(20);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(20 + js.length + rest.length, 8); head.writeUInt32LE(js.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
  fs.writeFileSync(f, Buffer.concat([head, js, rest]));
}
