/** How often the browser may report its place. In the bar a body is seen by a crowd and a report every 300 ms is plenty; in a round a shot is aimed at where a body is,
 * so the report goes at the pace of the browser's own 100 ms clock (a hair under it, so timer jitter never costs a whole tick). */
export const PAUSE = 300;
export const RAID_PAUSE = 85;
export const sendPause = (inRaid: boolean): number => (inRaid ? RAID_PAUSE : PAUSE);
