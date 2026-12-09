import { describe, expect, it } from 'vitest';

import rootPkg from '../../../package.json';
import appJson from '../app.json';
import appPkg from '../package.json';

// Política: docs/release/VERSIONING.md
const semver = /^(\d+)\.(\d+)\.(\d+)$/;

describe('versión de CORA', () => {
  it('usa SemVer y la misma versión en la raíz, la app y Expo', () => {
    expect(rootPkg.version).toMatch(semver);
    expect(appPkg.version).toBe(rootPkg.version);
    expect(appJson.expo.version).toBe(rootPkg.version);
  });

  it('deriva el versionCode de Android de la versión (MAJOR·10000 + MINOR·100 + PATCH)', () => {
    const [major = NaN, minor = NaN, patch = NaN] = rootPkg.version.split('.').map(Number);
    expect(appJson.expo.android.versionCode).toBe(major * 10000 + minor * 100 + patch);
  });
});
