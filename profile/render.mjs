// Generate the GitHub profile's self-contained, animated SVGs and README.
// Run from the profile repository with: node profile/render.mjs
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import * as icons from 'simple-icons';
import subsetFont from 'subset-font';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);
const config = JSON.parse(await fs.readFile('profile/config.json', 'utf8'));
const font = await fs.readFile('profile/fonts/JetBrainsMono-Regular.ttf');
const out = 'profile/cards';
await fs.mkdir(out, { recursive: true });

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&apos;'
})[c]);
const safeURL = value => {
  try {
    const u = new URL(String(value));
    return ['https:', 'http:', 'mailto:'].includes(u.protocol) ? u.href : '';
  } catch { return ''; }
};
const number = n => Number.isFinite(+n) && n != null ? Math.max(0, +n) : 0;
const format = n => Math.round(number(n)).toLocaleString('en-US');
const day = 86400000;
const dayTime = s => Date.parse(s + 'T00:00:00Z');
const iso = t => new Date(t).toISOString().slice(0,10);
const hash = s => createHash('sha256').update(String(s)).digest('hex').slice(0,7);
const delay = n => 'style="animation-delay:' + Math.min(2.2,Math.max(0,n)).toFixed(2) + 's"';
const rect = (x,y,w,h,fill,extra='',rx=4) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${esc(fill)}" ${extra}/>`;
const line = (x,y,x2,y2,color,extra='') =>
  `<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="${esc(color)}" ${extra}/>`;
const wrap = (value, limit, max=2) => {
  const words = String(value ?? '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let row = '';
  for (const original of words) {
    let word = original;
    while (word.length > limit) {
      if (row) { lines.push(row); row=''; }
      lines.push(word.slice(0,limit)); word=word.slice(limit);
    }
    if (!word) continue;
    if (row && row.length+word.length+1 > limit) { lines.push(row); row=''; }
    row += (row?' ':'') + word;
  }
  if (row) lines.push(row);
  if (lines.length > max) {
    lines.length = max;
    lines[max-1] = lines[max-1].slice(0,limit-1).trimEnd() + '…';
  }
  return lines;
};

const levels = ['NONE','FIRST_QUARTILE','SECOND_QUARTILE','THIRD_QUARTILE','FOURTH_QUARTILE'];
function sampleData() {
  const until = dayTime('2026-12-20');
  const start = until-364*day;
  const weeks = [];
  let total = 0;
  for (let t=start; t<=until; t+=day) {
    const i = Math.round((t-start)/day);
    if (!weeks.length || new Date(t).getUTCDay()===0) weeks.push({contributionDays:[]});
    const contributionCount = (i%19>=4 && i%19<=12) ? 1+(i*17%8) : 0;
    total += contributionCount;
    weeks.at(-1).contributionDays.push({
      date:iso(t), contributionCount,
      contributionLevel:levels[Math.min(4,Math.ceil(contributionCount/2))]
    });
  }
  return {commits:318,pullRequests:24,issues:12,stars:36,repos:15,followers:18,
    languages:{Java:{size:38,color:'#b07219'},Python:{size:30,color:'#3572A5'},
      C:{size:20,color:'#555555'},HTML:{size:7,color:'#e34c26'},Shell:{size:5,color:'#89e051'}},
    calendar:{totalContributions:total,weeks}};
}
let data, sample = false;
try {
  data = JSON.parse(await fs.readFile('profile/data/github.json','utf8'));
  if (!data.calendar || !Array.isArray(data.calendar.weeks) || !data.languages)
    throw new Error('GitHub data is incomplete.');
  if (data.username && data.username.toLowerCase() !== config.username.toLowerCase())
    throw new Error('GitHub data belongs to a different user.');
} catch (err) {
  if (err.code !== 'ENOENT') throw err;
  data = sampleData(); sample=true;
  console.log('No fetched data found: rendering clearly labeled sample cards.');
}

// 5x7 pixel alphabet; no installed font needed for the pixel name.
const glyphs = {
  A:'01110/10001/10001/11111/10001/10001/10001',B:'11110/10001/10001/11110/10001/10001/11110',
  C:'01111/10000/10000/10000/10000/10000/01111',D:'11110/10001/10001/10001/10001/10001/11110',
  E:'11111/10000/10000/11110/10000/10000/11111',F:'11111/10000/10000/11110/10000/10000/10000',
  G:'01110/10001/10000/10111/10001/10001/01110',H:'10001/10001/10001/11111/10001/10001/10001',
  I:'11111/00100/00100/00100/00100/00100/11111',J:'00111/00010/00010/00010/10010/10010/01100',
  K:'10001/10010/10100/11000/10100/10010/10001',L:'10000/10000/10000/10000/10000/10000/11111',
  M:'10001/11011/10101/10101/10001/10001/10001',N:'10001/11001/10101/10011/10001/10001/10001',
  O:'01110/10001/10001/10001/10001/10001/01110',P:'11110/10001/10001/11110/10000/10000/10000',
  Q:'01110/10001/10001/10001/10101/10010/01101',R:'11110/10001/10001/11110/10100/10010/10001',
  S:'01111/10000/10000/01110/00001/00001/11110',T:'11111/00100/00100/00100/00100/00100/00100',
  U:'10001/10001/10001/10001/10001/10001/01110',V:'10001/10001/10001/10001/10001/01010/00100',
  W:'10001/10001/10001/10101/10101/11011/10001',X:'10001/10001/01010/00100/01010/10001/10001',
  Y:'10001/10001/01010/00100/00100/00100/00100',Z:'11111/00001/00010/00100/01000/10000/11111',
  0:'01110/10001/10011/10101/11001/10001/01110',1:'00100/01100/00100/00100/00100/00100/01110',
  2:'01110/10001/00001/00110/01000/10000/11111',3:'11110/00001/00001/01110/00001/00001/11110',
  4:'00010/00110/01010/10010/11111/00010/00010',5:'11111/10000/10000/11110/00001/00001/11110',
  6:'01110/10000/10000/11110/10001/10001/01110',7:'11111/00001/00010/00100/01000/01000/01000',
  8:'01110/10001/10001/01110/10001/10001/01110',9:'01110/10001/10001/01111/00001/00001/01110',
  '?':'01110/10001/00001/00110/00100/00000/00100',' ':'00000/00000/00000/00000/00000/00000/00000'
};
const styles = `
  .pop { animation: pop 12s ease-in-out infinite both; }
  .base-grid { opacity:.32; animation: baseGrid 12s ease-in-out infinite both; }
  .flip { transform-box:fill-box;transform-origin:center;animation:flip 12s ease-in-out infinite both; }
  .drop { transform-box:fill-box;transform-origin:center;animation:drop 12s ease-in-out infinite both; }
  .branch { stroke-dasharray:900;animation:branch 12s ease-in-out infinite both; }
  .shine { opacity:0;animation:shine 12s linear infinite both; }
  @keyframes pop { 0%,3% {opacity:0} 11%,88% {opacity:1} 96%,100% {opacity:0} }
  @keyframes baseGrid { 0%,7%{opacity:0.70} 24%,86%{opacity:0.32} 96%,100%{opacity:0.70} }
  @keyframes flip { 0%,3%{opacity:0;transform:scaleX(.08)} 12%,88%{opacity:1;transform:scaleX(1)} 96%,100%{opacity:0;transform:scaleX(.08)} }
  @keyframes drop { 0%,3%{opacity:0;transform:translateY(-20px)} 11%,88%{opacity:1;transform:translateY(0)} 96%,100%{opacity:0;transform:translateY(-8px)} }
  @keyframes branch { 0%,3%{stroke-dashoffset:900;opacity:0} 20%,88%{stroke-dashoffset:0;opacity:1} 96%,100%{stroke-dashoffset:900;opacity:0} }
  @keyframes shine { 0%,18%{opacity:0;transform:translateX(0px)} 20%{opacity:.4} 27%{opacity:.4} 30%,100%{opacity:0;transform:translateX(900px)} }
  @media(prefers-reduced-motion:reduce) {
    .pop,.flip,.drop,.branch,.base-grid {animation:none!important;opacity:1!important;transform:none!important;stroke-dashoffset:0!important}
    .base-grid{opacity:.32!important}
    .shine{animation:none!important;opacity:0!important}
  }
`;
const cards = new Map();
let mode, theme, s, chars;
function txt(x,y,value,size=22,color=theme.text,extra='') {
  const v=String(value??'');
  for(const c of v) chars.add(c);
  return `<text x="${x}" y="${y}" fill="${esc(color)}" font-size="${size}" ${extra}>${esc(v)}</text>`;
}
function title(value,x=34,y=51) {
  return txt(x,y,value,27,theme.text,'font-weight="600"');
}
function note(x,y) {
  return sample ? txt(x,y,'Sample data',15,theme.secondary,'text-anchor="end"') : '';
}
function swatch(x,y,i,size=12,extra='') { return rect(x,y,size,size,s[i],extra,2); }
function mix(c1,c2,t) {
  const a=c1.replace('#',''), b=c2.replace('#','');
  return '#'+[0,2,4].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
}
let pixels;
try {
  const photoPath=config.avatar||'profile/avatar.jpg';
  const p=await sharp(photoPath).rotate().resize(40,40,{fit:'cover',position:'attention'})
    .flatten({background:'#ffffff'}).removeAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject:true});
  pixels=Array.from({length:1600},(_,i)=>{
    const [r,g,b]=p.data.subarray(i*p.info.channels,i*p.info.channels+3);
    return {lum:.2126*r+.7152*g+.0722*b,neutral:Math.max(r,g,b)-Math.min(r,g,b)};
  });
} catch(err) {
  if(err.code==='ENOENT' || /Input file is missing/.test(err.message)) {
    console.warn('No avatar found; using a neutral placeholder.');
  } else throw err;
}
const backgroundPixels = new Set();
if (pixels) {
  const stack=[];
  for(let i=0;i<40;i++) stack.push(i,1560+i,i*40,i*40+39);
  while(stack.length) {
    const j=stack.pop(), p=pixels[j];
    if(backgroundPixels.has(j)||!p||p.lum<219||p.neutral>40)continue;
    backgroundPixels.add(j);
    if(j%40>0)stack.push(j-1);
    if(j%40<39)stack.push(j+1);
    if(j>=40)stack.push(j-40);
    if(j<1560)stack.push(j+40);
  }
}
async function card(id,w,h,description,body,{url='',width='100%'}={}) {
  chars=new Set(' 0123456789');
  const markup=body();
  const subset=await subsetFont(font,[...chars].join(''),{targetFormat:'woff2'});
  const fontFace=`@font-face{font-family:ProfileMono;src:url(data:font/woff2;base64,${subset.toString('base64')}) format('woff2');font-weight:400;font-style:normal;}`;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(description)}">
<title>${esc(description)}</title>
<style>${fontFace}text{font-family:ProfileMono,'JetBrains Mono',monospace;}${styles}</style>
${rect(1,1,w-2,h-2,theme.background,`stroke="${theme.border}" stroke-width="2"`,18)}
${markup}
</svg>\n`;
  await fs.writeFile(path.join(out,`${id}-${mode}.svg`),svg);
  cards.set(id,{id,w,h,description,url:safeURL(url),width});
}
function logo(tool,x,y,size) {
  const aliases={'c++':'siCplusplus','c#':'siCsharp','javascript':'siJavascript','typescript':'siTypescript',
    'node.js':'siNodedotjs','nodejs':'siNodedotjs','vs code':'siVisualstudiocode','visual studio code':'siVisualstudiocode',
    'tailwind css':'siTailwindcss','html':'siHtml5','css':'siCss','github actions':'siGithubactions'};
  const key=aliases[tool.toLowerCase()]||'si'+tool.replace(/[^a-z0-9]/gi,'').toLowerCase();
  const found=Object.entries(icons).find(([k])=>k.toLowerCase()===key.toLowerCase())?.[1];
  if(found?.path) return `<g transform="translate(${x} ${y}) scale(${size/24})"><path fill="${s[4]}" d="${esc(found.path)}"/></g>`;
  const java=tool.toLowerCase()==='java';
  const d=java?'M4 11h13v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6z M17 12h2a3 3 0 0 1 0 6h-2 M8 8c-4-3 5-3 3-7 M13 8c-2-2 4-3 4-5':
    'M8 6l-6 6 6 6 M16 6l6 6-6 6 M14 3L10 21';
  return `<g transform="translate(${x} ${y}) scale(${size/24})"><path d="${d}" stroke="${s[4]}" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`;
}

function header() {
  let a='';
  const shades=Array.from({length:7},(_,i)=>{
    const p=1+i/2;return mix(s[Math.floor(p)],s[Math.min(4,Math.ceil(p))],p%1);
  });
  for(let y=0;y<40;y++)for(let x=0;x<40;x++) {
    const i=y*40+x, p=pixels?.[i];
    const placeholder=!pixels&&(((x-19.5)**2+(y-12.5)**2<80)||((x-19.5)**2/160+(y-33)**2/130<1));
    const empty=pixels?backgroundPixels.has(i):!placeholder;
    const v=p?Math.round(Math.min(1,Math.max(0,(p.lum-20)/210))*6):4;
    const col=empty?s[0]:shades[mode==='dark'?v:6-v];
    a+=rect(36+x*8.6,36+y*8.6,7.5,7.5,s[0],'',1.5);
    if(!empty)a+=rect(36+x*8.6,36+y*8.6,7.5,7.5,col,`class="pop" ${delay((x+y)*.018)}`,1.5);
  }
  const name=Array.from(String(config.name||config.username).toUpperCase()).slice(0,8);
  const cols=Math.max(5,name.length*6-1), pitch=Math.min(20,Math.floor(788/cols));
  const x0=450, y0=102, q=pitch-2;
  let base='', active='', clip='';
  for(let r=0;r<7;r++)for(let col=0;col<cols;col++) {
    const x=x0+col*pitch,y=y0+r*pitch;
    const rand=(col*31+r*17+col*r*7+8)%19;
    base+=rect(x,y,q,q,s[rand<12?0:rand<16?1:rand<18?2:3],'',2.2);
    if(col%6===5)continue;
    const g=(glyphs[name[Math.floor(col/6)]]||glyphs['?']).split('/');
    if(g[r][col%6]==='1') {
      active+=rect(x,y,q,q,s[4],`class="pop" ${delay(col*.032+r*.014)}`,2.2);
      clip+=rect(x,y,q,q,'white','',2.2);
    }
  }
  const subY=y0+7*pitch+40;
  return a+txt(450,67,'@'+config.username,21,theme.secondary)+
    `<g class="base-grid">${base}</g>`+active+
    `<defs><clipPath id="name-shape">${clip}</clipPath><linearGradient id="light-sweep"><stop stop-color="white" stop-opacity="0"/><stop offset=".5" stop-color="white" stop-opacity=".8"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient></defs><g clip-path="url(#name-shape)">${rect(x0-110,y0,100,7*pitch,'url(#light-sweep)','class="shine"',0)}</g>`+
    wrap(config.role,58,2).map((v,i)=>txt(450,subY+i*29,v,23,theme.text)).join('')+
    txt(450,subY+72,config.location||'',19,theme.secondary);
}
function getAbout() {
  const list=Array.isArray(config.about)?config.about.filter(Boolean):[];
  if(list.length) return list.slice(0,8).map(e=>typeof e==='string'?{message:e}:{message:e.message||e.text||'',date:e.date||''});
  return [{message:config.role||'GitHub profile'},{message:'Based in '+(config.location||'')},{message:'Working with '+(config.stack||[]).join(', ')}];
}
function aboutHeight() {return 88+getAbout().length*72+24;}
function about() {
  const entries=getAbout();
  let a=title('git log --graph --oneline');
  a+=line(53,95,53,95+(entries.length-1)*72,s[3],'stroke-width="3" class="branch"');
  entries.forEach((e,i)=>{
    const y=95+i*72, message=String(e.message);
    a+=`<g class="pop" ${delay(i*.22)}>`+
      rect(43,y-10,20,20,s[4],'',4)+txt(82,y+6,hash(message),18,s[4])+
      wrap(message,71,2).map((v,j)=>txt(188,y+6+j*23,v,20,theme.text)).join('')+
      (i===0?txt(188,y+50,'(HEAD → main)',14,s[3]):'')+
      (e.date?txt(1238,y+6,e.date,15,theme.secondary,'text-anchor="end"'):'')+'</g>';
  });
  return a;
}
const stack=Array.isArray(config.stack)?config.stack.slice(0,16).map(String):[];
function stackHeight(){return 84+Math.max(1,Math.ceil(stack.length/8))*151+21;}
function stackCard() {
  let a=title('Tech stack');
  if(!stack.length)return a+txt(34,116,'No tools configured',20,theme.secondary);
  stack.forEach((name,i)=>{
    const x=34+i%8*151,y=78+Math.floor(i/8)*151;
    a+=rect(x,y,138,136,s[0],`stroke="${theme.border}"`,12)+
      `<g class="flip" ${delay(i*.12)}>`+
      logo(name,x+45,y+20,48)+
      wrap(name,15,2).map((v,j)=>txt(x+69,y+96+j*21,v,16,theme.text,'text-anchor="middle"')).join('')+'</g>';
  });
  return a;
}
const statValues=()=>[['Commits',data.commits],['PRs',data.pullRequests],['Issues',data.issues],['Stars',data.stars],['Repos',data.repos]];
function stats() {
  let a=title('GitHub stats')+note(597,49);
  const vals=statValues(), max=Math.max(1,...vals.map(v=>number(v[1])));
  vals.forEach(([label,value],i)=>{
    const x=43+i*112,n=number(value);
    const blocks=n>0?Math.max(1,Math.round(10*Math.log1p(n)/Math.log1p(max))):0;
    for(let j=0;j<10;j++){
      const y=305-j*19;
      a+=rect(x,y,93,15,s[0],'',3);
      if(j<blocks)a+=rect(x,y,93,15,s[Math.min(4,1+Math.floor(j/3))],`class="drop" ${delay(i*.13+j*.105)}`,3);
    }
    a+=txt(x+46.5,blocks?305-(blocks-1)*19-14:288,format(value),23,theme.text,'text-anchor="middle"')+
      txt(x+46.5,354,label,16,theme.secondary,'text-anchor="middle"');
  });
  return a+txt(34,394,'Commits: past year · log scale',15,theme.secondary);
}
function languages() {
  let a=title('Languages')+note(597,49);
  let list=Object.entries(data.languages||{}).filter(([,v])=>number(v?.size)>0)
    .map(([name,v])=>({name,size:number(v.size),color:v.color})).sort((a,b)=>b.size-a.size||a.name.localeCompare(b.name));
  if(list.length>7) {
    const extra=list.slice(6);
    list=[...list.slice(0,6),{name:'Other',size:extra.reduce((sum,i)=>sum+i.size,0),color:theme.secondary}];
  }
  const sum=list.reduce((v,e)=>v+e.size,0);
  if(sum>0) {
    for(const e of list){e.exact=e.size/sum*100;e.pct=Math.floor(e.exact);}
    const left=100-list.reduce((v,e)=>v+e.pct,0);
    [...list].sort((a,b)=>(b.exact-b.pct)-(a.exact-a.pct)).slice(0,left).forEach(e=>e.pct++);
  }
  for(let i=0;i<100;i++)a+=rect(34+i%10*25,85+Math.floor(i/10)*25,20,20,s[0],'',3);
  let n=0;
  list.forEach((e,i)=>{
    const col=/^#[0-9a-f]{6}$/i.test(e.color||'')?e.color:s[3];
    for(let j=0;j<e.pct;j++,n++)a+=rect(34+n%10*25,85+Math.floor(n/10)*25,20,20,col,`class="pop" ${delay(n*.015)}`,3);
    const y=100+i*38;
    a+=rect(312,y-11,15,15,col,'',3)+
      txt(338,y+3,wrap(e.name,16,1)[0]||'Other',17,theme.text)+
      txt(594,y+3,e.pct+'%',17,theme.secondary,'text-anchor="end"');
  });
  if(!list.length)a+=txt(312,103,'No language data',18,theme.secondary);
  return a+txt(34,394,'1 square = 1% of public repository code',15,theme.secondary);
}
function streaks(calendar) {
  const days=calendar.weeks.flatMap(w=>w.contributionDays||[]).sort((a,b)=>a.date.localeCompare(b.date));
  let run=[], longest=[];
  let prev=null;
  for(const d of days) {
    if(number(d.contributionCount)>0) {
      if(prev===null||dayTime(d.date)-prev!==day)run=[];
      run.push(d.date); if(run.length>longest.length)longest=[...run];
      prev=dayTime(d.date);
    } else {run=[];prev=null;}
  }
  let end=days.length-1;
  if(end>=0&&number(days[end].contributionCount)===0)end--;
  const current=[];
  for(let i=end;i>=0;i--){
    const d=days[i];
    if(!number(d.contributionCount)||(current.length&&dayTime(current[0])-dayTime(d.date)!==day))break;
    current.unshift(d.date);
  }
  return {longest,current};
}
const streak=streaks(data.calendar);
function streakCard() {
  let a=title('Contribution streak')+note(1241,50);
  const weeks=data.calendar.weeks, p=Math.min(15.5,840/Math.max(1,weeks.length));
  const highlight=new Map(streak.longest.map((d,i)=>[d,i]));
  const month='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  let lastMonth=-1,lastMonthX=-999;
  ['Sun','Tue','Thu','Sat'].forEach((v,i)=>txt(30,128+i*2*p,v,12,theme.secondary));
  weeks.forEach((w,i)=>{
    const x=76+i*p;
    for(const d of w.contributionDays||[]) {
      const date=new Date(dayTime(d.date)),y=115+date.getUTCDay()*p;
      const m=date.getUTCMonth();
      if(m!==lastMonth&&x-lastMonthX>39) {
        a+=txt(x,101,month[m],12,theme.secondary);
        lastMonth=m;lastMonthX=x;
      }
      const n=number(d.contributionCount);
      let level=levels.indexOf(d.contributionLevel);if(level<0)level=n?Math.min(4,n):0;
      a+=rect(x,y,p-2.6,p-2.6,s[0],'',2);
      if(n)a+=rect(x,y,p-2.6,p-2.6,s[level],`class="pop" ${delay(i*.026)}`,2);
      if(highlight.has(d.date))a+=rect(x,y,p-2.6,p-2.6,s[4],
        `class="pop" ${delay(.55+highlight.get(d.date)*1.65/Math.max(1,streak.longest.length))} stroke="${mode==='dark'?'#d1fae5':'#14532d'}" stroke-width=".65"`,2);
    }
  });
  a+=line(928,78,928,289,theme.border,'stroke-width="2"');
  const period=arr=>arr.length?arr[0]+' – '+arr.at(-1):'No active streak';
  a+=txt(952,106,format(data.calendar.totalContributions),30,s[4])+
    txt(952,129,'Total contributions',17,theme.secondary)+
    txt(952,171,streak.current.length+' days',27,theme.text)+
    txt(952,193,'Current streak',16,theme.secondary)+
    txt(952,214,period(streak.current),12,theme.secondary)+
    txt(952,251,streak.longest.length+' days',27,s[4])+
    txt(952,272,'Longest streak',16,theme.secondary)+
    txt(952,292,period(streak.longest),12,theme.secondary);
  a+=txt(76,253,'Less',13,theme.secondary);
  for(let i=0;i<5;i++)a+=swatch(119+i*16,242,i,12);
  a+=txt(207,253,'More',13,theme.secondary)+
    rect(300,242,12,12,s[4],`stroke="${mode==='dark'?'#d1fae5':'#14532d'}" stroke-width=".65"`,2)+
    txt(320,253,'Longest streak',14,theme.secondary);
  return a;
}
const projects=(Array.isArray(config.projects)?config.projects:[])
  .filter(p=>p&&typeof p==='object'&&p.name&&safeURL(p.url||p.link)).slice(0,4);
function projectHeading(){return title('Selected projects')+txt(1240,50,projects.length+' repositories',17,theme.secondary,'text-anchor="end"');}
function project(p){
  let a=rect(30,32,13,13,s[4],'',2)+txt(54,47,wrap(p.name,38,1)[0],24,theme.text,'font-weight="600"');
  a+=wrap(p.description||p.summary||'',47,2).map((v,i)=>txt(30,83+i*24,v,19,theme.secondary)).join('');
  const lang=p.language||p.mainLanguage||p.main_language||'';
  const raw=data.languages?.[lang]?.color;
  if(lang) a+=`<circle cx="36" cy="138" r="6" fill="${/^#[0-9a-f]{6}$/i.test(raw||'')?raw:s[4]}"/>`+txt(51,143,lang,17,theme.text);
  let x=30;
  (Array.isArray(p.tags)?p.tags:[]).slice(0,3).forEach((t,i)=>{
    const v=wrap(t,18,1)[0]||'',w=Math.max(38,v.length*9+24);
    if(x+w>600)return;
    a+=`<g class="pop" ${delay(.2+i*.18)}>`+rect(x,160,w,28,s[0],`stroke="${theme.border}"`,6)+txt(x+12,179,v,14,theme.secondary)+'</g>';
    x+=w+9;
  });
  return a;
}
const socialNames={instagram:'Instagram',github:'GitHub',linkedin:'LinkedIn',email:'Email'};
const social=Object.entries(config.links||{}).filter(([k,v])=>socialNames[k]&&v)
  .map(([key,v])=>({key,name:socialNames[key],url:safeURL(key==='email'&&!String(v).startsWith('mailto:')?'mailto:'+v:v)})).filter(v=>v.url);
function socialCard(l) {
  return `<g class="flip" ${delay(.15)}>`+
    logo(l.key,25,27,40)+txt(82,56,l.name,24,theme.text,'font-weight="600"')+
    txt(273,57,'↗',22,s[4],'text-anchor="end"')+'</g>';
}
function footer() {
  let a=txt(35,51,'$ git push origin main',24,theme.text);
  const count=50;
  for(let i=0;i<count;i++){
    const x=35+i*22;
    a+=rect(x,70,17,17,s[0],'',3)+rect(x,70,17,17,s[4],`class="pop" ${delay(i*.047)}`,3);
  }
  a+=`<g class="pop" ${delay(2.1)}>`+txt(35,123,'Everything up-to-date',22,s[4])+
    txt(1240,88,'100%',20,s[4],'text-anchor="end"')+'</g>';
  return a;
}

for(mode of ['dark','light']){
  theme=config.theme?.[mode];
  if(!theme||!Array.isArray(theme.squares)||theme.squares.length!==5||
    [theme.background,theme.border,theme.text,theme.secondary,...theme.squares].some(v=>!/^#[a-f0-9]{6}$/i.test(v||'')))
    throw new Error('Missing or invalid '+mode+' theme in profile/config.json');
  s=theme.squares;
  await card('header',1280,420,`${config.name} • ${config.role} • ${config.location}`,header);
  await card('about',1280,aboutHeight(),'About me as a Git log',about);
  await card('stack',1280,stackHeight(),'Technology stack: '+stack.join(', '),stackCard);
  await card('stats',630,420,`GitHub statistics${sample?' (sample data)':''}: ${statValues().map(([l,n])=>l+' '+format(n)).join(', ')}`,stats,{width:'49%'});
  await card('languages',630,420,`Code languages${sample?' (sample data)':''}`,languages,{width:'49%'});
  await card('streak',1280,315,`Contribution calendar and streak${sample?' (sample data)':''}`,streakCard);
  if(projects.length){
    await card('projects-heading',1280,79,'Selected projects',projectHeading);
    for(let i=0;i<projects.length;i++)await card('project-'+(i+1),630,210,projects[i].name,()=>project(projects[i]),{width:'49%',url:projects[i].url||projects[i].link});
  }
  for(const l of social)await card('link-'+l.key,300,94,l.name,()=>socialCard(l),{width:'23%',url:l.url});
  await card('footer',1280,150,'git push origin main — Everything up-to-date',footer);
}
const activeNames = new Set([...cards.keys()].flatMap(id=>['dark','light'].map(m=>id+'-'+m+'.svg')));
for(const name of await fs.readdir(out)) {
  if(/^(header|about|stack|stats|languages|streak|projects-heading|project-[1-4]|link-(github|linkedin|instagram|email)|footer)-(dark|light)\.svg$/.test(name)&&!activeNames.has(name))
    await fs.unlink(path.join(out,name));
}
const groups=[['header'],['about'],['stack'],['stats','languages'],['streak']];
if(projects.length){
  groups.push(['projects-heading']);
  for(let i=0;i<projects.length;i+=2)groups.push(Array.from({length:Math.min(2,projects.length-i)},(_,j)=>'project-'+(i+j+1)));
}
if(social.length)groups.push(social.map(l=>'link-'+l.key));
groups.push(['footer']);

function picture(id,prefix='profile/cards/') {
  const c=cards.get(id);
  const el=`<picture><source media="(prefers-color-scheme: dark)" srcset="${prefix}${id}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="${prefix}${id}-light.svg"><img alt="${esc(c.description)}" src="${prefix}${id}-light.svg" width="${c.width}"></picture>`;
  return c.url?`<a href="${esc(c.url)}">${el}</a>`:el;
}
const readme='<!-- Generated by profile/render.mjs; edit profile/config.json instead. -->\n\n'+
  groups.map(group=>'<p align="center">\n  '+group.map(id=>picture(id)).join('\n  ')+'\n</p>').join('\n\n')+'\n';
const koiBlock = `
<h2 align="center">My GitHub Koi</h2>

<p align="center">
  <img src="koi/koi.gif" width="256" alt="My GitHub Koi"/>
</p>
`;

const footerBlock =
  '<p align="center">\n  ' +
  picture('footer') +
  '\n</p>';

await fs.writeFile(
  'README.md',
  readme.replace(footerBlock, koiBlock + '\n' + footerBlock)
);
function previewGroup(group,m){
  return '<div class="card-row">'+group.map(id=>{
    const c=cards.get(id), image=`<img loading="eager" src="cards/${id}-${m}.svg" alt="${esc(c.description)}" style="width:100%;display:block">`;
    return `<div style="width:${c.width}">${c.url?`<a href="${esc(c.url)}">${image}</a>`:image}</div>`;
  }).join('')+'</div>';
}
const preview=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Profile preview — ${esc(config.username)}</title><style>
*{box-sizing:border-box}body{margin:0;background:#20252c;color:#fff;font:16px system-ui}.intro{padding:24px;max-width:1000px;margin:auto}.panes{display:flex;flex-wrap:wrap;justify-content:center;gap:24px;padding:0 16px 28px}.pane{width:min(890px,100%);border:1px solid #30363d;border-radius:12px;padding:20px}.pane h2{margin:0 0 18px;font-size:19px}.dark{background:#0d1117;color:#e6edf3}.light{background:#fff;color:#24292f}.card-row{display:flex;align-items:flex-start;justify-content:center;gap:1%;margin-bottom:12px}.card-row:last-child{margin-bottom:0}a:focus-visible{outline:3px solid #388bfd}
</style></head><body><div class="intro"><h1>${esc(config.username)} — README preview</h1><p>Both GitHub themes at approximately README width. Animations repeat every 12 seconds.</p></div><main class="panes">${['dark','light'].map(m=>`<section class="pane ${m}"><h2>${m==='dark'?'Dark mode':'Light mode'}</h2>${groups.map(g=>previewGroup(g,m)).join('')}</section>`).join('')}</main></body></html>`;
await fs.writeFile('profile/preview.html',preview);
console.log(`Rendered ${cards.size*2} SVGs in profile/cards/.`);
console.log('README.md and profile/preview.html updated.');
if(!projects.length)console.log('No project cards yet: add projects in profile/config.json when ready.');
console.log('Preview: xdg-open profile/preview.html');
