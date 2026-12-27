/** Arquitectura de navegación: dos experiencias separadas por perfil, sin pantallas compartidas
 * entre ellas salvo el selector de perfil (que en el producto lo sustituirá el inicio de sesión
 * y el rol del miembro, decidido en el servidor). */
export type Profile = 'protegido' | 'familia';
export type FamiliaTab = 'mapa' | 'avisos' | 'circulo';

export type Route =
  { name: 'selector' } | { name: 'protegido' } | { name: 'familia'; tab: FamiliaTab };

/** Ruta inicial a partir de la URL en la web (para revisión y capturas): `?perfil=familia`. */
export function initialRoute(search: string | undefined): Route {
  const params = new URLSearchParams(search ?? '');
  const perfil = params.get('perfil');
  if (perfil === 'protegido') return { name: 'protegido' };
  if (perfil === 'familia') {
    const tab = params.get('tab');
    return { name: 'familia', tab: tab === 'avisos' || tab === 'circulo' ? tab : 'mapa' };
  }
  return { name: 'selector' };
}
