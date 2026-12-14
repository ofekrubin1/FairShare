// Picks the board class for a board's kind ("hat"): the couple with two rotations, or the hosting parents.
import { KidsBoard } from './board.js';
import { ParentsBoard } from './parents-board.js';

export const KINDS = { kids: KidsBoard, parents: ParentsBoard };
/** Boards created before there were two kinds have no kind: they are couples' boards. */
export const kindOf = cfg => cfg?.kind === 'parents' ? 'parents' : 'kids';
export const boardFor = (kind, cfg, events) => new KINDS[kind === 'parents' ? 'parents' : 'kids'](cfg, events);
