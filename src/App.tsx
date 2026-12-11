import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { configured, supabase } from './lib/supabase';
import { LangCtx, useI18n, type Lang } from './lib/i18n';
import { eventStart, type GoogleEvent } from './lib/googleCalendar';
import { useEvents } from './lib/useEvents';
import { getConfiguredProviders } from './lib/api';
import { iso } from './lib/date';
import ReactorCore from './components/ReactorCore';
import StatusPill from './components/StatusPill';
import GlassCard from './components/GlassCard';
import ChatPanel from './components/ChatPanel';
import MissionList, { type Mission } from './components/MissionList';
import CalendarCard from './components/CalendarCard';
import LanguageLab from './components/LanguageLab';
import FocusCard from './components/FocusCard';
import DeviceBatteryCard from './components/DeviceBatteryCard';
import PasswordForm from './components/PasswordForm';
import Dock from './components/Dock';

function LangBar({ signOut, managePassword }: { signOut?: boolean; managePassword?: () => void }) {
  const { t, lang, setLang } = useI18n();
  return (
    <div className="langbar">
      <select aria-label="Language" value={lang} onChange={e => setLang(e.target.value as Lang)}>
        <option value="en">English</option><option value="es">Español</option><option value="fr">Français</option>
      </select>
      {managePassword && <button onClick={managePassword}>{t('passwordSettings')}</button>}
      {signOut && <button onClick={() => void supabase.auth.signOut()}>{t('signout')}</button>}
    </div>
  );
}

function SignIn() {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'password' | 'link' | 'recovery'>('password');
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState('');
  const [sending, setSending] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    setErr('');
    try {
      const address = email.trim();
      const { error } = mode === 'password'
        ? await supabase.auth.signInWithPassword({ email: address, password })
        : mode === 'recovery'
          ? await supabase.auth.resetPasswordForEmail(address, { redirectTo: window.location.origin })
          : await supabase.auth.signInWithOtp({
            email: address, options: { emailRedirectTo: window.location.origin, shouldCreateUser: false },
          });
      if (error?.code === 'over_email_send_rate_limit') setErr(t('emailRateLimit'));
      else if (error?.code === 'invalid_credentials') setErr(t('passwordInvalid'));
      else if (error) setErr(t('errGeneric'));
      else if (mode !== 'password') setSent(true);
    } catch {
      setErr(t('errGeneric'));
    } finally {
      setSending(false);
    }
  };
  const changeMode = (next: typeof mode) => {
    setMode(next);
    setPassword('');
    setErr('');
    setSent(false);
  };
  return (
    <main>
      <LangBar />
      <section className="hero hero--sign-in"><ReactorCore /><h1 className="big small">JARVIS OS</h1></section>
      <GlassCard title={t('signIn')}>
        {!configured ? <p className="empty">{t('setup')}</p> : <>
          {sent ? <p role="status">{t(mode === 'recovery' ? 'passwordResetSent' : 'check')}</p> : (
            <form className="bar" onSubmit={e => void submit(e)}>
              <input type="email" required autoComplete="username" value={email} placeholder={t('email')}
                aria-label={t('email')} onChange={e => setEmail(e.target.value)} />
              {mode === 'password' && <input type="password" required autoComplete="current-password"
                value={password} placeholder={t('password')} aria-label={t('password')}
                onChange={e => setPassword(e.target.value)} />}
              <button className="go" type="submit" disabled={sending}>
                {t(mode === 'password' ? 'passwordSignIn' : mode === 'recovery' ? 'passwordSendReset' : 'magic')}
              </button>
            </form>
          )}
          <div className="bar">
            {mode !== 'password' && <button type="button" disabled={sending} onClick={() => changeMode('password')}>{t('passwordSignIn')}</button>}
            {mode !== 'link' && <button type="button" disabled={sending} onClick={() => changeMode('link')}>{t('passwordUseLink')}</button>}
            {mode !== 'recovery' && <button type="button" disabled={sending} onClick={() => changeMode('recovery')}>{t('passwordForgot')}</button>}
          </div>
        </>}
        {err && <p role="alert" className="empty">{err}</p>}
      </GlassCard>
    </main>
  );
}


function YouTubeDeck({onLoad}:{onLoad:()=>void}){
 const [link,L]=useState(''),[embed,B]=useState(''),[err,E]=useState('');
 const load=()=>{try{const u=new URL(link.trim());const h=u.hostname.toLowerCase();if(u.protocol!=='https:'||!['youtube.com','www.youtube.com','music.youtube.com','m.youtube.com','youtu.be'].includes(h))throw Error();const v=h==='youtu.be'?u.pathname.slice(1):u.searchParams.get('v')||u.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)$/)?.[1];const list=u.searchParams.get('list');const validV=v&&/^[\w-]{11}$/.test(v);const validL=list&&/^[\w-]{1,150}$/.test(list);if(!validV&&!validL)throw Error();B('https://www.youtube-nocookie.com/embed/'+(validV?v:'videoseries')+'?'+(validL?'list='+encodeURIComponent(list!)+'&':'')+'playsinline=1&autoplay=1&rel=0');E('');onLoad();}catch{E('Pega un enlace HTTPS válido de una canción o playlist de YouTube o YouTube Music.');}};
 return <section className="youtube-deck"><h3>YouTube · ARC Streaming</h3><form className="bar" onSubmit={e=>{e.preventDefault();load();}}><input aria-label="YouTube link" placeholder="Pega el enlace de canción o playlist" value={link} onChange={e=>L(e.target.value)}/><button className="go">Reproducir</button></form>{err&&<p role="alert">{err}</p>}{embed&&<><iframe title="YouTube music player" src={embed} style={{width:'100%',aspectRatio:'16 / 9',border:0,borderRadius:16,marginTop:12}} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/><button onClick={()=>B('')}>Cerrar reproductor</button></>}<p className="mute">Reproductor oficial de YouTube. Algunos videos no permiten reproducción integrada. Premium y reproducción en segundo plano no garantizados.</p></section>;
}
function MusicCenter() {
 const {lang}=useI18n();
 const tr=(es:string,en:string,fr:string)=>lang==='es'?es:lang==='fr'?fr:en;
 const [queue, setQueue]=useState<{name:string;url:string}[]>([]);
 const [track,setTrack]=useState(0);
 const [repeat,setRepeat]=useState(false);
 const [q,Q]=useState(''),[url,U]=useState(''),[src,S]=useState(''),[playing,P]=useState(false),[error,E]=useState('');
 const [seconds,T]=useState(1500),[end,D]=useState<number|null>(null);
 useEffect(()=>{if(end===null)return;const tick=()=>{const n=Math.max(0,Math.ceil((end-Date.now())/1000));T(n);if(!n)D(null);};tick();const id=window.setInterval(tick,250);return()=>window.clearInterval(id);},[end]);
 useEffect(()=>()=>{queue.forEach(x=>{if(x.url.startsWith('blob:'))URL.revokeObjectURL(x.url);});},[queue]);
 const load=(s:string)=>{P(false);E('');S(s);};
 const changeTrack=(n:number)=>{if(!queue.length)return;const i=(n+queue.length)%queue.length;setTrack(i);load(queue[i].url);};
 const search=encodeURIComponent(q.trim()||'focus music');
 return <GlassCard id="music" title="JARVIS · ARC AUDIO" wide>
 <div style={{display:'grid',gap:16,padding:8}}>
 <div style={{display:'flex',alignItems:'center',gap:16,flexWrap:'wrap'}}><div style={{width:80,height:80,borderRadius:20,background:'radial-gradient(circle,#176581,#081521 75%)',border:'1px solid #3aa9ce',display:'grid',placeItems:'center',fontSize:36}}>♫</div><div style={{flex:1}}><small style={{letterSpacing:3,color:'#69c9e9'}}>ARC AUDIO</small><h3>{tr('Tu espacio sonoro','Your sound space','Votre espace sonore')}</h3><small>{playing?'PLAYING':'STANDBY'}</small></div><div aria-hidden="true" style={{display:'flex',alignItems:'center',gap:4,height:44}}>{[12,28,18,38,24,42,15,32,20].map((h,i)=><span key={i} style={{width:4,height:playing?h:5,background:'#64d8ff',borderRadius:4}}/>)}</div></div>
 <input aria-label="Music search" placeholder={tr('Artista, álbum o canción','Artist, album or track','Artiste, album ou titre')} value={q} onChange={e=>Q(e.target.value)}/>
 <div className="bar" style={{flexWrap:'wrap'}}>{[['Qobuz','https://play.qobuz.com/search/'+search],['Apple Music','https://music.apple.com/mx/search?term='+search],['Spotify','https://open.spotify.com/search/'+search],['YouTube Music','https://music.youtube.com/search?q='+search]].map(([name,href])=><a key={name} href={href} target="_blank" rel="noopener noreferrer" style={{padding:'10px 14px',border:'1px solid #39738b',borderRadius:12,color:'inherit',textDecoration:'none'}}>{name} ↗</a>)}</div>
 <div className="bar" style={{flexWrap:'wrap'}}>{['Focus','90s','Rock','Regional mexicano','Jazz'].map(x=><button key={x} onClick={()=>Q(x)}>{x}</button>)}</div>
 <YouTubeDeck onLoad={()=>{S('');P(false);}} />
 <label>{tr('Archivo de audio local','Local audio file','Fichier audio local')} <input type="file" multiple accept="audio/*" onChange={e=>{const files=Array.from(e.target.files||[]).map(f=>({name:f.name,url:URL.createObjectURL(f)}));if(files.length){setQueue(files);setTrack(0);load(files[0].url);}}}/></label>
 <form className="bar" onSubmit={e=>{e.preventDefault();try{const u=new URL(url);if(u.protocol!=='https:')throw Error();setQueue([{name:u.hostname,url:u.href}]);setTrack(0);load(u.href);}catch{E('HTTPS audio URL required');}}}><input aria-label="Audio URL" placeholder="https://… (MP3 / radio)" value={url} onChange={e=>U(e.target.value)}/><button type="submit">{tr('Cargar','Load','Charger')}</button></form>
 {queue.length>0&&<><h3>{queue[track]?.name}</h3><div className="bar"><button onClick={()=>changeTrack(track-1)}>‹ Previous</button><button onClick={()=>changeTrack(track+1)}>Next ›</button><button aria-pressed={repeat} onClick={()=>setRepeat(!repeat)}>Repeat {repeat?'ON':'OFF'}</button></div><ol>{queue.map((x,i)=><li key={x.url}><button aria-current={i===track} onClick={()=>changeTrack(i)}>{x.name}</button></li>)}</ol></>}
 {src&&<audio key={src} controls loop={repeat} preload="none" src={src} style={{width:'100%'}} onPlay={()=>P(true)} onPause={()=>P(false)} onEnded={()=>{P(false);if(track+1<queue.length)changeTrack(track+1);}} onError={()=>{P(false);E(tr('Audio no disponible','Audio unavailable','Audio indisponible'));}}/>}
 {error&&<p role="alert">{error}</p>}
 <small>{tr('Las plataformas se abren externamente. Los archivos y radios compatibles se reproducen aquí.','Platforms open externally. Compatible files and streams play here.','Les plateformes ouvrent séparément. Les fichiers et flux compatibles sont lus ici.')}</small>
 <div style={{borderTop:'1px solid #39738b',paddingTop:16,display:'flex',alignItems:'center',gap:12,flexWrap:'wrap'}}><div style={{flex:1}}><small>FOCUS SESSION</small><div style={{fontSize:32,fontVariantNumeric:'tabular-nums'}}>{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}</div></div>{[25,50].map(m=><button key={m} onClick={()=>{D(null);T(m*60);}}>{m} min</button>)}<button className="go" onClick={()=>{if(end!==null){T(Math.max(0,Math.ceil((end-Date.now())/1000)));D(null);}else D(Date.now()+(seconds||1500)*1000);}}>{end!==null?tr('Pausa','Pause','Pause'):tr('Iniciar','Start','Démarrer')}</button></div>
 </div></GlassCard>;
}


function Operations({events,missions,userId}:{events:import('./lib/useEvents').EventRow[];missions:Mission[];userId:string}) {
 const {locale}=useI18n();
 const key='jarvis-ops-'+userId;
 const [notes,N]=useState(()=>localStorage.getItem(key)||'');
 const [accent,A]=useState(()=>localStorage.getItem(key+'-accent')||'#64d8ff');
 const [saved,V]=useState(false);
 const today=iso(new Date());
 const upcoming=events.filter(e=>e.day>=today).slice(0,10);
 const done=missions.filter(m=>m.done).length;
 const brief=()=>{if(!('speechSynthesis' in window))return;const u=new SpeechSynthesisUtterance(upcoming.map(e=>e.day+' '+e.time+' '+e.title).join('. ')||'No upcoming events');u.lang=locale;window.speechSynthesis.cancel();window.speechSynthesis.speak(u);};
 return <GlassCard id="operations" title="ARC · OPERATIONS" wide>
 <div style={{display:'grid',gap:16,borderTop:'2px solid '+accent,paddingTop:16}}>
 <div style={{display:'flex',gap:24,flexWrap:'wrap'}}><div><small>AGENDA TODAY</small><h2>{events.filter(e=>e.day===today).length}</h2></div><div><small>MISSIONS COMPLETE</small><h2>{done}/{missions.length}</h2></div><div><small>COMPLETION</small><h2>{missions.length?Math.round(done/missions.length*100):0}%</h2></div></div>
 <progress value={done} max={missions.length||1} style={{width:'100%',accentColor:accent}}/>
 <h3>Upcoming agenda</h3>{upcoming.length?<ul>{upcoming.map(e=><li key={e.id}><span>{e.day} · {e.time||'All day'} · {e.title}</span></li>)}</ul>:<p>No upcoming events loaded.</p>}
 <div className="bar"><button onClick={brief} disabled={!('speechSynthesis' in window)}>Read briefing</button><button onClick={()=>window.speechSynthesis?.cancel()}>Stop voice</button></div>
 <h3>Personal notes · local device</h3><textarea aria-label="Personal notes" rows={5} value={notes} onChange={e=>{N(e.target.value);V(false);}}/><button onClick={()=>{localStorage.setItem(key,notes);V(true);}}>{saved?'Saved':'Save notes'}</button>
 <label>ARC accent <input type="color" value={accent} onChange={e=>{A(e.target.value);localStorage.setItem(key+'-accent',e.target.value);}}/></label>
 <div className="bar" style={{flexWrap:'wrap'}}>{[['Maps','https://maps.google.com'],['Weather','https://www.meteoblue.com'],['Calendar','https://calendar.google.com'],['Qobuz','https://play.qobuz.com']].map(([n,u])=><a key={n} href={u} target="_blank" rel="noopener noreferrer" style={{color:accent,padding:10}}>{n} ↗</a>)}</div>
 </div></GlassCard>;
}

function CommandDeck(){
 const {lang}=useI18n();
 const [open,O]=useState(false),[query,Q]=useState('');
 const [theme,T]=useState(()=>localStorage.getItem('jarvis-theme')||'dark');
 useEffect(()=>{document.documentElement.dataset.theme=theme;localStorage.setItem('jarvis-theme',theme);},[theme]);
 useEffect(()=>{const f=(e:KeyboardEvent)=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();O(v=>!v);}if(e.key==='Escape')O(false);};window.addEventListener('keydown',f);return()=>window.removeEventListener('keydown',f);},[]);
 const items=[['01','JARVIS AI','chat'],['02','Calendar / Agenda','calendar'],['03','ARC Audio','music'],['04','Operations','operations'],['05','Language Lab','learn'],['06','Focus','focus'],['07','TEC HUB / MiTec','tec'],['08','Study Command','study'],['09','Expedition / Travel','travel']];
 return <><div className="command-deck"><div><small>STARK-INSPIRED INTERFACE</small><strong>ARC COMMAND CENTER</strong></div><button onClick={()=>{Q('');O(true);}}>{lang==='es'?'Comandos':'Commands'} · ⌘ K</button><button onClick={()=>T(theme==='dark'?'light':'dark')}>{theme==='dark'?'Light':'Dark'}</button></div>
 {open&&<div className="command-overlay" onClick={()=>O(false)}><section role="dialog" aria-modal="true" aria-label="Command center" className="command-modal" onClick={e=>e.stopPropagation()}><div className="bar"><input autoFocus value={query} onChange={e=>Q(e.target.value)} placeholder={lang==='es'?'Buscar módulo…':'Search modules…'}/><button onClick={()=>O(false)}>×</button></div>{items.filter(x=>x[1].toLowerCase().includes(query.toLowerCase())).map(([n,label,id])=><button key={id} className="command-item" onClick={()=>{O(false);document.getElementById(id)?.scrollIntoView({behavior:'smooth'});}}><small>{n}</small>{label}<span>↗</span></button>)}</section></div>}</>;
}

function TravelDeck({userId}:{userId:string}){
 const key='jarvis-travel-'+userId;
 const [places,P]=useState<{name:string;done:boolean}[]>(()=>{try{const x=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(x)?x:[]}catch{return []}});
 const [place,S]=useState('');
 useEffect(()=>{localStorage.setItem(key,JSON.stringify(places));},[places,key]);
 return <GlassCard id="travel" title="ARC · EXPEDITION" wide><p>Planeación de destinos y rutas.</p><form className="bar" onSubmit={e=>{e.preventDefault();if(place.trim()){P([...places,{name:place.trim(),done:false}]);S('');}}}><input placeholder="Destino o lugar" value={place} onChange={e=>S(e.target.value)}/><button className="go">Agregar destino</button></form><ul>{places.map((p,i)=><li key={i}><input type="checkbox" aria-label={'Visitado '+p.name} checked={p.done} onChange={()=>P(places.map((x,j)=>j===i?{...x,done:!x.done}:x))}/><span>{p.name}</span><a href={'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(p.name)} target="_blank" rel="noopener noreferrer">Ruta ↗</a><button onClick={()=>P(places.filter((_,j)=>i!==j))}>×</button></li>)}</ul><small>{places.filter(p=>p.done).length} / {places.length} visitados · Datos locales</small></GlassCard>;
}
function AcademicPlanner({userId}:{userId:string}){
 const key='jarvis-study-'+userId;
 type Task={id:string;title:string;subject:string;date:string;done:boolean};
 const [tasks,T]=useState<Task[]>(()=>{try{const x=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(x)?x:[]}catch{return []}});
 const [title,A]=useState(''),[subject,B]=useState(''),[date,D]=useState(iso(new Date()));
 const [current,C]=useState(80),[weight,W]=useState(30),[target,G]=useState(95);
 useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(tasks))}catch{}},[tasks,key]);
 const required=(target-current*(1-weight/100))/(weight/100);
 const pending=tasks.filter(t=>!t.done).sort((a,b)=>a.date.localeCompare(b.date));
 const today=iso(new Date());
 return <GlassCard id="study" title="TEC · STUDY COMMAND" wide>
 <div className="tec-stats"><div><small>Pendientes</small><h2>{pending.length}</h2></div><div><small>Vencidos</small><h2>{pending.filter(t=>t.date<today).length}</h2></div><div><small>Completados</small><h2>{tasks.filter(t=>t.done).length}</h2></div></div>
 <form className="bar" onSubmit={e=>{e.preventDefault();if(!title.trim()||!subject.trim()||!date)return;T([...tasks,{id:crypto.randomUUID(),title:title.trim(),subject:subject.trim(),date,done:false}]);A('');}}><input required placeholder="Entrega o examen" value={title} onChange={e=>A(e.target.value)}/><input required placeholder="Materia" value={subject} onChange={e=>B(e.target.value)}/><input required aria-label="Fecha límite" type="date" value={date} onChange={e=>D(e.target.value)}/><button className="go">Agregar</button></form>
 <ul>{[...tasks].sort((a,b)=>Number(a.done)-Number(b.done)||a.date.localeCompare(b.date)).map(t=><li key={t.id} className={t.done?'d':''}><input aria-label={'Completar '+t.title} type="checkbox" checked={t.done} onChange={()=>T(tasks.map(x=>x.id===t.id?{...x,done:!x.done}:x))}/><span>{t.subject} · {t.title}<small style={{display:'block'}}>{t.date}{!t.done&&t.date<today?' · Vencido':''}</small></span><button onClick={()=>T(tasks.filter(x=>x.id!==t.id))}>Eliminar</button></li>)}</ul>
 <h3 style={{marginTop:24}}>Simulador de examen final</h3><div className="tec-stats"><label>Promedio previo<input type="number" min="0" max="100" value={current} onChange={e=>C(Math.max(0,Math.min(100,Number(e.target.value))))}/></label><label>Peso del examen (%)<input type="number" min="1" max="100" value={weight} onChange={e=>W(Math.max(1,Math.min(100,Number(e.target.value))))}/></label><label>Meta final<input type="number" min="0" max="100" value={target} onChange={e=>G(Math.max(0,Math.min(100,Number(e.target.value))))}/></label></div><p>Calificación necesaria: <strong>{Math.max(0,required).toFixed(2)}</strong> / 100 {required>100?'· Meta no alcanzable con este peso':''}</p><small>Modelo ponderado: el promedio previo representa todo lo evaluado antes del examen. Registro local, no sincronizado con Canvas.</small>
 </GlassCard>;
}
function TecHub({userId}:{userId:string}){
 const key='jarvis-tec-'+userId;
 const [courses,C]=useState<{name:string;grade:number;credits:number}[]>(()=>{try{return JSON.parse(localStorage.getItem(key)||'[]')}catch{return []}});
 const [name,N]=useState(''),[grade,G]=useState(''),[credits,W]=useState('1');
 const [goal,S]=useState(()=>Number(localStorage.getItem(key+'-goal')||95));
 useEffect(()=>{localStorage.setItem(key,JSON.stringify(courses));localStorage.setItem(key+'-goal',String(goal));},[courses,goal,key]);
 const weight=courses.reduce((s,c)=>s+c.credits,0);
 const avg=weight?courses.reduce((s,c)=>s+c.grade*c.credits,0)/weight:null;
 return <GlassCard id="tec" title="TEC HUB · ACADEMIC COMMAND" wide>
 <div className="tec-banner"><small>PREPATEC / ACADEMIC SYSTEM</small><h3>Tu centro académico</h3><p>Portales institucionales y seguimiento personal.</p></div>
 <div className="tec-links">{[['MiTec','Portal institucional','https://mitec.itesm.mx/'],['Canvas','Cursos y entregas','https://experiencia21.tec.mx/'],['Outlook','Correo institucional','https://outlook.office.com/mail/'],['Teams','Clases y comunicación','https://teams.microsoft.com/']].map(([n,d,u])=><a key={n} href={u} target="_blank" rel="noopener noreferrer"><strong>{n} ↗</strong><small>{d}</small></a>)}</div>
 <h3>Academic performance</h3><div className="tec-stats"><div><small>Promedio registrado</small><h2>{avg===null?'—':avg.toFixed(2)}</h2></div><div><small>Meta personal</small><input aria-label="Meta de promedio" type="number" min="0" max="100" value={goal} onChange={e=>S(Math.max(0,Math.min(100,Number(e.target.value))))}/></div><div><small>Diferencia a la meta</small><h2>{avg===null?'—':(goal-avg).toFixed(2)}</h2></div></div>
 <form className="bar" onSubmit={e=>{e.preventDefault();if(!name.trim()||grade===''||Number(grade)<0||Number(grade)>100||Number(credits)<=0)return;C([...courses,{name:name.trim(),grade:Number(grade),credits:Number(credits)}]);N('');G('');}}><input required placeholder="Materia" value={name} onChange={e=>N(e.target.value)}/><input required type="number" min="0" max="100" step=".01" placeholder="Calificación" value={grade} onChange={e=>G(e.target.value)}/><input required aria-label="Peso de materia" type="number" min="1" max="100" value={credits} onChange={e=>W(e.target.value)}/><button className="go">Agregar</button></form>
 <ul>{courses.map((c,i)=><li key={i}><span>{c.name} · {c.grade} / 100</span><button onClick={()=>C(courses.filter((_,j)=>i!==j))}>Eliminar</button></li>)}</ul>
 <small>Calificaciones manuales, guardadas en este navegador. No son registros oficiales del Tec. Los portales requieren tu sesión institucional.</small>
 </GlassCard>;
}
function Shell({ userId, managePassword, passwordSaved, passwordForm }: {
  userId: string; managePassword: () => void; passwordSaved: boolean; passwordForm?: JSX.Element;
}) {
  const { t, locale } = useI18n();
  const [now, setNow] = useState(new Date());
  const { events: localEvents, add, remove } = useEvents();
  const [googleEvents, setGoogleEvents] = useState<GoogleEvent[]>([]);
  const events = [...localEvents, ...googleEvents.map(e => ({ id: 'google:' + e.id, ...eventStart(e), title: e.summary || 'Google Calendar', source: 'google' }))].sort((a,b) => (a.day+a.time).localeCompare(b.day+b.time));
  const [missions, setMissions] = useState<Mission[]>([]);
  const [planRequests, setPlanRequests] = useState(0);
  const [providers, setProviders] = useState<string[]>();
  const loadMissions = useCallback(async () => {
    const { data } = await supabase.from('missions').select('id,title,done').order('created_at');
    if (data) setMissions(data);
  }, []);
  useEffect(() => { void loadMissions(); }, [loadMissions]);
  useEffect(() => {
    let active = true;
    void getConfiguredProviders().then(configured => {
      if (active) setProviders(configured);
    }).catch(() => {});
    return () => { active = false; };
  }, []);
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 15000); return () => clearInterval(id); }, []);
  const h = now.getHours();
  const today = iso(now);
  const time = `${String(h).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const nextEvent = events.find(event => event.day > today ||
    (event.day === today && (!event.time || event.time.slice(0, 5) >= time)));
  const pendingMissions = missions.filter(mission => !mission.done);
  const eventDate = nextEvent && new Date(`${nextEvent.day}T${nextEvent.time || '00:00'}`);
  return (
    <>
      <main>
        <LangBar signOut managePassword={managePassword} />
        <CommandDeck />
        {passwordForm}
        {passwordSaved && <p role="status">{t('passwordSaved')}</p>}
        <section className="hero hero--dashboard" id="home">
          <ReactorCore />
          <div className="hero-summary">
            <h1 className="hero-brand">JARVIS OS</h1>
            <div className="big">{now.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}</div>
            <p className="hello">{t(h < 12 ? 'morning' : h < 19 ? 'afternoon' : 'evening')}</p>
            <p className="date">{now.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            <div className="pills">
              {providers && <StatusPill label={t(`models${providers.length}`)} />}
            </div>
            <dl className="arc-brief">
              <div>
                <dt>{t('nextEvent')}</dt>
                <dd>{nextEvent?.title ?? t('noNextEvent')}</dd>
                {eventDate && <dd className="mute">{eventDate.toLocaleString(locale, {
                  weekday: 'short', day: 'numeric', month: 'short',
                  ...(nextEvent?.time && { hour: '2-digit', minute: '2-digit' }),
                })}</dd>}
              </div>
              <div>
                <dt>{t('nextMission')}</dt>
                <dd>{pendingMissions[0]?.title ?? t('noPendingMission')}</dd>
              </div>
            </dl>
            <button type="button" className="go" onClick={() => setPlanRequests(count => count + 1)}>{t('planDay')}</button>
          </div>
        </section>
        <div className="grid">
          <ChatPanel events={events} missions={pendingMissions} planRequests={planRequests} userId={userId} />
          <MissionList items={missions} load={loadMissions} />
          <CalendarCard events={localEvents} add={add} remove={remove} onGoogleEvents={setGoogleEvents} />
          <TecHub userId={userId} />
          <AcademicPlanner userId={userId} />
          <TravelDeck userId={userId} />
          <Operations events={events} missions={missions} userId={userId} />
          <LanguageLab />
          <FocusCard />
          <MusicCenter />
          <DeviceBatteryCard userId={userId} />
        </div>
      </main>
      <Dock />
    </>
  );
}

export default function App() {
  const [lang, setLang] = useState<Lang>(() => {
    const s = localStorage.getItem('jarvis-lang');
    if (s === 'en' || s === 'es' || s === 'fr') return s;
    const n = navigator.language.slice(0, 2);
    return n === 'es' || n === 'fr' ? n : 'en';
  });
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [editingPassword, setEditingPassword] = useState(false);
  const [passwordSaved, setPasswordSaved] = useState(false);

  useEffect(() => { localStorage.setItem('jarvis-lang', lang); document.documentElement.lang = lang; }, [lang]);
  useEffect(() => {
    if (!configured) { setReady(true); return; }
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      setReady(true);
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordSaved(false);
        setEditingPassword(true);
      } else if (event === 'SIGNED_OUT') {
        setPasswordSaved(false);
        setEditingPassword(false);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return (
    <LangCtx.Provider value={{ lang, setLang }}>
      {!ready ? null : !session ? <SignIn /> : (
        <Shell key={session.user.id} userId={session.user.id} passwordSaved={passwordSaved}
          managePassword={() => { setPasswordSaved(false); setEditingPassword(true); }}
          passwordForm={editingPassword ? <PasswordForm onCancel={() => setEditingPassword(false)}
            onDone={() => { setEditingPassword(false); setPasswordSaved(true); }} /> : undefined} />
      )}
    </LangCtx.Provider>
  );
}
