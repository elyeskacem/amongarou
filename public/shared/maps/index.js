import island from './island.js';
import station from './station.js';
import ship from './ship.js';
// To add a map, write its data file and list it here. Nothing else needs to change.
export const MAPS = { island, station, ship };
export const mapById = (id) => (Object.hasOwn(MAPS, id) ? MAPS[id] : island);
