import React from 'react';
import {translator, positionLabel} from './i18n';

export default function Architecture({lang, state, scenario, offline}) {
  const en = lang === 'en', say = (de, eng) => en ? eng : de, t = translator(lang), locale = en ? 'en-GB' : 'de-DE';
  const api = !!state && !offline, link = api && !!state.connected, ready = link && !!state.synchronized;
  const local = !offline ? scenario?.telemetry : null;
  const remote = Object.fromEntries((state?.points || []).map(point => [point.ioa, point.value]));
  const number = value => typeof value === 'number' ? value.toLocaleString(locale, {maximumFractionDigits: 1}) : '—';
  const position = value => value == null ? '—' : t(positionLabel(value));
  const battery = value => value == null ? '—' : t(value ? 'Batteriebetrieb' : 'Netzbetrieb');
  const values = data => <dl className="endpoint-values">
    <div><dt>{t('Spannung')}</dt><dd>{number(data?.[1001])} kV</dd></div>
    <div><dt>{t('Strom')}</dt><dd>{number(data?.[1002])} A</dd></div>
    <div><dt>Q1</dt><dd>{position(data?.[2001])}</dd></div>
    <div><dt>{say('USV', 'UPS')}</dt><dd>{battery(data?.[2101])}</dd></div>
  </dl>;
  return <section className="panel architecture" aria-label={say('Station und Leitstelle', 'Station and control centre')}>
    <div className="panel-head"><h2>{say('Station und Leitstelle', 'Station and control centre')}</h2></div>
    <div className="architecture-grid">
      <article className="endpoint rtu-endpoint" aria-label={say('Station', 'Station')}>
        <h3>{say('Station (RTU)', 'Station (RTU)')} {!ONLINE && <span>rtu.py</span>}</h3>
        <p>{say('Simuliert die Anlage und prüft, ob ein Befehl erlaubt ist.', 'Simulates the equipment and checks whether a command is allowed.')}</p>
        <p className={'endpoint-status ' + (local ? 'good' : 'bad')}>{local ? say('Station läuft', 'Station is running') : say('Station nicht erreichbar', 'Station unavailable')}</p>
        {values(local)}
        <small>{say('Diese Werte kommen zum Vergleich direkt aus der Simulation.', 'For comparison, these values come straight from the simulation.')}</small>
      </article>
      <div className={'protocol-bridge ' + (!link ? 'bridge-off' : '')} aria-label={say('IEC-104-Verbindung', 'IEC-104 connection')}>
        <b>IEC 60870-5-104</b><span className="bridge-transport">{ONLINE ? say('im Browser nachgebildet', 'simulated in the browser') : 'TCP/IP, 127.0.0.1:2404'}</span>
        <strong className={ready ? 'good' : 'bad'}>{!api ? say('Status unbekannt', 'Status unknown') : !link ? say('Getrennt', 'Disconnected') : ready ? say('Verbunden', 'Connected') : say('Verbunden, Abgleich läuft', 'Connected, synchronizing')}</strong>
        <div className="route"><span>{say('Messwerte und Meldungen', 'Measurements and signals')}</span><span className="route-arrow" aria-hidden="true">→</span></div>
        <div className="route"><span>{say('Befehle und Generalabfrage', 'Commands and general interrogation')}</span><span className="route-arrow" aria-hidden="true">←</span></div>
      </div>
      <article className={'endpoint master-endpoint ' + (!ready ? 'last-known' : '')} aria-label={say('Leitstelle', 'Control centre')}>
        <h3>{say('Leitstelle', 'Control centre')} {!ONLINE && <span>master.py</span>}</h3>
        <p>{say('Fragt die Werte der Station ab und sendet Schaltbefehle.', 'Requests the station values and sends switching commands.')}</p>
        <p className={'endpoint-status ' + (api ? 'good' : 'bad')}>{api ? say('Leitstelle läuft', 'Control centre is running') : say('Leitstelle nicht erreichbar', 'Control centre unavailable')}</p>
        {values(remote)}
        <small>{ready ? say('Über IEC-104 empfangen.', 'Received over IEC-104.') : say('Zuletzt empfangen, nicht mehr aktuell.', 'Last received, no longer current.')}</small>
      </article>
    </div>
    {!ONLINE && <p className="hint">{say('Die Seite holt ihre Daten über HTTP von der Leitstelle. Der Browser selbst spricht kein IEC-104.', 'The page gets its data from the control centre over HTTP. The browser itself does not speak IEC-104.')}</p>}
  </section>;
}
