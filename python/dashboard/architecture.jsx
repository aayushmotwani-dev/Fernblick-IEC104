import React from 'react';
import {translator, positionLabel} from './i18n';

export default function Architecture({lang,state,scenario,offline}){
  const en=lang==='en',say=(de,eng)=>en?eng:de,t=translator(lang),locale=en?'en-GB':'de-DE';
  const api=!!state&&!offline,link=api&&!!state.connected,ready=link&&!!state.synchronized;
  const local=!offline?scenario?.telemetry:null;
  const remote=Object.fromEntries((state?.points||[]).map(point=>[point.ioa,point.value]));
  const number=value=>typeof value==='number'?value.toLocaleString(locale,{maximumFractionDigits:1}):'—';
  const position=value=>value==null?'—':t(positionLabel(value));
  const battery=value=>value==null?'—':say(value?'Batteriebetrieb':'Netzbetrieb',value?'On battery':'On mains');
  function values(data){return <dl className="endpoint-values">
    <div><dt>{say('Spannung','Voltage')}</dt><dd>{number(data?.[1001])} kV</dd></div>
    <div><dt>{say('Strom','Current')}</dt><dd>{number(data?.[1002])} A</dd></div>
    <div><dt>Q1</dt><dd>{position(data?.[2001])}</dd></div>
    <div><dt>USV / UPS</dt><dd>{battery(data?.[2101])}</dd></div>
  </dl>;}
  return <section className="panel architecture" aria-label={say('RTU und Master getrennt','RTU and master separately')}>
    <div className="panel-head"><div><p className="eyebrow">{say('ZWEI PROGRAMME · EIN LAPTOP','TWO PROGRAMS · ONE LAPTOP')}</p><h2>{say('Wer spricht mit wem?','Who talks to whom?')}</h2></div><span className="chip neutral">{say('Lernansicht','Learning view')}</span></div>
    <div className="architecture-grid">
      <article className="endpoint rtu-endpoint" aria-label={say('RTU: lokales Stationsmodell','RTU: local station model')}>
        <p className="eyebrow">{say('01 / UNTERSTATION','01 / SUBSTATION')}</p><h3>RTU <span>rtu.py</span></h3>
        <p>{say('Erzeugt Modellwerte, prüft Verriegelungen und führt erlaubte Modellbefehle aus.','Produces model values, checks interlocks and executes permitted model commands.')}</p>
        <p className={'endpoint-status '+(local?'good':'bad')}>{say(local?'Lokale Modellsicht erreichbar':'Lokale Modellsicht nicht verfügbar',local?'Local model view available':'Local model view unavailable')}</p>
        {values(local)}
        <small>{say('Quelle: separater HTTP-Testzugang zum RTU-Modell. Keine empfangenen IEC-104-Werte.','Source: separate HTTP test access to the RTU model. These are not received IEC-104 values.')}</small>
      </article>
      <div className={'protocol-bridge '+(!link?'bridge-off':'')} aria-label={say('IEC-104-Verbindung','IEC-104 connection')}>
        <b>IEC 60870-5-104</b><span className="bridge-transport">TCP/IP · 127.0.0.1:2404</span>
        <strong className={ready?'good':'bad'}>{say(!api?'Status unbekannt':!link?'Getrennt':ready?'Verbunden · abgeglichen':'Verbunden · Abgleich läuft',!api?'Status unknown':!link?'Disconnected':ready?'Connected · synchronized':'Connected · synchronizing')}</strong>
        <div className="route"><span>{say('Messwerte + Meldungen','Measurements + indications')}</span><span className="route-arrow" aria-hidden="true">→</span><small>RTU → Master</small></div>
        <div className="route"><span>{say('Befehle + Generalabfrage','Commands + general interrogation')}</span><span className="route-arrow" aria-hidden="true">←</span><small>Master → RTU</small></div>
        <small>{say('Pfeile zeigen die Richtung, nicht einzelne Telegramme.','Arrows show direction, not individual packets.')}</small>
      </div>
      <article className={'endpoint master-endpoint '+(!ready?'last-known':'')} aria-label={say('Master: empfangene Stationssicht','Master: received station view')}>
        <p className="eyebrow">{say('02 / LEITSTELLE','02 / CONTROL CENTRE')}</p><h3>Master <span>master.py</span></h3>
        <p>{say('Fragt die RTU ab, empfängt Meldungen und prüft die Rückmeldung zu Fernbefehlen.','Interrogates the RTU, receives reports and checks feedback for remote commands.')}</p>
        <p className={'endpoint-status '+(api?'good':'bad')}>{say(api?'Master-Web-API antwortet':'Master-Web-API nicht bestätigt',api?'Master web API responding':'Master web API not confirmed')}</p>
        <p className="data-caption">{say(ready?'Über IEC-104 empfangene Werte':'Zuletzt bekannte Werte · nicht aktuell bestätigt',ready?'Values received over IEC-104':'Last-known values · not confirmed current')}</p>
        {values(remote)}
        <small>{say('Quelle: Empfangsspeicher der Leitstelle. Eine Verbindungsstörung ist kein Beweis für einen Stromausfall.','Source: control-centre receive cache. Communication loss is not proof of a power outage.')}</small>
      </article>
    </div>
    <div className="browser-path"><b>{say('03 / DEIN BROWSER','03 / YOUR BROWSER')}</b><span>Master ↔ HTTP/JSON ↔ Dashboard</span><p>{say('Du bedienst die Leitstelle im Browser. Der Browser spricht selbst kein IEC-104. Die linke Modellsicht nutzt zusätzlich einen Testzugang über den Master; sie ist nur eine Lernhilfe.','You operate the control centre through the browser. The browser does not speak IEC-104. The left model view additionally uses a test path through the master; it is a teaching aid.')}</p></div>
    <p className="hint">{say('Links und rechts werden nacheinander abgefragt; kurze Unterschiede sind möglich. Übung: IEC-104 trennen und eine örtliche Eingabe ändern. Links ändert sich das Modell, rechts bleibt die alte Meldung. Danach neu verbinden.','Left and right are sampled sequentially; brief differences are possible. Try disconnecting IEC-104 and changing a local input. The left model changes while the right keeps its old report. Then reconnect.')}</p>
  </section>;
}
