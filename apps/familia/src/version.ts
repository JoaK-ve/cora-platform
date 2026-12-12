/** Versión visible en las apps: «Versión 0.3.0 · a1b2c3d · 2026-12-10 08:15 UTC». */
import appJson from '../app.json';

export const APP_VERSION = appJson.expo.version;
const build = process.env.EXPO_PUBLIC_CORA_BUILD;

export const versionLabel = (): string =>
  build ? `Versión ${APP_VERSION} · ${build}` : `Versión ${APP_VERSION}`;
