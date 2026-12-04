const src=require('fs').readFileSync(__dirname+'/mech.js','utf8');
const head=src.split("console.log('")[0];
eval(head+`
{ const g = mk('kael', 'tonk', 'socle'), [a, v] = g.fighters; g.dbg=1; air(a, 0, -300); air(v, 85, -240); v.jumps = 0; for (let i = 0; i < 30; i++) { run(g, 1, () => ({ attack: i < 2 ? 1 : 0, ly: i < 2 ? 1 : 0 })); if(v.pct>0){console.log(i,v.lvx,v.lvy,a.y,v.y,mvName(a));break;} v.x=85;v.y=-240;v.vx=v.vy=0;} }
`);
