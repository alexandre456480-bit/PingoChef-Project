import codepoints from './emoji-codepoints.json';
import gastronomicIcons from './gastronomy-icon-registry.json';

const emojis = new Set(codepoints.map(code => `emoji-${code}`));
const gastronomy = new Set<string>(gastronomicIcons.flatMap(([concept, flat]) => [
  `2d-gastro-outline-${concept}`,
  ...(flat ? [`2d-gastro-flat-${concept}`] : []),
]));

export function validGastronomyIconKey(value: string): boolean {
  return !value.trim().startsWith('2d-gastro-') || gastronomy.has(value);
}

/** Only bounded catalog identifiers; emoji sequences must exist in Unicode 17. */
export function isHomeIconId(value: string): boolean {
  return validGastronomyIconKey(value) && (/^(2d|3d)-[a-z0-9-]{1,60}$/.test(value) || emojis.has(value));
}
