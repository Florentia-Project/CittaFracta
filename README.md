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
- **See its coat of arms and open its family tree** from the same note. In the tree, press a person for his or her years, offices and marriage. Two gold rings mark a marriage into another family: press them to go to the husband or wife in that family's tree.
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
- In a family tree, years are those on record. "About" marks a year reckoned from the family, at 32 years to a generation.
- A tie counts from the year in which a source first shows it.
- Chroniclers were not neutral. Dino Compagni was a White Guelph and took part in what he describes; read his judgements as his.

This is work in progress. Families, houses and ties are still being added and corrected.

## Sources and credits

The full bibliography is on the site: press **Sources**, or any citation in a note. The same list is in `data/sources.json`. In short:

**Chronicles and documents.** Dino Compagni, *Cronica*. Giovanni Villani, *Nuova cronica*, ed. Giuseppe Porta. The Cronica fiorentina (ed. Hartwig), Paolino Pieri, Simone della Tosa, Neri degli Strinati and Donato Velluti. *Il Libro di Montaperti*, ed. Cesare Paoli. The lists of priors by Sergio Raveggi. The magnate lists of 1293 and 1295, in Gaetano Salvemini, *Magnati e popolani*. *Le consulte della Repubblica fiorentina*, ed. Alessandro Gherardi.

**Studies.** Jacopo Bruttini, Guido Carocci, Robert Davidsohn, Silvia Diacciati, Enrico Faini, Edwin S. Hunt, Carol Lansing, John M. Najemy, Claudio Paolini, Simone Luigi Peruzzi, Sergio Tognetti and Andrea Zorzi.

**Family trees and coats of arms.** Most people come from the *Digital Sepoltuario*, ed. Anne Leader, Institute for Advanced Technology in the Humanities, University of Virginia, https://sepoltuario.iath.virginia.edu. Others, and many of the years, come from the lists of priors, the chronicles and this project's own research; the note on each person says which. The Sepoltuario's descriptions of the arms follow the Raccolta Ceramelli Papiani, Archivio di Stato di Firenze. The shields were drawn for this project. The animals, tree, wheel, keys, pear and swords inside them come from WappenWiki through Armoria and keep their licence, CC BY-NC-SA 3.0. See `tools/charges/CREDITS.md`.

**Maps.** Stefano Buonsignori, 1584: image Harvard Map Collection, placed on the modern map by Colin Rose. Satellite image: Esri World Imagery. Coordinates: Google Maps and © OpenStreetMap contributors.

**Letters and pictures.** Fondamento by Astigmatic and IM Fell Great Primer by Igino Marini, both under the SIL Open Font License. The dragon and the lion were made for the project with Google Gemini.

Wikipedia and pages on single buildings were used for some houses. Each is named in the footnote of the house.

## What is in this repository

```
index.html, index.tsx, App.tsx   the start of the page
features/living-card/            the scroll itself
  LivingCard.tsx                 the page: views, buttons, year line
  Panel.tsx                      the notes on a family, a sesto or an event
  Phone.tsx, Filters.tsx, Search.tsx, Scroll.tsx, Bits.tsx
  engine.ts, layout.ts, ink.ts   drawing and movement
  Tree.tsx, Arms.tsx             family trees and coats of arms
  Sources.tsx                    the bibliography, and the links from each citation
  model.ts                       reads the data and answers questions about it
  art/                           parchment, creatures, the 1584 map
  arms/families/, arms/sesti/    one editable SVG file for each coat of arms
data/research.json               the published data: families, parties, events, ties, people
data/trees.json                  the family trees up to about 1343
data/sources.json                the bibliography and the credits
data/arms.json                   the written description (blazon) of each coat of arms
data/districts.ts                the outlines of the districts
tools/draw-arms.ts               draws the SVG shields from their descriptions
tests/                           checks run on every change
.github/workflows/               tests, and publishing to the website
```

`data/research.json` holds only what the site shows. The research files and working notes behind it are not part of this repository.

## Change a coat of arms

Open the family's file in `features/living-card/arms/families/`, for example `donati.svg`, in Illustrator, Inkscape or any program that edits SVG. The layers have names. Save it under the same name and the site shows the new version. The drawing tool never replaces an existing file unless it is told to.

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
