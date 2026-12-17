# markedit-minimap

A minimap along the right edge of [MarkEdit](https://github.com/MarkEdit-app/MarkEdit). It is a narrow copy of the document: each line is a mark, longer lines are longer marks, and headings are drawn in blue. A shaded band shows the part of the document on screen.

Click the map, or drag the band, to scroll. The wheel scrolls it too. **Extensions → Minimap** hides it.

## Install

In MarkEdit, open **Extensions → Actions → Install from URL…** and paste:

```
https://github.com/RobbK17/markedit-minimap/releases/download/v0.1.1/markedit-minimap.js
```

Restart MarkEdit when it asks. To install by hand, save that file as:

```
~/Library/Containers/app.cyan.markedit/Data/Documents/scripts/markedit-minimap.js
```

## Build

```bash
npm install
npm test
npm run build
```

The build copies `dist/markedit-minimap.js` to:

```
~/Library/Containers/app.cyan.markedit/Data/Documents/scripts/
```

Quit MarkEdit and open it again. `npm run build:check` builds without copying.
