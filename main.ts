import { Compartment } from '@codemirror/state';
import { MarkEdit } from 'markedit-api';
import { documentMinimap } from './src/minimap';
import { minimapTheme } from './src/theme';

const visibility = new Compartment();
let shown = true;

MarkEdit.addExtension([
  minimapTheme,
  visibility.of(documentMinimap),
]);

MarkEdit.onEditorReady((view) => {
  if (!shown) {
    view.dispatch({ effects: visibility.reconfigure([]) });
  }
});

MarkEdit.addMainMenuItem({
  title: 'Minimap',
  state: () => ({ isSelected: shown }),
  action: () => {
    shown = !shown;
    const view = MarkEdit.editorView;
    if (!view) return;
    view.dispatch({
      effects: visibility.reconfigure(shown ? documentMinimap : []),
    });
  },
});
