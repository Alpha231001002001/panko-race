// Rebuild the standalone file using only Node's built-in modules.
const fs = require('fs');
const read = p => fs.readFileSync(p, 'utf8');
const font = (file, weight, style) => `@font-face{font-family:Barlow;src:url(data:font/woff2;base64,${fs.readFileSync(file).toString('base64')}) format('woff2');font-weight:${weight};font-style:${style};font-display:swap}`;
const fonts = font('vendor/font/files/barlow-condensed-latin-800-italic.woff2', 800, 'italic') +
  font('vendor/font/files/barlow-condensed-latin-700-normal.woff2', 700, 'normal');
const licenses = '\n<script type="text/plain" id="third-party-licenses">\n' +
  ('Three.js\n' + read('vendor/LICENSE') + '\nBarlow Condensed\n' + read('vendor/font/LICENSE')).replace(/<\/script/gi, '<\\/script') + '\n</script>\n';
let html = read('src/shell.html');
for (const [marker, value] of [
  ['/* CREATOR_PHOTO */', 'data:image/jpeg;base64,' + fs.readFileSync('assets/creator.jpg').toString('base64')],
  ['/* EMBEDDED_FONTS */', fonts],
  ['/* GAME_CSS */', read('src/game.css')],
  // The standalone build deliberately uses the classic bundle for file://.
  ['/* THREE_LIBRARY */', read('vendor/build/three.min.js').replace(/^console\.warn\([^\n]*\),\s*/, 'void 0,').replace(/<\/script/gi, '<\\/script')],
  ['/* GAME_CODE */', read('src/game.js').replace(/<\/script/gi, '<\\/script')]
]) html = html.replace(marker, () => value);
html = html.replace('</body>', () => licenses + '</body>');
fs.writeFileSync('index.html', html);
if (process.argv.includes('--vercel')) {
  fs.mkdirSync('dist', {recursive:true});
  fs.writeFileSync('dist/index.html', html);
}
console.log('Built index.html (' + Math.round(Buffer.byteLength(html) / 1024) + ' KiB)');
