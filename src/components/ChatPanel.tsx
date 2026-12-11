import { useEffect, useRef, useState } from 'react';
import { chat, type Result } from '../lib/api';
import { iso } from '../lib/date';
import { useI18n } from '../lib/i18n';
import type { EventRow } from '../lib/useEvents';
import type { Mission } from './MissionList';
import CompareView from './CompareView';
import GlassCard from './GlassCard';
import WhatsAppDraft, { parseWhatsAppRequest, type Draft } from './WhatsAppDraft';

type Msg = { role: 'user' | 'assistant'; content: string; by?: string };
const MODES = ['coder', 'tutor', 'planner'] as const;
const NAMES: Record<string, string> = { claude: 'Claude', openai: 'OpenAI', gemini: 'Gemini' };

function agendaText(events: EventRow[]) {
  const a = iso(new Date());
  const e = new Date(); e.setDate(e.getDate() + 14);
  const b = iso(e);
  const list = events.filter(x => x.day >= a && x.day <= b);
  return `Today is ${new Date().toDateString()}.\n` + (list.length ? list.map(x => `- ${x.day}${x.time ? ' ' + x.time : ''}: ${x.title}`).join('\n') : '(no events)');
}

export default function ChatPanel({ events, missions, planRequests, userId }: {
  events: EventRow[]; missions: Mission[]; planRequests: number; userId: string;
}) {
  const { t, lang, locale } = useI18n();
  const historyKey = 'jarvis-chat-history-'+userId;
  const [msgs, setMsgs] = useState<Msg[]>(()=>{try { const v=JSON.parse(localStorage.getItem(historyKey)||'[]'); return Array.isArray(v)?v.filter(m=>m && ['user','assistant'].includes(m.role)&&typeof m.content==='string').slice(-40):[]; } catch {return [];}});
  useEffect(()=>{try{localStorage.setItem(historyKey,JSON.stringify(msgs.slice(-40)));}catch{}},[msgs,historyKey]);
  const [provider, setProvider] = useState('auto');
  const [mode, setMode] = useState<(typeof MODES)[number]>('coder');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [cmp, setCmp] = useState<Result[] | null>(null);
  const [err, setErr] = useState('');
  const [conv, setConv] = useState<string | undefined>();
  const [listening, setListening] = useState(false);
  const [voice, setVoice] = useState(false);
  const [autoSend, setAutoSend] = useState(true);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceURI, setVoiceURI] = useState('');
  const [rate, setRate] = useState(0.95);
  const [draft, setDraft] = useState<Draft>();
  const log = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLInputElement>(null);
  const handledPlanRequest = useRef(0);
  const voiceEnabled = useRef(false);
  const recognition = useRef<{ stop(): void; abort(): void }>();

  const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  const synthesis = typeof SpeechSynthesisUtterance === 'function' ? window.speechSynthesis : undefined;
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [msgs, cmp, busy]);
  useEffect(() => {
    if (planRequests === handledPlanRequest.current) return;
    handledPlanRequest.current = planRequests;
    setMode('planner');
    setText(current => current || t('planPrompt'));
    document.getElementById('chat')?.scrollIntoView();
    composer.current?.focus({ preventScroll: true });
  }, [planRequests, t]);
  useEffect(() => () => {
    voiceEnabled.current = false;
    recognition.current?.abort();
    synthesis?.cancel();
  }, [synthesis]);

  useEffect(() => {
    if (!synthesis) return;
    const load = () => setVoices(synthesis.getVoices());
    load(); synthesis.addEventListener('voiceschanged', load);
    return () => synthesis.removeEventListener('voiceschanged', load);
  }, [synthesis]);
  const readReply = (reply: string, force = false) => {
    if ((!voiceEnabled.current && !force) || !synthesis) return;
    const utterance = new SpeechSynthesisUtterance(reply);
    utterance.lang = locale;
    utterance.rate = rate;
    const selected = voices.find(v => v.voiceURI === voiceURI);
    if (selected) utterance.voice = selected;
    synthesis.cancel();
    synthesis.speak(utterance);
  };

  const send = async (raw?: string) => {
    const q = (raw ?? text).trim();
    if (!q || busy) return;
    const whatsapp = parseWhatsAppRequest(q);
    if (whatsapp) {
      setDraft(whatsapp);
      setText('');
      return;
    }
    const next: Msg[] = [...msgs, { role: 'user', content: q }];
    setMsgs(next); setText(''); setBusy(true); setErr(''); setCmp(null);
    try {
      const j = await chat({
        provider, mode, lang, conversationId: conv, agenda: agendaText(events),
        missions: mode === 'planner' ? missions.slice(0, 10).map(mission => '- ' + mission.title).join('\n') : undefined,
        messages: next.map(m => ({ role: m.role, content: m.content })),
      });
      setConv(j.conversationId);
      if (provider === 'compare') setCmp(j.results);
      else {
        const r = j.results[0];
        if (r?.text) {
          setMsgs([...next, { role: 'assistant', content: r.text, by: r.provider }]);
          readReply(r.text);
        }
        else setErr(t('errGeneric'));
      }
    } catch (e) { setErr(e instanceof Error && e.message ? e.message : t('errGeneric')); }
    setBusy(false);
  };

  const mic = () => {
    if (!SR) return;
    if (recognition.current) {
      recognition.current.stop();
      return;
    }
    synthesis?.cancel();
    const rec = new SR(); rec.lang = locale; rec.interimResults = false;
    rec.onresult = (ev: any) => { const spoken = String(ev.results[0][0].transcript); if (autoSend && !busy) { voiceEnabled.current = true; setVoice(true); void send(spoken); } else setText(spoken); };
    rec.onend = () => { recognition.current = undefined; setListening(false); };
    rec.onerror = () => setErr(t('micError'));
    try {
      rec.start();
      recognition.current = rec;
      setListening(true);
    } catch {
      setErr(t('micError'));
    }
  };

  return (
    <GlassCard id="chat" title={t('ask')}>
      <div className="modes" role="group" aria-label="Mode">
        {MODES.map(m => <button key={m} aria-pressed={m === mode} className={m === mode ? 'on' : ''} onClick={() => setMode(m)}>{m[0].toUpperCase() + m.slice(1)}</button>)}
        <select aria-label="Model" value={provider} onChange={e => setProvider(e.target.value)}>
          <option value="auto">{t('auto')}</option><option value="claude">Claude</option>
          <option value="openai">OpenAI</option><option value="gemini">Gemini</option>
          <option value="compare">{t('compare')}</option>
        </select>
      </div>
      <details style={{margin:'12px 0'}}>
        <summary>ARC VOICE</summary>
        <div className="bar" style={{flexWrap:'wrap'}}>
          <button disabled={busy} onClick={()=>{if(window.confirm(lang==='es'?'¿Borrar el historial local?':'Clear local history?')){setMsgs([]);setConv(undefined);setCmp(null);synthesis?.cancel();}}}>{lang==='es'?'Nueva conversación':'New conversation'}</button>
          <button disabled={!msgs.length||!synthesis} onClick={()=>{const last=[...msgs].reverse().find(m=>m.role==='assistant');if(last)readReply(last.content,true);}}>{lang==='es'?'Repetir respuesta':'Repeat reply'}</button>
          <button disabled={!msgs.length} onClick={()=>{const blob=new Blob([msgs.map(m=>m.role+': '+m.content).join('\n\n')],{type:'text/plain'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='jarvis-conversation.txt';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);}}>{lang==='es'?'Exportar conversación':'Export conversation'}</button>
        </div>
        <small>{lang==='es'?'Historial reciente guardado en este navegador.':'Recent history stored in this browser.'}</small>
        <div className="bar" style={{flexWrap:'wrap',marginTop:8}}>
          <label><input type="checkbox" checked={autoSend} onChange={e=>setAutoSend(e.target.checked)}/> {lang==='es'?'Enviar y responder al hablar':lang==='fr'?'Envoyer et répondre automatiquement':'Send and reply automatically'}</label>
          {synthesis && <><select aria-label="Voice" value={voiceURI} onChange={e=>setVoiceURI(e.target.value)}><option value="">System voice</option>{voices.map(v=><option key={v.voiceURI} value={v.voiceURI}>{v.name} · {v.lang}</option>)}</select>
          <label>Speed <input type="range" min="0.7" max="1.3" step="0.05" value={rate} onChange={e=>setRate(Number(e.target.value))}/></label>
          <button onClick={()=>readReply(lang==='es'?'Sistemas operativos. Estoy a tu servicio.':lang==='fr'?'Systèmes opérationnels.':'Systems online. At your service.',true)}>Test voice</button>
          <button onClick={()=>synthesis.cancel()}>Stop audio</button></>}
        </div>
        {!SR && <p>{lang==='es'?'Reconocimiento no disponible. Usa el dictado del teclado.':'Speech recognition unavailable. Use keyboard dictation.'}</p>}
      </details>
      {mode === 'planner' && <p className="planner-context">{t('plannerContext')}</p>}
      <div className="chips">{['c1', 'c2', 'c3', 'c4', 'c5'].map(k => <button key={k} onClick={() => void send(t(k))}>{t(k)}</button>)}</div>
      <div id="log" ref={log} role="log" aria-live="polite">
        <div className="m note">{t('yes')}</div>
        {msgs.map((m, i) => (
          <div key={i} className={`m ${m.role === 'user' ? 'u' : 'a'}`}>
            {m.by && <small className="mute">{NAMES[m.by] ?? m.by}</small>}
            {m.content}
          </div>
        ))}
        {cmp && <CompareView results={cmp} onUse={r => {
          setMsgs(p => [...p, { role: 'assistant', content: r.text ?? '', by: r.provider }]);
          setCmp(null);
          if (r.text) readReply(r.text);
        }} />}
        {busy && <div className="m a">…</div>}
        {err && <div className="m note" role="alert">{err}</div>}
      </div>
      {draft && <WhatsAppDraft key={draft.recipient + '\n' + draft.message} draft={draft} userId={userId} close={() => setDraft(undefined)} />}
      <div className="bar">
        <input ref={composer} type="text" value={text} placeholder={t('placeholder')} aria-label={t('placeholder')}
          onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && void send()} />
        {SR && <button type="button" disabled={busy} aria-pressed={listening} onClick={mic}>{listening ? t('stop') : t('mic')}</button>}
        {synthesis && <button type="button" aria-pressed={voice} className={voice ? 'on' : ''} onClick={() => {
          voiceEnabled.current = !voice;
          setVoice(!voice);
          if (voice) synthesis.cancel();
        }}>{t('voiceReplies')}</button>}
        <button type="button" onClick={() => setDraft(parseWhatsAppRequest(text.trim()) ?? { recipient: '', message: text })}>WhatsApp</button>
        <button className="go" disabled={busy} onClick={() => void send()}>{t('send')}</button>
      </div>
    </GlassCard>
  );
}
