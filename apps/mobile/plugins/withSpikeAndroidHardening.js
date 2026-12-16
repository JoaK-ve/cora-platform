// Config plugin de la prueba técnica Android de CORA.
//
// - Quita SYSTEM_ALERT_WINDOW de los manifiestos de depuración que genera la plantilla de Expo:
//   la prueba no necesita superponer ventanas y no se solicitan permisos no aprobados.
// - Limita las arquitecturas nativas compiladas a arm64-v8a (HONOR Magic5 Lite) y x86_64
//   (emulador, solo depuración) para acortar la compilación local.
const fs = require('fs');
const path = require('path');
const { withDangerousMod, withGradleProperties } = require('expo/config-plugins');

const DEBUG_SOURCE_SETS = ['debug', 'debugOptimized'];
const PERMISSION_LINE =
  /\s*<uses-permission android:name="android\.permission\.SYSTEM_ALERT_WINDOW"\s*\/>/g;

function withoutDebugOverlayPermission(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      for (const sourceSet of DEBUG_SOURCE_SETS) {
        const manifest = path.join(
          cfg.modRequest.platformProjectRoot,
          'app',
          'src',
          sourceSet,
          'AndroidManifest.xml',
        );
        if (fs.existsSync(manifest)) {
          const original = fs.readFileSync(manifest, 'utf8');
          fs.writeFileSync(manifest, original.replace(PERMISSION_LINE, ''));
        }
      }
      return cfg;
    },
  ]);
}

function withSpikeArchitectures(config) {
  return withGradleProperties(config, (cfg) => {
    const key = 'reactNativeArchitectures';
    cfg.modResults = cfg.modResults.filter(
      (item) => !(item.type === 'property' && item.key === key),
    );
    cfg.modResults.push({ type: 'property', key, value: 'arm64-v8a,x86_64' });
    return cfg;
  });
}

module.exports = function withSpikeAndroidHardening(config) {
  return withSpikeArchitectures(withoutDebugOverlayPermission(config));
};
