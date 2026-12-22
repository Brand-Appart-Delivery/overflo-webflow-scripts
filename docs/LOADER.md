# Chargeur Webflow (main.js / main.css)

Le site Webflow charge `main.css` et `main.js` depuis jsDelivr, à la version
exacte du dernier deploy :

1. Le chargeur lit `version.json` sur `raw.githubusercontent.com` (sans cache
   navigateur, 5 minutes de cache max côté GitHub).
2. Il charge `https://cdn.jsdelivr.net/gh/MrLimmZ/Overflo-scripts@<version>/main.css`
   puis `.../main.js`. Chaque deploy a sa propre adresse (tag `vX.Y.Z`), donc
   aucun navigateur ne garde un ancien fichier.
3. Si `version.json` ne répond pas (1,5 s max), repli sur `@main`.
4. La page reste masquée (`html.is-styling`) jusqu'à l'arrivée de `main.css`,
   puis des polices (600 ms de plus au maximum), sinon le contenu s'affiche avec
   les seuls styles Webflow et saute quand `main.css` arrive. Limite : 2,5 s.

En staging (`*.webflow.io`), avec `FORCE_PROD = false`, le chargeur essaie
d'abord le serveur local (`npm run dev`) puis le tunnel, avec rechargement
automatique. Il ne retient un serveur de dev que si son `package.json` porte le
nom `overflo` : le port 3000 et le tunnel servent aussi les autres projets
(RockFi, Work'n'Share), dont le code est alors ignoré au profit de la production.

`npm run deploy` (scripts/deploy.js) écrit `version.json`, crée le tag, pousse
`main` et le tag, puis vérifie que jsDelivr sert les bons fichiers.

## Code à coller dans Webflow

Réglages du site → Custom code. Remplace les deux anciens scripts du chargeur
(celui des CSS et celui du JS).

### Head code

```html
<link href="https://cdn.jsdelivr.net" rel="preconnect" />

<!-- Page masquée jusqu'à l'arrivée de main.css et des polices (2,5 s max) : évite le saut de mise en page -->
<style>
  html.is-styling body {
    visibility: hidden;
  }
</style>

<script>
  (function () {
    const root = document.documentElement;
    const showPage = function () { root.classList.remove('is-styling'); };
    root.classList.add('is-styling');
    setTimeout(showPage, 2500);

    const FORCE_PROD = true;

    const PROJECT = 'overflo'; // « name » du package.json
    const REPO = 'MrLimmZ/Overflo-scripts';
    const DEV_ORIGINS = ['http://localhost:3000', 'https://dev.michelaxel.fr'];
    const VERSION_URL = 'https://raw.githubusercontent.com/' + REPO + '/main/version.json';
    const CDN = 'https://cdn.jsdelivr.net/gh/' + REPO + '@';

    const host = window.location.hostname;
    const isStaging = host === 'localhost' || host === '127.0.0.1' || host.endsWith('.webflow.io');

    function getProdVersion() {
      const ctrl = new AbortController();
      const timer = setTimeout(function () { ctrl.abort(); }, 1500);
      return fetch(VERSION_URL + '?t=' + Date.now(), { cache: 'no-store', signal: ctrl.signal })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) { return d && d.version ? d.version : 'main'; })
        .catch(function () { return 'main'; })
        .finally(function () { clearTimeout(timer); });
    }

    async function findDevOrigin() {
      if (FORCE_PROD || !isStaging) return null;
      for (const origin of DEV_ORIGINS) {
        // Délai max : Chrome peut demander l'accès au réseau local pour
        // localhost ; sans réponse, la requête attendrait indéfiniment.
        const ctrl = new AbortController();
        const timer = setTimeout(function () { ctrl.abort(); }, 1500);
        try {
          // Le serveur de dev doit être celui de CE projet (le tunnel sert
          // aussi les autres clients) : on compare le nom de son package.json
          const r = await fetch(origin + '/package.json', { cache: 'no-store', signal: ctrl.signal });
          const pkg = r.ok ? await r.json() : null;
          if (pkg && pkg.name === PROJECT) return origin;
          console.warn('[Overflo] Serveur de dev ignoré (' + origin + ') : projet ' + (pkg && pkg.name));
        } catch (e) {
        } finally {
          clearTimeout(timer);
        }
      }
      return null;
    }

    window.__overflo = (async function () {
      const dev = await findDevOrigin();
      if (dev) return { base: dev, dev: true };
      const version = await getProdVersion();
      return { base: CDN + version, version: version };
    })();

    window.__overflo.then(function (o) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = o.base + '/main.css';
      link.onerror = showPage;
      link.onload = function () {
        // Polices : 600 ms de plus au maximum.
        setTimeout(showPage, 600);
        requestAnimationFrame(function () { document.fonts.ready.then(showPage); });
      };
      document.head.appendChild(link);
      console.log('[Overflo] CSS :', link.href);
      if (o.dev) {
        try {
          new EventSource(o.base + '/esbuild').addEventListener('change', function () {
            location.reload();
          });
        } catch (e) {}
      }
    });
  })();
</script>
```

### Footer code (avant `</body>`)

```html
<script>
  (window.__overflo || Promise.resolve({ base: 'https://cdn.jsdelivr.net/gh/MrLimmZ/Overflo-scripts@main' }))
    .then(function (o) {
      const script = document.createElement('script');
      script.src = o.base + '/main.js';
      document.body.appendChild(script);
      console.log('[Overflo] JS :', script.src);
    });
</script>
```
