import React, {useState} from 'react';

// Explanations do not control the model. Exercises use the existing controls.
const topics = [
  {
    title:['1 · Energie und Information','1 · Energy and information'],
    idea:['Die Primärtechnik führt elektrische Energie. Die Sekundärtechnik misst, meldet, steuert und schützt. Die Leitstelle erhält Informationen über die Anlage; sie transportiert nicht deren elektrische Leistung.','Primary equipment carries electrical energy. Secondary equipment measures, reports, controls and protects. The control centre receives information about the plant; it does not carry its electrical power.'],
    try:['Verfolge den Weg: Stationsmodell → RTU → IEC-104 → Leitstelle → Anzeige. Die örtlichen Testschalter ändern Eingänge. Die Schaltbefehle benutzen den IEC-104-Weg.','Trace the path: station model → RTU → IEC-104 → control centre → display. Local test switches change inputs. Breaker commands use the IEC-104 path.'],
    question:['Ist das Dashboard selbst eine SPS?','Is the dashboard itself a PLC?'],
    answer:['Nein. Es ist die Bedien- und Beobachtungsoberfläche. Unsere RTU führt die Stationslogik aus. Das separate CODESYS-Projekt übt SPS-Logik und ist nicht mit diesem Dashboard verbunden.','No. It is the operator interface. Our RTU executes the station logic. The separate CODESYS project practises PLC logic and is not connected to this dashboard.'],
    job:['Im Beruf: den Signalweg und die Zuständigkeit jeder Schnittstelle klären.','At work: establish each signal path and who owns each interface.']
  },
  {
    title:['2 · Spannung und Strom','2 · Voltage and current'],
    idea:['Spannung ist eine elektrische Potentialdifferenz; Strom ist fließende Ladung. Unsere Spannung gehört zur Sammelschiene vor Q1. Unser Strom gehört zum Abgang hinter Q1.','Voltage is an electrical potential difference; current is flowing charge. Our voltage is measured at the busbar before Q1. Our current belongs to the feeder after Q1.'],
    try:['Bei Fernbetrieb ohne Wartungssperre: Q1 öffnen, dann schließen. Vergleiche die beiden Messwerte. Hohe Last verändert den Strom nur bei geschlossenem Q1.','With remote mode on and maintenance off: open Q1, then close it. Compare the readings. High load changes current only while Q1 is closed.'],
    question:['Kann bei offenem Q1 noch 20 kV angezeigt werden?','Can 20 kV still be displayed when Q1 is open?'],
    answer:['Ja. Der offene Abgang führt im Modell 0 A, aber die vorgelagerte Sammelschiene bleibt unter Spannung. Eine offene Schalteranzeige beweist keine Spannungsfreiheit. 20 kV, 65 A und 110 A sind gewählte Modellwerte.','Yes. The open feeder carries 0 A in the model, but the upstream bus remains energised. An open indication does not prove absence of voltage. 20 kV, 65 A and 110 A are chosen model values.'],
    job:['Im Beruf: Messort, Einheit, Wandlerverhältnis und Plausibilität prüfen.','At work: check measurement location, unit, instrument-transformer ratio and plausibility.']
  },
  {
    title:['3 · Auftrag und Rückmeldung','3 · Request and feedback'],
    idea:['Ein Befehl ist ein Auftrag. Die Annahme bedeutet, dass die Station ihn ausführen will. Erst die Stellungsrückmeldung bestätigt im Modell das Ergebnis.','A command is a request. Acceptance means the station intends to execute it. Position feedback then confirms the modelled result.'],
    try:['Sende einen Schaltbefehl und lies das Protokoll. Bei einer Bewegung folgt die Rückmeldung nach etwa 0,5 Sekunden. Bei bereits erreichter Stellung ist keine Bewegung nötig.','Send a breaker command and read the log. When movement is needed, feedback follows after about 0.5 seconds. An already-achieved position needs no movement.'],
    question:['Ein Befehl wurde gesendet, aber die Verbindung bricht ab. Ist der Schalter sicher offen?','A command was sent, but the connection drops. Is the breaker definitely open?'],
    answer:['Nein. Das Ergebnis kann unbekannt sein. Nach Wiederverbindung den Zustand neu abgleichen. Unsere Demo wiederholt unklare Befehle nicht automatisch.','No. The outcome may be unknown. Resynchronise the state after reconnecting. Our demo does not automatically repeat commands with an uncertain outcome.'],
    job:['Im Beruf: Befehlsprüfung und unabhängige Rückmeldung getrennt testen.','At work: test command checking and independent position feedback separately.']
  },
  {
    title:['4 · Verriegelung','4 · Interlock'],
    idea:['Eine Verriegelung prüft eine Bedingung vor der Ausführung. Im Vor-Ort-Betrieb lehnt unsere RTU beide Fernbefehle ab. Die Modell-Wartungssperre blockiert nur das Einschalten.','An interlock checks a condition before execution. In local mode our RTU rejects both remote directions. The model maintenance interlock blocks closing only.'],
    try:['Schalte Fernbetrieb aus und sende einen Befehl. Lies die Ablehnung. Stelle Fernbetrieb anschließend wieder her.','Turn remote mode off and send a command. Read the rejection. Afterwards restore remote mode.'],
    question:['Warum reicht ein ausgegrauter Knopf im Browser nicht aus?','Why is a disabled browser button insufficient?'],
    answer:['Ein anderer Bedienclient könnte trotzdem einen Befehl senden. Die Station muss die Regel selbst prüfen. Unsere vereinfachten Regeln ersetzen keine realen Verriegelungs- oder Schutzkonzepte.','Another operator client could still send a command. The station must enforce the rule itself. Our simplified rules do not replace actual interlocking or protection design.'],
    job:['Im Beruf: erlaubte UND verbotene Bedienfälle mit dem Netzbetrieb abstimmen.','At work: agree permitted AND prohibited operations with network operations.']
  },
  {
    title:['5 · Verbindung und Aktualität','5 · Connection and freshness'],
    idea:['Eine Generalabfrage liefert einen Stationsüberblick. Eine Spontanmeldung meldet eine Änderung. Verbindungsverlust bedeutet fehlende aktuelle Information, nicht automatisch Stromausfall.','General interrogation obtains a station snapshot. A spontaneous report announces a change. Connection loss means missing current information, not automatically a power outage.'],
    try:['Trenne unten die Verbindung. Die alten Werte bleiben gekennzeichnet sichtbar. Verbinde neu: Die Leitstelle fragt den Zustand erneut ab.','Disconnect below. Old values remain visible with a warning. Reconnect: the control centre requests the state again.'],
    question:['Beweist ein lange unveränderter Empfangszeitpunkt einen Fehler?','Does an old receive timestamp prove a fault?'],
    answer:['Nein. Unveränderte Werte werden hier nicht regelmäßig neu gesendet. Verbindung, Abgleich und Qualität müssen mitbetrachtet werden. Die Zeit ist eine Empfangszeit, kein Zeitstempel aus einem Feldgerät.','No. Unchanged values are not resent periodically here. Consider connection, synchronization and quality together. The time shown is receipt time, not a field-device event timestamp.'],
    job:['Im Beruf: Kommunikationsfehler, Messfehler und Anlagenfehler unterscheiden.','At work: distinguish communication faults, measurement faults and plant faults.']
  },
  {
    title:['6 · USV und Hilfsenergie','6 · UPS and auxiliary power'],
    idea:['Eine USV überbrückt den Ausfall ihrer normalen Einspeisung für angeschlossene Verbraucher. In einer Station kann Hilfsenergie für Steuerung und Kommunikation nötig sein. Batteriebetrieb und schwache Batterie sind verschiedene Meldungen.','A UPS bridges loss of its normal input supply for connected loads. Station controls and communications can depend on auxiliary power. On-battery and low-battery are different indications.'],
    try:['Schalte USV-Netzeingang aus. Beobachte die Meldung, dann stelle ihn wieder her. Löse separat Batterie schwach aus.','Turn UPS mains input off. Observe the report, then restore it. Separately enable low battery.'],
    question:['Berechnet diese Demo, wie viele Minuten die Batterie noch hält?','Does this demo calculate minutes of battery runtime remaining?'],
    answer:['Nein. Sie simuliert Meldungen. Echte Autonomie hängt unter anderem von Last, nutzbarer Kapazität, Wirkungsgrad, Temperatur und Alterung ab. Die USV-Testeingabe setzt unsere Sammelschienenspannung nicht auf null.','No. It simulates indications. Actual autonomy depends on load, usable capacity, efficiency, temperature and ageing, among other factors. The UPS test input does not set our bus voltage to zero.'],
    job:['Im Beruf: Alarmursache und Versorgung der betroffenen Geräte nachvollziehen.','At work: trace the alarm cause and the supply of affected equipment.']
  },
  {
    title:['7 · Störung eingrenzen','7 · Narrow down a fault'],
    idea:['Trenne drei Fragen: Was passiert im Stationsmodell? Kommen die Meldungen an? Was zeigt die Leitstelle? So wird aus einer Vermutung eine prüfbare Ursache.','Separate three questions: what is happening at the station model, are reports arriving, and what does the control centre show? This turns a guess into a cause you can investigate.'],
    try:['Im Fernbetrieb ohne Wartung Q1 schließen und hohe Last einschalten: beide Seiten zeigen 110 A. Dann IEC-104 trennen und hohe Last ausschalten. Vergleiche Stationsmodell und Leitstelle. Anschließend wieder verbinden.','With remote on and maintenance off, close Q1 and turn high load on: both sides show 110 A. Disconnect IEC-104, then turn high load off. Compare the station model and control centre. Afterwards reconnect.'],
    question:['Links stehen 65 A, rechts alte 110 A und die Verbindung ist getrennt. Ist der Stromsensor damit als defekt bewiesen?','The left shows 65 A, the right shows old 110 A, and the link is disconnected. Does this prove a faulty current sensor?'],
    answer:['Nein. Hier fehlt die Übertragung zur Leitstelle. Die linke Lernansicht liest das Modell über eine separate HTTP-Testschnittstelle; sie beweist keine intakte IEC-104-Verbindung. Nach Wiederverbindung gleicht eine Generalabfrage die aktuelle Sicht ab.','No. Here the control centre is missing updates. The left teaching view reads the model through a separate HTTP test interface; it does not prove that IEC-104 is working. After reconnecting, general interrogation updates the current view.'],
    job:['Im Beruf: Beobachtung, mögliche Ursache und bestätigten Befund auseinanderhalten.','At work: distinguish observation, possible cause and confirmed finding.']
  },
  {
    title:['8 · Datenpunkt prüfen','8 · Check a data point'],
    idea:['Eine Datenpunktliste ist das gemeinsame Wörterbuch von Station und Leitstelle: Bedeutung, Adresse, Typ, Einheit und Richtung müssen übereinstimmen.','A point list is the shared dictionary between station and control centre: meaning, address, type, unit and direction must agree.'],
    try:['Verfolge den Strompunkt: CA 1, IOA 1002, Typ M_ME_NC_1, Einheit A. Öffne Q1: 0 A. Schließe bei normaler Last: 65 A. Bei hoher Last: 110 A. Die Modellwerte sind bereits Ampere.','Trace the current point: CA 1, IOA 1002, type M_ME_NC_1, unit A. Open Q1: 0 A. Close at normal load: 65 A. High load: 110 A. Model values already represent amperes.'],
    question:['Reicht es, dass die Verbindung grün ist, um eine richtige Stromanzeige zu beweisen?','Does a green connection prove the current reading is correct?'],
    answer:['Nein. Adresse, Messort, Einheit, Skalierung und Qualität müssen ebenfalls stimmen. Ein erfundenes Beispiel: 0,5 A sekundär bei einem Wandler 200/1 A entsprechen 100 A primär. Diesen Faktor nicht zusätzlich auf unsere bereits skalierten Modellwerte anwenden.','No. Address, measurement location, unit, scaling and quality must also agree. An invented example: 0.5 A secondary from a 200/1 A transformer corresponds to 100 A primary. Do not apply that factor again to our already-scaled model values.'],
    job:['Im Beruf: für jeden Punkt Sollwert, beobachteten Wert und Prüfergebnis dokumentieren.','At work: record the expected value, observed value and test result for each point.']
  }
];

export default function ConceptCoach({lang,ready,position}){
  const [selected,setSelected]=useState(0),[revealed,setRevealed]=useState(false);
  const n=lang==='en'?1:0, pick=pair=>pair[n], topic=topics[selected];
  return <section className="panel coach" aria-label={pick(['Konzepttrainer','Concept coach'])}>
    <div className="panel-head"><div><p className="eyebrow">{pick(['ERST VERSTEHEN · DANN CODE LESEN','UNDERSTAND FIRST · READ CODE SECOND'])}</p><h2>{pick(['Konzepttrainer','Concept coach'])}</h2></div></div>
    <p className="hint">{pick(['Vorhersagen → ausprobieren → erklären. Die Übungen bedienen nichts automatisch.','Predict → try → explain. Exercises never operate controls automatically.'])}</p>
    <div className="coach-topics" role="group" aria-label={pick(['Lernthema','Learning topic'])}>{topics.map((item,i)=><button key={i} aria-pressed={i===selected} onClick={()=>{setSelected(i);setRevealed(false);}}>{pick(item.title)}</button>)}</div>
    <div className="coach-body"><div><h3>{pick(['Die Idee','The idea'])}</h3><p>{pick(topic.idea)}</p><p className="signal-path">{pick(['Anlage → Messung / Meldung → RTU → IEC-104 → Leitstelle → Anzeige','Plant → measurement / indication → RTU → IEC-104 → control centre → display'])}</p><p className="coach-job">{pick(topic.job)}</p></div><div><h3>{pick(['Im Modell ausprobieren','Try it in the model'])}</h3><p>{pick(topic.try)}</p><p className="coach-state">{pick(['Aktuelle Sicht: ','Current view: '])}{!ready?pick(['nicht synchronisiert; erst die Verbindung prüfen.','not synchronized; check the connection first.']):position===1?pick(['Q1 offen gemeldet.','Q1 reported open.']):position===2?pick(['Q1 geschlossen gemeldet.','Q1 reported closed.']):pick(['Q1 ohne eindeutige Endstellung.','Q1 has no definite end position.'])}</p><p><b>{pick(topic.question)}</b></p><button aria-expanded={revealed} onClick={()=>setRevealed(!revealed)}>{pick(revealed?['Erklärung ausblenden','Hide explanation']:['Erst überlegen · Erklärung zeigen','Think first · show explanation'])}</button>{revealed&&<p className="coach-answer" role="status">{pick(topic.answer)}</p>}</div></div>
    <p className="hint">{pick(['20-kV-Lehrmodell; keine Nachbildung einer realen Station.','20 kV teaching model; not a replica of a real station.'])}</p>
  </section>;
}
