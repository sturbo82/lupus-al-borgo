/* Partita a distanza: collega telefoni lontani passando da internet.
 Usa due smistatori pubblici e gratuiti (protocollo MQTT). Ogni messaggio è cifrato con una chiave ricavata dal codice:
 chi non ha il codice non può leggere né scrivere nella partita. */
const LONTANO=(()=>{
const SMISTA=window.__smista||['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt'],AL='ABCDEFGHJKMNPQRSTUVWXYZ23456789',E=new TextEncoder(),D=new TextDecoder();
const esa=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(x=>x.toString(16).padStart(2,'0')).join('');
const nuovo=()=>{let c='';while(c.length<6){const x=crypto.getRandomValues(new Uint8Array(1))[0];if(x<248)c+=AL[x%31]}return c};
const bello=c=>c.length==6?'LUPO-'+c.slice(0,3)+'-'+c.slice(3):'LUPO-'+c.slice(0,4)+'-'+c.slice(4);
/* trova il codice anche dentro un messaggio incollato per intero */
const leggi=t=>{t=String(t||'').toUpperCase();const lk=t.match(/[?&](?:C|LONTANO)=([A-Z0-9]{6,8})/);if(lk)t=lk[1];const m=t.match(/LUPO[\s\-–—_.]*([A-Z0-9]{3,4})[\s\-–—_.]*([A-Z0-9]{3,4})/);let c=m?m[1]+m[2]:t.replace(/[^A-Z0-9]/g,'').replace(/^LUPO(?=.{6}$|.{8}$)/,'');c=c.replace(/[0O]/g,'Q').replace(/[1IL]/g,'J');return (c.length==6||c.length==8)&&[...c].every(x=>AL.includes(x))?c:null};
/* --- MQTT 3.1.1, solo ciò che serve --- */
const lun=n=>{const o=[];do{let b=n%128;n=n>>7;if(n)b|=128;o.push(b)}while(n);return o},str=s=>{const b=E.encode(s);return[b.length>>8,b.length&255,...b]};
const linea=(url,argomento,arriva,stato)=>{let ws,vivo=false,giro=0,tm,ping,fine=false,ult=0,buf=new Uint8Array(0);
 const pacco=(t,corpo)=>{const u=new Uint8Array(1+lun(corpo.length).length+corpo.length);u[0]=t;const l=lun(corpo.length);u.set(l,1);u.set(corpo,1+l.length);return u};
 const legge=u=>{const n=new Uint8Array(buf.length+u.length);n.set(buf);n.set(u,buf.length);buf=n;for(;;){if(buf.length<2)return;let i=1,m=1,l=0,b;do{if(i>=buf.length)return;b=buf[i++];l+=(b&127)*m;m*=128}while(b&128);if(buf.length<i+l)return;const t=buf[0]>>4,c=buf.slice(i,i+l);buf=buf.slice(i+l);
   if(t==2){if(c[1])return ws.close();ws.send(pacco(0x82,[0,1,...str(argomento),0]))}else if(t==9){vivo=true;giro=0;stato()}else if(t==3){const k=c[0]<<8|c[1];arriva(D.decode(c.slice(2,2+k)),c.slice(2+k))}}};
 const apri=()=>{if(fine)return;clearTimeout(tm);if(ws&&ws.readyState<2){const v=ws;v.onclose=null;try{v.close()}catch{}}buf=new Uint8Array(0);let q;try{q=ws=new WebSocket(url,'mqtt')}catch{return}q.binaryType='arraybuffer';ult=Date.now();
  q.onopen=()=>q.send(pacco(0x10,[...str('MQTT'),4,2,0,30,...str('lupus'+esa(8))]));
  q.onmessage=e=>{if(q!==ws)return;ult=Date.now();legge(new Uint8Array(e.data))};
  q.onclose=()=>{if(q!==ws||q.chiusa)return;q.chiusa=1;const v=vivo;vivo=false;if(v)stato();giro++;tm=setTimeout(apri,Math.min(8000,500*giro))}};
 ping=setInterval(()=>{if(vivo&&ws.readyState==1)ws.send(new Uint8Array([0xC0,0]));if(ws&&ws.readyState<2&&Date.now()-ult>35000){try{ws.close()}catch{}}},12000);apri();
 return{get vivo(){return vivo},pub(t,b){if(!vivo||ws.readyState!=1)return false;const h=str(t),c=new Uint8Array(h.length+b.length);c.set(h);c.set(b,h.length);ws.send(pacco(0x30,c));return true},torna(){if(!ws||ws.readyState>1){giro=0;apri()}},chiudi(){fine=true;clearInterval(ping);clearTimeout(tm);try{ws.close()}catch{}}}};
/* --- cifra --- */
const chiave=async c=>{const b=await crypto.subtle.importKey('raw',E.encode('lupus-al-borgo'+c),'PBKDF2',false,['deriveBits','deriveKey']),p=s=>({name:'PBKDF2',hash:'SHA-256',salt:E.encode(s),iterations:150000});
 const t=new Uint8Array(await crypto.subtle.deriveBits(p('stanza'),b,128));return{base:'lupusborgo/'+[...t].map(x=>x.toString(16).padStart(2,'0')).join(''),k:await crypto.subtle.deriveKey(p('chiave'),b,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}};
const chiudi=async(k,t,o)=>{const iv=crypto.getRandomValues(new Uint8Array(12)),c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:E.encode(t)},k,E.encode(JSON.stringify(o)))),u=new Uint8Array(12+c.length);u.set(iv);u.set(c,12);return u};
const apre=async(k,t,u)=>JSON.parse(D.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:u.slice(0,12),additionalData:E.encode(t)},k,u.slice(12))));
const fila=()=>{let p=Promise.resolve();return f=>p=p.then(f).catch(e=>{if(!(e instanceof DOMException))console.error(e)})};
/* chi organizza: ev(c,'dice'|'chiudi',testo) come il server locale; le connessioni si chiamano L... */
const ospita=async(codice,ev,cambia=()=>{})=>{const{base,k}=await chiave(codice),G=new Map(),dentro=fila(),fuori=fila();let n=0;
 const L=SMISTA.map((u,x)=>linea(u,base+'/h',(t,b)=>dentro(async()=>{const m=await apre(k,t,b);if(typeof m.c!='string'||!/^L[0-9a-f]{16}$/.test(m.c)||!Number.isFinite(m.n))return;let g=G.get(m.c),nuovo=!g;if(g&&m.n<=g.n)return;if(!g){if(G.size>60)return;G.set(m.c,g={})}g.n=m.n;g.v=x;g.t=Date.now();if(m.m)ev(m.c,'dice',JSON.stringify(m.m));else manda(m.c,nuovo?{chisei:1}:null)}),()=>cambia(L.some(l=>l.vivo))));
 const manda=(c,o)=>{const g=G.get(c);if(!g)return;n=Math.max(n+1,Date.now());const q=n;fuori(async()=>{const t=base+'/g/'+c,b=await chiudi(k,t,{n:q,m:o});if(!L[g.v].pub(t,b))L.some(l=>l.pub(t,b))})};
 const tm=setInterval(()=>{const o=Date.now();for(const[c,g]of G)if(o-g.t>20000){G.delete(c);ev(c,'chiudi','')}},3000);
 return{manda,get vivo(){return L.some(l=>l.vivo)},torna(){L.forEach(l=>l.torna())},ferma(){clearInterval(tm);L.forEach(l=>l.chiudi())}}};
/* chi entra */
const entra=async(codice,riceve,cambia)=>{const{base,k}=await chiave(codice),c='L'+esa(8),t0=base+'/g/'+c,dentro=fila(),fuori=fila();let n=0,u=0,ult=0,su=false;
 const dice=x=>{if(x!=su){su=x;cambia(x)}};let coda=[];
 const L=SMISTA.map(x=>linea(x,t0,(t,b)=>dentro(async()=>{const m=await apre(k,t,b);if(!(m.n>u))return;u=m.n;ult=Date.now();dice(true);if(m.m)riceve(m.m)}),()=>manda(null)));
 const invia=o=>{n=Math.max(n+1,Date.now());const q=n;fuori(async()=>{const t=base+'/h',b=await chiudi(k,t,{c,n:q,m:o});L.forEach(l=>l.pub(t,b))})};
 const manda=o=>{if(o){coda.push({o,t:Date.now()});if(coda.length>20)coda.shift()}coda=coda.filter(x=>Date.now()-x.t<15000);if(!L.some(l=>l.vivo))return;while(coda.length)invia(coda.shift().o);if(!o)invia(null)}; /* Fatto toccato mentre si ricollega: non si perde */
 setInterval(()=>{manda(null);if(ult&&Date.now()-ult>13000)dice(false)},4000);
 return{manda,rete:()=>L.some(l=>l.vivo),torna(){L.forEach(l=>l.torna());manda(null)}}};
return{nuovo,bello,leggi,ospita,entra}})();
