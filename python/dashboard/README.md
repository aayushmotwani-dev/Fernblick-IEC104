# Dashboard

**Deutsch** | [English](#english)

Die Oberfläche der Leitstelle in React. Sie wird mit esbuild gebaut und gibt es in zwei Versionen:

| Befehl | Ergebnis | Wofür |
| --- | --- | --- |
| `npm run build` | `dist/` | Für `master.py`. Die Seite holt ihre Daten über `/api/` von der Python-Leitstelle. |
| `npm run build:online` | `online-dist/` | Für GitHub Pages. Station und Leitstelle laufen dann nur im Browser (`online.js`). |

`dist/` ist im Repository enthalten, damit die Python-Demo ohne Node.js läuft. Nach Änderungen hier bitte neu bauen:

```sh
npm ci
npm run build
```

## Dateien

| Datei | Inhalt |
| --- | --- |
| `src.jsx` | Hauptseite: Messwerte, Schaltbild, Befehle, Protokoll |
| `architecture.jsx` | Bild, das zeigt, welche Daten gerade wohin gehen |
| `api.js` | Verbindung zur Leitstelle oder zur Online-Simulation |
| `online.js` | Station und Leitstelle für die Online-Version |
| `i18n.js` | Texte auf Deutsch und Englisch |
| `style.css` | Aussehen |
| `build.mjs` | Build-Skript für beide Versionen |
| `online.test.mjs` | Tests |

## Tests

```sh
npm test
```

5 Tests vergleichen die Online-Version mit Telegrammen, die mit der Python-Version aufgezeichnet wurden.

---

<a id="english"></a>

## English

The React dashboard for the control center, bundled with esbuild.

- `npm run build` creates `dist/`, served by `master.py` and talking to the Python control center over `/api/`. `dist/` is committed so the Python demo runs without Node.js. Rebuild it after any change here.
- `npm run build:online` creates `online-dist/` for GitHub Pages, where `online.js` runs the station and control center entirely in the browser.
- `npm test` runs 5 tests that compare the online version against telegrams recorded from the Python version.
