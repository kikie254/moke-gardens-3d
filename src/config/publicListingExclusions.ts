/**
 * Units whose advertised floor area/layout needs architect-approved drawings
 * before public pricing can be shown. Keep source records in project JSON;
 * this set only suppresses their public display.
 */
export const UNVERIFIED_FLOORPLAN_UNIT_IDS = new Set([
  'unit-a1-504',
  'unit-a3-601',
  'unit-b1-303',
  'unit-b3-701',
  'unit-b3-801',
])
