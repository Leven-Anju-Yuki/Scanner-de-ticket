const assert=require('node:assert/strict'),fs=require('node:fs'),{app}=require('./receipt-flow.cjs');
const ctx=app([]).ctx,w=100,h=100,pixels=new Uint8ClampedArray(w*h*4);
for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,paper=x>=30&&x<80&&y>=10&&y<95;pixels[i]=paper?230:80;pixels[i+1]=paper?230:45;pixels[i+2]=paper?230:20;pixels[i+3]=255;}
const crop=ctx.paperBoundsFromPixels(pixels,w,h,4000,4000);assert.ok(crop.x<1200&&crop.x>900);assert.ok(crop.width>=2000&&crop.width<2600);assert.ok(crop.y<=400);assert.ok(crop.y+crop.height>=3800);
const plain=new Uint8ClampedArray(100*100*4);const full=ctx.paperBoundsFromPixels(plain,100,100);assert.equal(full.width,100);assert.equal(full.height,100,'Sans papier clairement détecté, ne rien découper');
const good=fs.readFileSync('tests/fixtures/ticket-six-articles.txt','utf8'),noise=Array.from({length:25},(_,i)=>'* '+(100000+i)+'/NOM BROUILLE\nCODE.ILLISIBLE').join('\n');assert.ok(ctx.receiptReadingScore({text:good,confidence:70})>ctx.receiptReadingScore({text:noise,confidence:90}),'Ne pas privilégier un texte brouillé avec plus de faux articles');
console.log('OK : détection prudente du papier avec marge, conservation de l’image en cas de doute et lecture complète préférée aux faux articles nombreux.');
