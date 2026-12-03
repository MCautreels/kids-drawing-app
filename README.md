# 🖍️ Kleurplaten

Een kleur-app voor kinderen van 4 tot 10 jaar, gemaakt voor tablets (touch).
Het is een gewone webapp (HTML/CSS/JS, geen build-stap) die je op het beginscherm van een tablet kunt zetten en die offline werkt.

## Wat zit erin

- **16 kleurplaten**: kat, hond, vis, huis, auto, bloem, vlinder, raket, uil, schildpad, dino, kasteel, robot, ijsje, zeilboot en taart.
- **🎲 Verras me!**: generatoren die telkens een nieuwe tekening maken (mandala, monstertje, landschap). Met 🎲 op het kleurscherm krijg je meteen een volgende.
- **📷 Eigen tekening**: maak een foto van een kleurplaat op papier of kies een afbeelding. De app zet die om naar zwarte lijnen (schaduw en grijze achtergrond worden weggefilterd).
- **Gereedschap**: 🪣 emmer (vlak vullen), 🖌️ penseel, 🧽 gom, 3 diktes, 🌈 regenboogkleur, ↩️ ongedaan maken, 🗑️ opnieuw beginnen, 💾 bewaren of delen als foto.
- **🎯 Binnen de lijntjes** (staat standaard aan): het penseel kleurt alleen in het vlak waar je begon. Handig voor de kleinsten; tik om het uit te zetten.
- **Automatisch bewaard**: alles wordt op het toestel bewaard (IndexedDB) en verschijnt onder "⭐ Mijn tekeningen". Er is geen account of server nodig.
- Grote knoppen, icoontjes in plaats van tekst, bevestigingen met ✔️ en ✖️, zachte geluidjes (uit te zetten met 🔊). Zowel liggend als staand.

## Starten

Lokaal op je computer:

```bash
python3 -m http.server 8765
```

Open daarna http://localhost:8765.

### Op een tablet

De app moet via **https** bereikbaar zijn om te installeren en offline te werken. De makkelijkste manier is gratis hosting van deze map, bijvoorbeeld GitHub Pages, Netlify of Cloudflare Pages: sleep de map erin of push hem naar een repo.
Open de link op de tablet en kies:

- **iPad (Safari)**: Deel → *Zet op beginscherm*
- **Android (Chrome)**: menu ⋮ → *App installeren*

De app opent dan schermvullend zoals een gewone app. Tip: met *Begeleide toegang* (iPad) of *App vastzetten* (Android) kan je kind de app niet zomaar verlaten.

## Zelf tekeningen toevoegen

1. **In de app**: via "📷 Eigen tekening". Dat werkt het best met duidelijke, gesloten zwarte lijnen op een witte achtergrond.
2. **In de code** (komt dan voor iedereen in de lijst): voeg in `js/drawings.js` een regel toe:
   ```js
   add('id', 'Naam', `<circle cx="500" cy="500" r="200" ${W}/> ...`);
   ```
   Je tekent op een vlak van 1000×1000 en de lijnen zijn automatisch zwart en 10 dik. Met `${W}` krijgt een vorm een witte vulling, zodat hij bedekt wat eronder ligt. Teken van achter naar voor.
   Je kunt ook een SVG uit een tekenprogramma plakken (alleen de inhoud, zonder de `<svg>`-tag).

Verhoog na wijzigingen `VERSION` in `sw.js`, zodat tablets de nieuwe versie ophalen.

## Bestanden

| Bestand | Inhoud |
|---|---|
| `index.html` | schermen: galerij en kleurscherm |
| `css/style.css` | opmaak, tabletlayout (liggend en staand) |
| `js/drawings.js` | bibliotheek met lijntekeningen + generatoren |
| `js/app.js` | kleur-engine (vlakvulling, penseel, ongedaan maken), opslaan en uploaden |
| `js/store.js` | kleine IndexedDB-opslag |
| `sw.js`, `manifest.webmanifest`, `icons/` | installeerbaar en offline (PWA) |
