import 'uikit-lit/styles/fleet-base';
import 'uikit-lit/styles/fleet-list';
import 'uikit-lit/styles/fleet-toolbar';
import 'uikit-lit/styles/fleet-workspace';
import 'uikit-lit/styles/fleet-dialog';
import '../node_modules/uikit-lit/dist/foundation/system-fonts.js';
import '../node_modules/uikit-lit/dist/components/templates/window.js';
import '../node_modules/uikit-lit/dist/components/atoms/button.js';
import '../node_modules/uikit-lit/dist/components/atoms/image-view.js';
import '../node_modules/uikit-lit/dist/components/atoms/icon-tile.js';
import '../node_modules/uikit-lit/dist/components/atoms/switch.js';
import '../node_modules/uikit-lit/dist/components/atoms/search-text-field.js';
import '../node_modules/uikit-lit/dist/components/atoms/text-field.js';
import '../node_modules/uikit-lit/dist/components/atoms/activity-indicator-view.js';
import '../node_modules/uikit-lit/dist/components/molecules/content-unavailable-view.js';
import { registerFleetSymbols } from 'uikit-lit/foundation';
import { UIImage } from '../node_modules/uikit-lit/dist/foundation/image.js';

// SF Symbols the approved card and the prototype use that the kit's open set does not bundle: the Fleet set
// (waveform, point.3.connected.trianglepath.dotted), then the three only DNS draws.
registerFleetSymbols();
const files = import.meta.glob('../node_modules/@phosphor-icons/core/assets/regular/{package,arrow-circle-up-right,list-bullets}.svg', {
  eager: true, query: '?raw', import: 'default',
});
const icons = {
  'shippingbox': 'package',
  'arrow.up.forward.circle': 'arrow-circle-up-right',
  'list.bullet.rectangle': 'list-bullets',
};
UIImage.registerBundledSvgSymbols(Object.fromEntries(
  Object.entries(icons).map(([name, file]) => [name, files['../node_modules/@phosphor-icons/core/assets/regular/' + file + '.svg']]),
));
