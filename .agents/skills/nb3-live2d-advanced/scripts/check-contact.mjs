// Check hand/target screen observations; this is not a renderer or a tracker.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const header = 'frame\thand_x\thand_y\ttarget_x\ttarget_y';
const finite = n => typeof n === 'number' && Number.isFinite(n);

export function checkContact(tsv, first, last, refWidth, maxGap, minTravel) {
  if (![first, last].every(Number.isSafeInteger) || first < 0 || last - first < 2)
    throw Error('Use an inclusive, nonnegative window of at least three frames.');
  if (![refWidth, maxGap, minTravel].every(finite) || refWidth <= 0 || maxGap < 0 || minTravel <= 0)
    throw Error('Use positive reference width and movement threshold, and a nonnegative gap threshold.');
  const [head, ...rows] = tsv.replace(/\r?\n$/, '').split(/\r?\n/);
  if (head !== header) throw Error('Expected tab-separated header: ' + header);
  if (rows.length !== last - first + 1) throw Error('Specify every frame of the entire hold window.');
  let peakGap = -1, worstFrame = first, travel = 0, origin;
  rows.forEach((line, i) => {
    const cells = line.split('\t');
    if (cells.length !== 5 || cells.some(c => !c.trim() || !Number.isFinite(Number(c))))
      throw Error('Invalid measurement row ' + (i + 2));
    const [frame, handX, handY, targetX, targetY] = cells.map(Number);
    if (frame !== first + i) throw Error('Frame gap, duplicate or wrong order at ' + (first + i));
    if (!origin) origin = [targetX, targetY];
    const gap = Math.hypot(handX - targetX, handY - targetY) / refWidth;
    const distance = Math.hypot(targetX - origin[0], targetY - origin[1]) / refWidth;
    if (!finite(gap) || !finite(distance)) throw Error('Measurement overflow at frame ' + frame);
    if (gap > peakGap) { peakGap = gap; worstFrame = frame; }
    travel = Math.max(travel, distance);
  });
  const result = peakGap > maxGap ? 'SLIP' : travel < minTravel ? 'INCONCLUSIVE' : 'WITHIN_TOLERANCE';
  return { result, first, last, frames: rows.length, worstFrame, peakGap, targetTravel: travel };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [file, ...args] = process.argv.slice(2);
    if (!file || args.length !== 5 || args.some(s => !s.trim()))
      throw Error('Usage: node check-contact.mjs samples.tsv FIRST LAST REF_WIDTH_PX MAX_GAP_RATIO MIN_TARGET_TRAVEL_RATIO');
    const result = checkContact(readFileSync(file, 'utf8'), ...args.map(Number));
    console.log(JSON.stringify(result));
    process.exitCode = result.result === 'WITHIN_TOLERANCE' ? 0 : result.result === 'SLIP' ? 1 : 2;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
