/**
 * Configuración de marca centralizada.
 *
 * "CORA" es un nombre provisional (DECISIONS.md, D-001). Cualquier texto visible
 * que mencione el nombre del producto debe leerlo de aquí, nunca escribirlo a mano
 * en la lógica de negocio, para poder renombrar el producto cambiando solo este archivo.
 */
export const brand = {
  /** Nombre provisional de la plataforma. */
  platformName: 'CORA',
  /** Primer producto de la plataforma. */
  firstProductName: 'CORA Familia',
  /** Empresa matriz. */
  companyName: 'JoaK Digital',
} as const;

export type Brand = typeof brand;
