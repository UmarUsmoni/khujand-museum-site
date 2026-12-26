/* Builds the four cities of the maquette without a graphics card and prints what they cost: node world_budget.mjs <repo> */
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(process.argv[2] || '.'), load = (f) => import(pathToFileURL(path.join(root, 'js/world', f)));
const out = [];
for (const k of [0, 1, 2, 3]) {
  const era = await load(`era${k}.js`), cost = { epoch: k, triangles: 0, batches: 0, spots: Object.keys(era.SPOTS || {}).length };
  era.build({
    tier: 2, puffs: () => {},
    add(mesh, list) {
      const data = mesh.data ? mesh.data() : mesh, n = data.idx?.length ?? mesh.idx?.length ?? mesh.i?.length ?? 0;
      cost.triangles += (n / 3) * (list ? list.length : 1);
      cost.batches += 1;
    }
  });
  out.push(cost);
}
const { PLACES } = await load('places.js');
console.log(JSON.stringify({ epochs: out, places: PLACES.map((p) => Object.keys(p)) }));
