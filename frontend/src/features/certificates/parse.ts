/** Where a typed certificate number, code or pasted check link goes. Null when there is nothing. */
export function verifyHref(input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  if (/^cert-\d{4}-\d{5,}$/i.test(value)) return `/verify?number=${value.toUpperCase()}`;
  const number = value.match(/\/verify\/?\?(?:.*&)?number=(cert-\d{4}-\d{5,})/i)?.[1];
  if (number) return `/verify?number=${number.toUpperCase()}`;
  const linked = value.match(/\/verify\/([^/?#\s]+)/)?.[1];
  return `/verify/${linked ?? encodeURIComponent(value)}`;
}
