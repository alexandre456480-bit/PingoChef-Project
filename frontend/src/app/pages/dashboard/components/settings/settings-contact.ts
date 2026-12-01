export const settingsSupportEmail = 'pingochefcardapio@gmail.com';

export function settingsSupportLink(subject: string, body?: string) {
  return `mailto:${settingsSupportEmail}?subject=${encodeURIComponent(subject)}${body ? '&body=' + encodeURIComponent(body) : ''}`;
}

export function ownerInitials(name: string | null | undefined) {
  const words = name?.trim().split(/\s+/).filter(Boolean) ?? [];
  if (!words.length) return 'PC';
  return [words[0], ...(words.length > 1 ? [words.at(-1)!] : [])]
    .map(word => Array.from(word)[0]).join('').toLocaleUpperCase('pt-BR');
}
