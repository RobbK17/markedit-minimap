import { EditorView } from '@codemirror/view';

export const MINIMAP_WIDTH = 64;

export const minimapTheme = EditorView.baseTheme({
  '&:has(.cm-minimap) > .cm-scroller': {
    marginRight: `${MINIMAP_WIDTH}px`,
  },
  '.cm-minimap': {
    position: 'absolute',
    right: '0',
    width: `${MINIMAP_WIDTH}px`,
    zIndex: '6',
    boxSizing: 'border-box',
    cursor: 'pointer',
    userSelect: 'none',
    touchAction: 'none',
  },
  '&light .cm-minimap': {
    backgroundColor: '#f3f3f3',
    borderLeft: '1px solid #e5e5e5',
  },
  '&dark .cm-minimap': {
    backgroundColor: '#181818',
    borderLeft: '1px solid #2b2b2b',
  },
  '.cm-minimap canvas': {
    position: 'absolute',
    inset: '0',
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
  },
});
