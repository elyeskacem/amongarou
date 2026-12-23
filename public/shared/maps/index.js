import island from './island.js';
export const MAPS = { island };
export const mapById = (id) => MAPS[id] || island;
