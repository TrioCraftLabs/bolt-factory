import { gameStorage } from './systems/save-store.js';
import { normalizeSaveEntries } from './systems/save-validation.js';

await gameStorage.initialize(normalizeSaveEntries);
await import('./ui/controller.js');
