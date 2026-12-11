const fs=require('fs');
const postcss=require('/Users/danielsanchez/Documents/Desarrollos/SW_Taller/node_modules/postcss');
const src=fs.readFileSync(process.argv[2],'utf8');
const BASE='https://doonty.com/wp-content/uploads/doonty-web/';
const css=src.match(/<style>([\s\S]*?)<\/style>/)[1];
const cuerpo=src.match(/<body>([\s\S]*?)<script>/)[1];
const js=src.match(/<script>([\s\S]*?)<\/script>/)[1];
const raiz=postcss.parse(css);
raiz.walkRules(r=>{
  if(r.parent.type==='atrule'&&/keyframes/.test(r.parent.name))return;
  r.selectors=r.selectors.map(s=>{
    s=s.trim();
    if(s===':root'||s==='html'||s==='body')return '#dw';
    return '#dw '+s;
  });
});
raiz.walkComments(c=>c.remove());
let cssOut=raiz.toString().replace(/\n\s*/g,'').replace(/\s*([{};:,>])\s*/g,(m,c)=>c===':'?':':c);
// restaurar espacios necesarios en selectores descendientes: la regla anterior solo quita espacios alrededor de { } ; , > :
const extra='html{scroll-behavior:smooth}body{margin:0;background:#FAF7F2}#ast-scroll-top{background-color:#E8590C!important;border-radius:12px!important}#dw{overflow-x:clip}#dw :is(h1,h2,h3,h4,h5,p,li,span,strong,small,em,b,div,ul,figure,blockquote){color:inherit;text-transform:none;letter-spacing:inherit}';
const html='<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700;12..96,800&family=Figtree:wght@400;500;600;700&display=swap" rel="stylesheet">'
 +'<style>'+extra+cssOut+'</style>'
 +'<div id="dw">'+cuerpo.replace(/medios\//g,BASE).trim()+'</div>'
 +'<script>'+js.replace(/medios\//g,BASE)+'</script>';
fs.writeFileSync(process.argv[3],html);
const data=[{id:'d0a1b2c3',elType:'container',isInner:false,settings:{content_width:'full',padding:{unit:'px',top:0,right:0,bottom:0,left:0,isLinked:true},flex_gap:{size:0,unit:'px',column:'0',row:'0',isLinked:true}},elements:[{id:'d4e5f6a7',elType:'widget',widgetType:'html',settings:{html},elements:[]}]}];
fs.writeFileSync(process.argv[4],JSON.stringify({id:9,page_template:'elementor_canvas',data}));
console.log('html',html.length,'css',cssOut.length);
