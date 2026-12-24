# Città Fracta

**The fractured city: the families of Florence and their parties, 1215–1343.**

Open it: **https://florentia-project.github.io/CittaFracta/** (computer or phone, nothing to install)

Città Fracta follows the families of medieval Florence year by year: which party each one stood with, where in the city it lived, and whom it was tied to by marriage, company, alliance or vendetta. It is made for researchers and students of medieval Italian history. Every statement on the scroll names its source.

## What you see

| View | What it shows |
|---|---|
| **The families** | Every family as a line of ink under its party. As the years pass, families change sides, split into branches, go into exile and come back. |
| **The city** | The same families at their houses, on Stefano Buonsignori's map of 1584, on today's satellite image, or on both with a sliding edge. |

- **Move through time** with the arrows, the play button or the year line at the bottom.
- **Press a family** to read its note: its party over the years, its house, its people, its ties, and the footnotes for each.
- **Press a sesto** (one of the six districts) to see who lived there and how the district was tied to the others.
- **Filter** by party, class or kind of tie, and search for a family by name.

### Words used

| Word | Meaning |
|---|---|
| Guelphs, Ghibellines | The two parties of the thirteenth century |
| White and Black Guelphs | The two sides of the split around the Cerchi and the Donati, from about 1300 |
| Sesto | One of the six districts of Florence before 1343 |
| Magnate | A family barred from high office by the Ordinances of Justice of 1293 |
| Consorteria | Families joined in one group for defence and property |

## How sure is it?

- A place on the map is marked **exact** (a known building) or **approximate** (a parish, a square or a street). A family without a known house is listed without a pin; nothing is guessed.
- A date the source does not give exactly is shown as "about".
- A tie counts from the year in which a source first shows it.
- Chroniclers were not neutral. Dino Compagni was a White Guelph and took part in what he describes; read his judgements as his.

This is work in progress. Families, houses and ties are still being added and corrected.

## Sources

**Chronicles and documents:** Dino Compagni, *Cronica*; Giovanni Villani, *Nuova Cronica*, ed. Giuseppe Porta; *Il Libro di Montaperti*, ed. Cesare Paoli (1889); the lists of priors, ed. Sergio Raveggi; the magnate lists of 1293 and 1295, in Gaetano Salvemini, *Magnati e popolani* (1899).

**Studies:** Guido Carocci, Robert Davidsohn, Silvia Diacciati, Enrico Faini, Carol Lansing, John M. Najemy, Claudio Paolini. The exact chapter or page stands in the footnote where it is used.

**Maps:** Stefano Buonsignori, 1584, georeferenced by Colin Rose, image Harvard Map Library. Satellite image: Esri World Imagery. Several coordinates: © OpenStreetMap contributors.

## What is in this repository

```
index.html, index.tsx, App.tsx   the start of the page
features/living-card/            the scroll itself
  LivingCard.tsx                 the page: views, buttons, year line
  Panel.tsx                      the notes on a family, a sesto or an event
  Phone.tsx, Filters.tsx, Search.tsx, Scroll.tsx, Bits.tsx
  engine.ts, layout.ts, ink.ts   drawing and movement
  model.ts                       reads the data and answers questions about it
  art/, arms/                    parchment, creatures, the 1584 map, arms of the districts
data/research.json               the published data: families, parties, events, ties, people
data/districts.ts                the outlines of the districts
tests/                           checks run on every change
.github/workflows/               tests, and publishing to the website
```

`data/research.json` holds only what the site shows. The research files and working notes behind it are not part of this repository.

## Run it on your own computer

You need [Node.js](https://nodejs.org) 20 or newer. No key or account is needed.

```
npm install
npm run dev      # then open http://localhost:3000/CittaFracta/
npm run build    # the finished site, in dist/
npm test         # the checks (first time: npx playwright install)
```

Every change on the `main` branch is published to the website automatically.

## Use and citation

No licence has been chosen yet, so all rights are reserved. To reuse the data or the code, please open an issue and ask.

> *Città Fracta: The Families of Florence, 1215–1343.* The Florentia Project. https://florentia-project.github.io/CittaFracta/ (accessed on …).

Found a mistake, or a source for a missing house? Please open an issue and name the source and page.
