/** Solo el nombre de pila, para que quepa en una línea («Familiar está en ello»). */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}
