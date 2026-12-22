// node render.js <work dir> sheet t1,t2,...   |   node render.js <work dir> seg <from frame> <to frame> <out.mp4>
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),{spawn}=require('child_process');
const [,,work,mode,a,b,out]=process.argv,FPS=30;
(async()=>{
 const roots={'/three/':work+'/three/','/font.woff2':work+'/font.woff2','/scena.js':__dirname+'/scena.js'};
 const srv=http.createServer((q,r)=>{if(q.url=='/')return r.setHeader('content-type','text/html'),r.end(`<style>@font-face{font-family:Lilita;src:url(/font.woff2)}</style><script type=importmap>{"imports":{"three":"/three/build/three.module.js"}}</script><body><script type=module src=/scena.js></script>`);
  const k=Object.keys(roots).find(k=>q.url.startsWith(k));if(!k)return r.writeHead(404),r.end();r.setHeader('content-type',q.url.endsWith('.js')?'text/javascript':'font/woff2');fs.createReadStream(roots[k]+q.url.slice(k.length)).on('error',()=>r.end()).pipe(r)}).listen(0);
 const br=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),p=await br.newPage();
 p.on('pageerror',e=>(console.log('ERR',e.message),process.exit(1)));p.on('console',m=>m.type()=='error'&&console.log(m.text()));
 await p.goto('http://localhost:'+srv.address().port);await p.waitForFunction('window.ready',null,{timeout:8000});
 await p.evaluate(t=>init(t),JSON.parse(fs.readFileSync(work+'/timeline.json')));
 const get=async t=>Buffer.from((await p.evaluate(t=>frame(t),t)).split(',')[1],'base64');
 if(mode=='sheet'){for(const t of a.split(',')){const s=Date.now();fs.writeFileSync(`${work}/f_${(+t).toFixed(2).padStart(5,'0')}.jpg`,await get(+t));console.log(t,Date.now()-s,'ms')}}
 else{const ff=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-c:v','mjpeg','-r',FPS,'-i','-','-c:v','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-threads','1',out],{stdio:['pipe','inherit','inherit']});
  for(let i=+a;i<+b;i++)if(!ff.stdin.write(await get(i/FPS)))await new Promise(r=>ff.stdin.once('drain',r));ff.stdin.end();await new Promise(r=>ff.on('close',r));console.log('done',out)}
 await br.close();srv.close();process.exit()})();
