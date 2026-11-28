// Ancien point d'entrée conservé : ouvre désormais exclusivement le vrai site.
// Aucun remplacement des API Google ni données de démonstration.
const http=require('node:http');
const destination='https://leven-anju-yuki.github.io/Scanner-de-ticket/';
http.createServer((req,res)=>{
 res.writeHead(302,{Location:destination,'Cache-Control':'no-store'});res.end();
}).listen(Number(process.env.ATELIER_PREVIEW_PORT||8766),'127.0.0.1',()=>console.log('Redirection vers le site réel : '+destination));
