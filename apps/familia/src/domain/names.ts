/** Solo el nombre de pila, para que quepa en una línea («Familiar está en ello»). */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

/** Iniciales para el círculo del perfil sin foto («Ana María» → «AM», «Mamá» → «M»). */
export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.slice(0, 2).map((p) => p[0] ?? '');
  return letters.join('').toUpperCase() || '?';
}

/** Enlace para marcar un teléfono («+34 600 11 22 33» → «tel:+34600112233»). */
export function telUri(phone: string): string {
  return `tel:${phone.replace(/[^0-9+]/g, '')}`;
}
