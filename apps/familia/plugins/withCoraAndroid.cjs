/**
 * Ajustes nativos de los APK de prueba de CORA (Protegido y Familia):
 *
 * 1. Red: HTTP sin cifrar SOLO hacia 127.0.0.1/localhost, que es el extremo del túnel USB
 *    `adb reverse` hacia Supabase local en el portátil. Cualquier otro destino exige HTTPS.
 * 2. El APK debug lleva el código JavaScript dentro, así funciona sin el servidor de desarrollo
 *    (Metro) y se puede instalar y usar sin más herramientas.
 */
/* eslint-disable @typescript-eslint/no-require-imports -- plugin de Expo en CommonJS */
/* global require, module */
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const {
  withAndroidManifest,
  withAppBuildGradle,
  withDangerousMod,
} = require('expo/config-plugins');

const NETWORK_SECURITY_XML = `<?xml version="1.0" encoding="utf-8"?>
<!-- CORA (prueba): HTTP solo hacia el túnel USB local (adb reverse). Todo lo demás, HTTPS. -->
<network-security-config>
  <base-config cleartextTrafficPermitted="false" />
  <domain-config cleartextTrafficPermitted="true">
    <domain includeSubdomains="false">127.0.0.1</domain>
    <domain includeSubdomains="false">localhost</domain>
  </domain-config>
</network-security-config>
`;

/** @type {import('expo/config-plugins').ConfigPlugin} */
const withNetworkSecurity = (config) => {
  config = withDangerousMod(config, [
    'android',
    (c) => {
      const dir = join(c.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'xml');
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, 'network_security_config.xml'), NETWORK_SECURITY_XML);
      return c;
    },
  ]);
  return withAndroidManifest(config, (c) => {
    const app = c.modResults.manifest.application?.[0];
    if (app) {
      app.$['android:networkSecurityConfig'] = '@xml/network_security_config';
      // La configuración de red manda; se quita el permiso general de HTTP si lo hubiera.
      delete app.$['android:usesCleartextTraffic'];
    }
    return c;
  });
};

/** @type {import('expo/config-plugins').ConfigPlugin} */
const withEmbeddedBundle = (config) =>
  withAppBuildGradle(config, (c) => {
    const marker = 'debuggableVariants = [] // CORA: JS incluido también en debug';
    if (!c.modResults.contents.includes(marker)) {
      c.modResults.contents = c.modResults.contents.replace(
        /\nreact\s*\{\n/,
        (m) => `${m}    ${marker}\n`,
      );
      if (!c.modResults.contents.includes(marker))
        throw new Error('withCoraAndroid: no encuentro el bloque react { } de app/build.gradle');
    }
    return c;
  });

/** @type {import('expo/config-plugins').ConfigPlugin} */
module.exports = (config) => withEmbeddedBundle(withNetworkSecurity(config));
