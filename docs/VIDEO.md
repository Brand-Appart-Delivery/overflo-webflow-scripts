# Vidéos décoratives — référence

Les vidéos du site (muettes, fond transparent) sont de vraies balises `<video>` posées dans Webflow Designer. Le script ne les crée pas : il lit leurs attributs `data-video-*` et gère le chargement, la lecture, les pauses et les reprises.

Fichier source : `src/components/decorative-videos.js`

---

## Une vidéo dans le Designer

Un élément personnalisé (Custom Element) `video`, avec deux éléments `source` à l'intérieur. La classe se pose normalement, dans le panneau Style.

```
video                    classe Webflow habituelle
  poster                 URL de l'image affichée avant la lecture (Assets)
  playsinline
  preload                none
  aria-hidden            true
  data-video-trigger     visible | manual     ← obligatoire, c'est lui que le script cherche
  data-video-…           options ci-dessous

  source                 1. Safari, toujours en premier
    src                  URL du .mov (Assets)
    type                 video/mp4; codecs=hvc1
  source                 2. autres navigateurs
    src                  URL du .webm (Assets)
    type                 video/webm
```

- **Changer une vidéo** : importer les deux fichiers dans Assets, copier leurs URL, remplacer les deux `src`, et le `poster` si l'image change.
- **Ajouter une vidéo** : copier-coller une vidéo existante, puis changer les URL et la classe. Webflow refuse d'ajouter à la main certains attributs (`poster`, `muted`…) ; en copiant l'élément, ils suivent.
- Le script coupe toujours le son, même sans `muted`.
- Si la vidéo ne charge pas, ou si le visiteur a demandé moins d'animations (`prefers-reduced-motion`), l'affiche reste visible.

### Composant « Reinsurance Card »

La vidéo est déjà dans le composant. Dans les propriétés de la carte, groupe **Video** :

| Propriété | Rôle |
|---|---|
| Show Video | affiche la vidéo |
| Show Image | affiche l'image : à désactiver quand la carte a une vidéo |
| Video Poster | URL de l'image affichée avant la lecture |
| Video URL | fichier .webm |
| Video URL (hevc) | fichier .mov |
| Video Loop, Video Replay, Video Delay, Video Loop Delay | mêmes options que ci-dessous |

Video Loop désactivé : la vidéo se joue une fois et reste sur sa dernière image. Video Loop Delay ne sert que si Video Loop est activé.

Pour une carte avec vidéo : Show Video activé, Show Image désactivé. Si les deux restent activés, le site n'affiche que la vidéo, mais le Designer montre les deux.

---

## Options — posées sur la `<video>`

| Attribut | Rôle | Valeurs | Défaut |
|---|---|---|---|
| `data-video-id` | Identifiant pour piloter la vidéo depuis un autre module ou un bouton | texte libre | auto-généré (`video-1`, `video-2`…) |
| `data-video-trigger` | Mode de déclenchement | `visible` / `manual` | `visible` |
| `data-video-autoplay` | Lecture automatique (mode `visible` uniquement) | `true` / `false` | `true` |
| `data-video-loop` (alias `data-video-infinite`) | `true` : boucle (sans pause, sauf `data-video-loop-delay`). `false` : joue une seule fois et reste sur la dernière image | `true` / `false` | `true` |
| `data-video-loop-delay` | Pause entre deux lectures, en ms. Sans effet si `data-video-loop="false"` | nombre (ms) | `0` |
| `data-video-lazy` | Coupe la lecture hors viewport (mode `visible`) | `true` / `false` | `true` |
| `data-video-threshold` | Part de la vidéo qui doit être visible pour lancer la lecture (mode `visible`). Une vidéo n'est jamais lancée hors écran, même en autoplay. | nombre de `0` à `1` | `0.2` si `data-video-loop="false"`, sinon `0` |
| `data-video-delay` | Délai en ms avant lecture, après un `trigger()` | nombre (ms) | `0` |
| `data-video-loop-start` | Temps (secondes) où repart la boucle après l'intro | nombre (s) | — |
| `data-video-loop-end` | Temps (secondes) où la boucle revient à `loop-start` | nombre (s) | — |
| `data-video-replay` | Rejoue l'intro depuis 0 à chaque nouveau `trigger()` | `true` / `false` | `true` |

Une vidéo ne se charge qu'à l'approche de sa section, et se met en pause hors écran.

Sur la home, seules les vidéos du hero et des 4 étapes bouclent (`data-video-loop="true"`). Elles commencent et finissent sur le même écran vide : la boucle ne se voit pas. Les autres se jouent une fois.

Si le téléphone refuse la lecture automatique (iPhone en économie d'énergie), une vidéo en boucle montre son affiche, les autres leur dernière image, jusqu'au premier toucher.

Si `data-video-loop-start`/`data-video-loop-end` ne sont pas définis, le comportement de bouclage reste simple (`video.loop` natif, piloté par `data-video-loop`).

---

## Attributs — posés sur un bouton de contrôle

N'importe quel élément cliquable peut devenir un contrôle play/pause/toggle pour une vidéo précise, sans JS à écrire :

| Attribut | Rôle | Valeurs | Défaut |
|---|---|---|---|
| `data-video-control` | ID de la vidéo à cibler (doit matcher `data-video-id`) | texte libre | — |
| `data-video-action` | Action déclenchée au clic | `play` / `pause` / `toggle` | `toggle` |

Le bouton reçoit automatiquement la classe `is-playing`, synchronisée en temps réel avec l'état réel de la vidéo (utile pour un swap d'icône play/pause en CSS) :

```scss
[data-video-control] .icon-play { display: block; }
[data-video-control] .icon-pause { display: none; }
[data-video-control].is-playing .icon-play { display: none; }
[data-video-control].is-playing .icon-pause { display: block; }
```

---

## Mode `visible` (défaut)

Comportement autonome, sans code additionnel : la vidéo joue/pause automatiquement selon sa présence dans le viewport (si `data-video-lazy` n'est pas à `false`), démarre en autoplay si `data-video-autoplay` n'est pas à `false`.

Cas d'usage : décor purement visuel, sans lien avec une logique de section ou de scroll précis (ex: petite animation en fond d'une carte).

---

## Mode `manual`

La vidéo ne joue jamais toute seule. Un autre module doit récupérer son contrôleur et l'orchestrer explicitement :

```javascript
import { getVideoController } from "../components/decorative-videos.js";

const controller = getVideoController("mon-id-video");
```

### API du contrôleur

| Méthode | Effet |
|---|---|
| `trigger()` | Lance la lecture (après le délai configuré). Repart de 0 si `replay=true` ou si l'intro n'a jamais joué. |
| `reset()` | Remet tout à zéro sans jouer. Un futur `trigger()` rejouera l'intro depuis le début. |
| `close()` | Met en pause immédiatement, sans réinitialiser l'état intro/boucle. |
| `play()` | Lecture directe, sans logique de délai/replay. |
| `pause()` | Pause directe. |
| `toggle()` | Bascule play/pause selon l'état actuel. |
| `isPlaying()` | Retourne `true`/`false`. |

### Exemple — section pilotée par le scroll

```javascript
import { getVideoController } from "../components/decorative-videos.js";

export function initProductSection(root = document) {
  const section = root.querySelector(".product-section");
  if (!section) return;

  const controller = getVideoController("product-hero-video");
  if (!controller) return;

  ScrollTrigger.create({
    trigger: section,
    start: "top center",
    end: "bottom center",
    onEnter: () => controller.trigger(),      // entre dans la section en scrollant vers le bas
    onEnterBack: () => controller.trigger(),  // revient dans la section en remontant
    onLeaveBack: () => controller.reset(),    // quitte par le haut : prêt à rejouer au retour
    onLeave: () => controller.close(),        // quitte par le bas : ferme proprement
  });
}
```

Correspondance avec le scénario "section produit" :

1. **Animation de section → vidéo après délai** : `onEnter` appelle `trigger()`, qui attend `data-video-delay` ms.
2. **Intro jouée une fois puis boucle sur une plage** : dès la première fin de lecture (`ended`), si `loop-start`/`loop-end` sont définis, la vidéo revient à `loop-start` et boucle indéfiniment entre les deux bornes.
3. **Remonter puis revenir sur la section** : `onLeaveBack` appelle `reset()` (état remis à zéro) ; `onEnterBack` rappelle `trigger()`, qui rejoue donc l'intro depuis le début.
4. **Animation de fermeture** : `onLeave` appelle `close()`, qui coupe la lecture proprement.

---

## Ordre d'exécution requis dans `core/modules.js`

```javascript
// src/core/modules.js
export const PAGE_MODULES = [
  initDecorativeVideos, // 1. tout en premier : donne un controller à chaque <video>
  initVideoControls,    // 2. juste après : câble les boutons play/pause/toggle

  // 3. tous les autres modules ensuite (ils demandent les controllers)
  initRichTextCollapse,
  // ...
];
```

`initDecorativeVideos` vide ses maps internes (`controllers`, `videosById`) à chaque appel — sûr à rappeler à chaque transition Barba sans accumuler de références mortes vers des éléments retirés du DOM.

---

## Format vidéo et transparence

- **.mov (HEVC avec alpha)** : Safari, iPhone, iPad.
- **.webm (VP9 avec alpha)** : Chrome, Firefox, Edge.
- **MP4/H.264** : jamais de transparence.
- **Ne pas utiliser l'élément « Background Video » de Webflow** : il convertit le fichier et perd la transparence. L'élément « Video » n'accepte que YouTube et Vimeo.

Les fichiers importés dans Assets ne sont pas convertis : la transparence est conservée.

### Conversion MOV alpha → WebM alpha (ffmpeg)

```bash
ffmpeg -i source.mov -c:v libvpx-vp9 -pix_fmt yuva420p -auto-alt-ref 0 -an -crf 30 -b:v 0 -vf scale=800:-1 sortie.webm
```

- `-pix_fmt yuva420p` : préserve le canal alpha (obligatoire).
- `-auto-alt-ref 0` : requis par VP9 quand l'alpha est activé.
- `-an` : retire l'audio (vidéo décorative silencieuse).
- `-crf 30 -b:v 0` : qualité constante, ajuster entre 26 (meilleure qualité) et 35+ (plus léger).

---

## Ancienne méthode : image + `data-video-source`

Encore acceptée : une `<img>` qui porte `data-video-source` (URL du .webm) et `data-video-source-hevc` (URL du .mov) est remplacée par une `<video>` au chargement. À éviter pour les nouvelles vidéos.

---

## Exemple complet — section produit avec intro + boucle + contrôle manuel

**Sur la `<video>`, dans Webflow (Custom Attributes) :**

```
data-video-trigger     = manual
data-video-id           = product-hero-video
data-video-delay        = 600
data-video-loop-start   = 2.5
data-video-loop-end     = 6
data-video-replay       = true
```

**Sur un bouton pause/lecture à côté :**

```
data-video-control = product-hero-video
data-video-action  = toggle
```

**JS de la section (nouveau fichier, ex. `product-section.js`) :**

```javascript
import { getVideoController } from "../components/decorative-videos.js";

export function initProductSection(root = document) {
  const section = root.querySelector(".product-section");
  const controller = getVideoController("product-hero-video");
  if (!section || !controller) return;

  ScrollTrigger.create({
    trigger: section,
    start: "top center",
    end: "bottom center",
    onEnter: () => controller.trigger(),
    onEnterBack: () => controller.trigger(),
    onLeaveBack: () => controller.reset(),
    onLeave: () => controller.close(),
  });
}
```