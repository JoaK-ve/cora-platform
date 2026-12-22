/**
 * Alertas de medicación (0.9.0), solo CORA Protegido: pantalla grande, alarmas propias del móvil y
 * lo que las vuelve a poner al reiniciar o cambiar la hora. El código está en modules/cora-alarm;
 * se declara aquí para que CORA Familia no lleve estos permisos.
 */
/* eslint-disable @typescript-eslint/no-require-imports -- plugin de Expo en CommonJS */
/* global require, module */
const { withAndroidManifest } = require('expo/config-plugins');

const PKG = 'digital.joak.cora.alarm';
const PERMISSIONS = [
  // Alarma a la hora exacta: Android 13+ la concede al instalar a las apps de alarma o recordatorio.
  { name: 'android.permission.USE_EXACT_ALARM' },
  { name: 'android.permission.SCHEDULE_EXACT_ALARM', max: '32' },
  { name: 'android.permission.RECEIVE_BOOT_COMPLETED' },
];
const REARM = ['BOOT_COMPLETED', 'MY_PACKAGE_REPLACED', 'TIME_SET', 'TIMEZONE_CHANGED'];

/** @type {import('expo/config-plugins').ConfigPlugin} */
module.exports = (config) =>
  withAndroidManifest(config, (c) => {
    const manifest = c.modResults.manifest;
    const app = manifest.application?.[0];
    if (!app) throw new Error('withMedication: manifiesto sin <application>');
    const without = (list, names) =>
      (list ?? []).filter((x) => !names.includes(x.$['android:name']));

    manifest['uses-permission'] = [
      ...without(
        manifest['uses-permission'],
        PERMISSIONS.map((p) => p.name),
      ),
      ...PERMISSIONS.map((p) => ({
        $: { 'android:name': p.name, ...(p.max ? { 'android:maxSdkVersion': p.max } : {}) },
      })),
    ];
    app.activity = [
      ...without(app.activity, [`${PKG}.MedAlarmActivity`]),
      {
        $: {
          'android:name': `${PKG}.MedAlarmActivity`,
          'android:exported': 'false',
          'android:excludeFromRecents': 'true',
          'android:launchMode': 'singleTask',
          'android:taskAffinity': `${PKG}.med`,
          'android:showWhenLocked': 'true',
          'android:turnScreenOn': 'true',
          'android:screenOrientation': 'portrait',
          'android:theme': '@android:style/Theme.DeviceDefault.Light.NoActionBar',
        },
      },
    ];
    app.receiver = [
      ...without(app.receiver, [`${PKG}.MedReceiver`]),
      {
        $: { 'android:name': `${PKG}.MedReceiver`, 'android:exported': 'false' },
        'intent-filter': [
          { action: REARM.map((a) => ({ $: { 'android:name': `android.intent.action.${a}` } })) },
        ],
      },
    ];
    app.service = [
      ...without(app.service, [`${PKG}.MedAnswerService`]),
      {
        // Como en CoraMessagingService: lint no ve la clase base (React Native es solo de
        // compilación en el módulo) y cree que no es un Service.
        $: {
          'android:name': `${PKG}.MedAnswerService`,
          'android:exported': 'false',
          'tools:ignore': 'Instantiatable',
        },
      },
    ];
    manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
    return c;
  });
