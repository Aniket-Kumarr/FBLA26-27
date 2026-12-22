/**
 * A repeatable "random" number from 0 to 1 for a piece of text. The same name always gives
 * the same number, so a listing's building looks the same on every visit and every device.
 */
export function seeded(text: string, salt = 0) {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
