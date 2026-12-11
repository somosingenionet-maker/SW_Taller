// Prepara las páginas interiores para WordPress: CSS común aislado bajo #dw en un archivo aparte
// (medios/doonty-paginas.css, se sube a uploads/doonty-web/) y un cuerpo de save-page por página.
// Uso: node paginas/construir-paginas-wp.cjs <salida-dir> <version-css>
const fs = require('fs'), path = require('path');
const postcss = require('/Users/danielsanchez/Documents/Desarrollos/SW_Taller/node_modules/postcss');
const raiz = path.join(__dirname, '..');
const [salida, ver = '2'] = process.argv.slice(2);
const BASE = 'https://doonty.com/wp-content/uploads/doonty-web/';
const PAGINAS = [['doonty-motor', 10], ['precios', 11], ['contacto', 12]];

function aislar(css) {
  const r = postcss.parse(css);
  r.walkRules((x) => {
    if (x.parent.type === 'atrule' && /keyframes/.test(x.parent.name)) return;
    x.selectors = x.selectors.map((s) => { s = s.trim(); return (s === ':root' || s === 'html' || s === 'body') ? '#dw' : '#dw ' + s; });
  });
  r.walkComments((c) => c.remove());
  return r.toString().replace(/\n\s*/g, '').replace(/\s*([{};,>])\s*/g, '$1').replace(/\s*:\s*/g, ':').replace(/#dw:/g, '#dw :');
}

let cssComun = null;
for (const [slug, id] of PAGINAS) {
  const src = fs.readFileSync(path.join(raiz, slug + '.html'), 'utf8');
  const css = aislar(src.match(/<style>([\s\S]*?)<\/style>/)[1]);
  if (cssComun === null) cssComun = css; else if (css !== cssComun) throw new Error('CSS distinto en ' + slug);
  const cuerpo = src.match(/<body>([\s\S]*?)<script>/)[1].replace(/medios\//g, BASE).trim();
  const js = src.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/\n\s*/g, '\n');
  const html = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700;12..96,800&family=Figtree:wght@400;500;600;700&display=swap" rel="stylesheet">'
    + `<link rel="stylesheet" href="${BASE}doonty-paginas.css?v=${ver}">`
    + '<style>html{scroll-behavior:smooth}body{margin:0;background:#FAF7F2}</style>'
    + '<div id="dw">' + cuerpo.replace(/\n\s+/g, '\n') + '</div><script>' + js + '</script>';
  const data = [{ id: 'e1a2b3c4', elType: 'container', isInner: false, settings: { content_width: 'full', padding: { unit: 'px', top: 0, right: 0, bottom: 0, left: 0, isLinked: true }, flex_gap: { size: 0, unit: 'px', column: '0', row: '0', isLinked: true } }, elements: [{ id: 'e5f6a7b8', elType: 'widget', widgetType: 'html', settings: { html }, elements: [] }] }];
  fs.writeFileSync(path.join(salida, `save-${slug}.json`), JSON.stringify({ id, page_template: 'elementor_canvas', data }));
  fs.writeFileSync(path.join(salida, `wp-${slug}.html`), '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>h1,h2,h3,h4{color:red;margin:30px;font-family:Times;text-transform:uppercase}a{color:blue;text-decoration:underline}p,li,span{color:green;margin-bottom:2em}button{background:purple;color:yellow;padding:30px}</style></head><body>' + html.replace(`${BASE}doonty-paginas.css?v=${ver}`, '/medios/doonty-paginas.css') + '</body></html>');
  console.log(slug, html.length);
}
const protector = '#ast-scroll-top{background-color:#E8590C!important;border-radius:12px!important}#dw{overflow-x:hidden}#dw :is(h1,h2,h3,h4,h5,p,li,span,strong,small,em,b,div,ul,ol,figure,blockquote,summary,details,nav){color:inherit;text-transform:none;letter-spacing:inherit}';
fs.writeFileSync(path.join(raiz, 'medios', 'doonty-paginas.css'), protector + cssComun);
console.log('css', (protector + cssComun).length);
