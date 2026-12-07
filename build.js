// Assemble les sources en un seul fichier index.html autonome.
const fs = require('fs'), path = require('path');
const js = ['data.js', 'engine.js', 'ai.js', 'render.js', 'fighter.js', 'skins.js', 'models.js', 'g3d.js', 'g3chars.js', 'gorilla.js', 'pantin.js', 'clipchars.js', 'thumbs.js', 'samples.js', 'sfx.js', 'music.js', 'net.js', 'main.js'].map(f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8')).join('\n');
const html = fs.readFileSync(path.join(__dirname, 'src/template.html'), 'utf8').replace('/*__VENDOR__*/', () => fs.readFileSync(path.join(__dirname, 'vendor/peerjs.min.js'), 'utf8'))   // PeerJS (MIT) : liaison directe entre deux navigateurs
  .replace('/*__JS__*/', () => '(function(){\n' + js + '\n})();');
fs.writeFileSync(path.join(__dirname, 'index.html'), html);
console.log('index.html', (html.length / 1024).toFixed(1) + ' Ko');
