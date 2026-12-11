import { useI18n } from '../lib/i18n';
const ITEMS = [
 ['home','#home','M3 10l9-7 9 7v11H3z M9 21v-8h6v8'],
 ['chat','#chat','M3 4h18v13H9l-6 4z'],
 ['calendar','#calendar','M3 5h18v16H3z M7 2v6 M17 2v6 M3 10h18'],
 ['learn','#learn','M3 4h8v16H3z M13 4h8v16h-8z'],
 ['focus','#focus','M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18 M12 7v5l3 2'],
 ['audio','#music','M9 18V5l12-2v13 M9 18a3 2 0 1 1-6 0 3 2 0 1 1 6 0 M21 16a3 2 0 1 1-6 0 3 2 0 1 1 6 0'],
 ['arc','#operations','M3 3h8v8H3z M13 3h8v8h-8z M3 13h8v8H3z M13 13h8v8h-8z']
];
export default function Dock(){const {t}=useI18n();return <nav className="tabs" aria-label="Sections">{ITEMS.map(([k,href,d])=><a key={k} href={href}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={d}/></svg>{k==='audio'?'Audio':k==='arc'?'ARC':t(k)}</a>)}</nav>;}
