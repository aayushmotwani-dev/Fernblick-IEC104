import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {translator, statusLabels, positionLabel, eventText} from './i18n';
import './style.css';
import ConceptCoach from './concepts';
import Architecture from './architecture';

const scenarios=[['remote','Fernbetrieb','Aus = Bedienung nur vor Ort'],['maintenance','Wartungssperre','Verhindert Einschalten; Ausschalten bleibt möglich'],['high_load','Hohe Last','65 → 110 A bei geschlossenem Schalter'],['mains_available','USV-Netzeingang vorhanden','Aus = simulierten Batteriebetrieb melden'],['battery_low','USV-Batterie schwach','Zusätzliche Warnmeldung auslösen']];
function savedLanguage(){try{return localStorage.getItem('fernblick-language')==='de'?'de':'en';}catch{return 'en';}}
async function read(path,options={}){
  const r=await fetch('/api/'+path,{...options,signal:AbortSignal.timeout(6000)});
  const result=await r.json();if(!r.ok)throw {detail:result.detail};return result;
}
function App(){
  const [lang,setLang]=useState(savedLanguage),[state,setState]=useState(null),[scenario,setScenario]=useState(null);
  const [error,setError]=useState(''),[busy,setBusy]=useState(false),[offline,setOffline]=useState(false),[technical,setTechnical]=useState(false);
  const t=translator(lang),locale=lang==='en'?'en-GB':'de-DE',clock=time=>time?new Date(time).toLocaleTimeString(locale):'—';
  useEffect(()=>{document.documentElement.lang=lang;try{localStorage.setItem('fernblick-language',lang);}catch{}},[lang]);
  async function refresh(){try{setState(await read('state'));setOffline(false);}catch{setOffline(true);}}
  useEffect(()=>{
    let active=true,timer;
    async function poll(){
      await refresh();
      try{const model=await read('scenario');if(active)setScenario(model);}catch{if(active)setScenario(null);}
      if(active)timer=setTimeout(poll,500);
    }
    poll();return ()=>{active=false;clearTimeout(timer);};
  },[]);
  async function act(path,body){
    setBusy(true);setError('');
    try{const result=await read(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body||{})});if(path==='scenario')setScenario(result);await refresh();}
    catch(e){setError(typeof e.detail==='string'?e.detail:e.detail?'Aktion fehlgeschlagen. Verbindung prüfen.':'Der lokale Server antwortet nicht. Prüfe, ob die Demo läuft.');}finally{setBusy(false);}
  }
  const p=Object.fromEntries((state?.points||[]).map(point=>[point.key,point]));
  const live=!!state?.connected&&!offline,ready=live&&state?.synchronized;
  const position=p.breaker?.value,positionText=t(positionLabel(position)),knownPosition=position===1||position===2;
  const pending=['sending','accepted'].includes(state?.command?.status),allowed=ready&&!busy&&!pending&&knownPosition,result=state?.command;
  const stat=(key,decimals=1)=>p[key]?.value==null?'—':Number(p[key].value).toLocaleString(locale,{minimumFractionDigits:decimals,maximumFractionDigits:decimals});
  return <div className="shell">
    <header><a className="brand" href="/" aria-label={t('Fernblick Start')}><span className="brand-mark">↗</span> fernblick<span className="brand-dot">.</span></a><div className="header-right"><span className="demo">{t('LERNPROJEKT · SIMULATION')}</span><div className="language" role="group" aria-label={t('Sprache')}>{['de','en'].map(l=><button key={l} lang={l} aria-pressed={lang===l} onClick={()=>setLang(l)}>{l.toUpperCase()}</button>)}</div><span className={'connection '+(ready?'good':'bad')}><i/>{t(offline?'Dashboard offline':ready?'Station verbunden':live?'Abgleich läuft':'Verbindung getrennt')}</span></div></header>
    <main>
      <div className="intro"><div><p className="eyebrow">{t('FERNWIRKTECHNIK / STATION 01')}</p><h1>{t('Ein Blick in die Station.')}</h1><p className="subtitle">{t('Messwerte empfangen. Zustände verstehen. Schalten im Modell üben.')}</p></div><div className="protocol"><span>IEC 60870-5-104</span><small>{t('RTU ↔ Leitstelle · lokal')}</small></div></div>
      {!ready&&<div className="notice">{t(offline?'Der lokale Webserver ist nicht erreichbar.':'Keine vollständige aktuelle Stationssicht.')} {t('Angezeigte Werte sind zuletzt bekannte Werte. Fernbefehle sind gesperrt.')}</div>}
      {error&&<div className="notice error" role="alert">{t(error)}</div>}
      <Architecture lang={lang} state={state} scenario={scenario} offline={offline}/>
      <ConceptCoach lang={lang} ready={ready} position={position}/>
      <section className={'metrics '+(!ready?'stale':'')} aria-label={t('Messwerte')}>
        <article><p>{t('01 / SAMMELSCHIENE')}</p><div className="reading">{stat('voltage')}<span>kV</span></div><h2>{t('Spannung')}</h2><small>{t('Empfangen')} {clock(p.voltage?.received_at)}</small></article>
        <article><p>{t('02 / ABGANG')}</p><div className="reading">{stat('current',0)}<span>A</span></div><h2>{t('Strom')}</h2><small>{t('Empfangen')} {clock(p.current?.received_at)}</small></article>
        <article className="usv"><p>{t('03 / HILFSENERGIE')}</p><div className={'usv-status '+((p.on_battery?.value||p.battery_low?.value)?'amber':'')}>{p.on_battery==null?'—':t(p.on_battery.value?'Batteriebetrieb':'Netzbetrieb')}</div><h2>{t('USV-Überwachung')}</h2><small>{t(p.battery_low?.value?'⚠ Batterie schwach':p.battery_low?'Keine Batteriewarnung':'Noch keine Meldung')}</small></article>
      </section>
      <div className="workgrid">
        <section className="panel station"><div className="panel-head"><div><p className="eyebrow">{t('SCHALTBILD')}</p><h2>{t('Simulierter Abgang')}</h2></div><span className="chip">{t(p.remote==null?'UNBEKANNT':p.remote.value?'FERN':'VOR ORT')}</span></div>
          <div className={'diagram '+(!ready?'stale':'')}><svg viewBox="0 0 580 205" role="img" aria-label={t('Schalterstellung')+' '+positionText}><text x="24" y="31">{t('Sammelschiene · 20 kV Nennspannung')}</text><path d="M25 52 H550 M286 52 V99" className="line"/><circle cx="286" cy="104" r="5"/>{knownPosition?<path d={position===2?'M286 109 V151':'M286 109 L324 145'} className={'switch '+(position===2?'closed':'')}/>:<text x="280" y="137" className="unknown-position">?</text>}<circle cx="286" cy="155" r="5"/><path d="M286 160 V190" className="line"/><path d="M278 182 L286 193 L294 182" className="line"/><text x="340" y="111" className="switch-label">Q1</text><text x="340" y="132">{t('Leistungsschalter')}</text><text x="24" y="180">{t('Vereinfachtes Modell')}</text></svg><div className={'position '+(position===2?'is-closed':'')}>{positionText}<span>{t('gemeldete Stellung')}</span></div></div>
          <div className="switch-actions"><button disabled={!allowed} onClick={()=>act('command',{action:'open'})}>{t('Ausschalten')} <span>↙</span></button><button className="primary" disabled={!allowed} onClick={()=>act('command',{action:'close'})}>{t('Einschalten')} <span>↗</span></button></div>
          <p className="hint">{t('Im Vor-Ort-Betrieb kannst du einen Testbefehl senden: Die Station muss ihn ablehnen. Die Verriegelung liegt in der RTU.')}</p>
          <div className="command-result" aria-live="polite"><span>{t('LETZTER BEFEHL')}</span><strong>{t(result?statusLabels[result.status]:'Noch kein Befehl gesendet')}</strong><small>{result?`${t(result.action==='close'?'Einschalten':'Ausschalten')} · ${clock(result.sent_at)}`:t('Annahme und Stellungsrückmeldung werden getrennt geprüft.')}</small></div>
        </section>
        <section className="panel scenarios"><div className="panel-head"><div><p className="eyebrow">{t('VOR ORT SIMULIEREN')}</p><h2>{t('Was passiert, wenn …')}</h2></div><span className="chip neutral">TEST</span></div><p className="hint">{t('Diese Schalter ändern das Stationsmodell lokal. Die Meldungen zur Leitstelle kommen anschließend über IEC-104.')}</p>
          {!scenario&&<p className="hint" role="status">{t('Stationssimulation nicht erreichbar')}</p>}
          {scenarios.map(([key,title,help])=><label className="scenario" key={key}><div><strong>{t(title)}</strong><small>{t(help)}</small></div><input aria-label={t(title)} type="checkbox" role="switch" checked={!!scenario?.[key]} disabled={busy||!scenario||offline} onChange={e=>act('scenario',{[key]:e.target.checked})}/></label>)}
        </section>
      </div>
      <section className="panel log"><div className="panel-head"><div><p className="eyebrow">{t('KOMMUNIKATION VERSTEHEN')}</p><h2>{t('Melde- & Befehlsprotokoll')}</h2></div><div className="log-actions"><button disabled={busy||!live||state?.gi_pending} onClick={()=>act('interrogate')}>{t('Generalabfrage')}</button><button disabled={busy||offline} onClick={()=>act('link/'+(live?'disconnect':'connect'))}>{t(live?'Verbindung trennen':'Neu verbinden')}</button></div></div>
        <div className="log-description"><p><b>{t('Generalabfrage')}:</b> {t('Aktuellen Stationszustand anfordern.')}<br/><b>{t('Spontanmeldung')}:</b> {t('Die Station meldet eine Änderung von selbst.')}</p><label><input type="checkbox" checked={technical} onChange={e=>setTechnical(e.target.checked)}/> {t('Telegrammdetails')}</label></div>
        <div className="eventlist" role="log" aria-label={t('Ereignisprotokoll')}>{(state?.events||[]).filter(e=>technical||e.kind!=='104').slice(0,60).map(e=><div className="event" key={e.id}><time>{clock(e.time)}</time><span className={'event-kind '+(e.kind==='GI'?'gi':'')}>{t(e.kind)}</span><div><strong>{eventText(e,t,locale)}</strong>{e.cot!=null&&<small>{e.ioa?'IOA '+e.ioa+' · ':''}{typeof e.cot==='number'?'COT '+e.cot:t(e.cot==='SPONTANEOUS'?'Spontanmeldung':e.cot==='INTERROGATED_BY_STATION'?'Antwort auf Generalabfrage':e.cot)}</small>}{technical&&e.hex&&<code>{e.hex}</code>}</div></div>)}{!state?.events?.length&&<p className="empty">{t('Warte auf die erste Verbindung …')}</p>}</div>
      </section>
      <footer><span>{t('Reale IEC-104-Telegramme. Simulierte Anlage.')}</span><span>{t('CA 1 · Empfangszeiten der Leitstelle · Keine reale Schaltanlage angeschlossen')}</span></footer>
    </main>
  </div>;
}
createRoot(document.getElementById('root')).render(<App/>);
