/**
 * Widget SOS nativo de CORA Protegido (solo esta app).
 *
 * Un AppWidgetProvider en Kotlin con un layout fijo (RemoteViews): se dibuja sin arrancar la app ni
 * JavaScript, que es lo que algunos lanzadores (Honor, Xiaomi) cortaban con la librería anterior.
 * Un toque abre cora-protegido://sos → cuenta atrás de 5 s en la app. La línea de estado la guarda
 * la app en SharedPreferences («cora_widget») mediante el módulo nativo cora-alarm.
 */
/* eslint-disable @typescript-eslint/no-require-imports -- plugin de Expo en CommonJS */
/* global require, module, __dirname */
const { copyFileSync, mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const kotlin = (pkg) => `package ${pkg}.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.widget.RemoteViews
import ${pkg}.R

/**
 * Widget SOS: un botón rojo que abre la cuenta atrás de CORA Protegido. Con 2 columnas o más se
 * dibuja en horizontal (círculo + texto) para que el estado no se corte.
 */
class SosWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    draw(context, manager, ids)
  }

  /** La app pide redibujar (nuevo estado) o se acaba de actualizar: se redibujan todos. */
  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    if (intent.action == REFRESH || intent.action == Intent.ACTION_MY_PACKAGE_REPLACED) {
      val manager = AppWidgetManager.getInstance(context)
      draw(context, manager, manager.getAppWidgetIds(ComponentName(context, SosWidgetProvider::class.java)))
    }
  }

  override fun onAppWidgetOptionsChanged(
    context: Context, manager: AppWidgetManager, id: Int, options: Bundle,
  ) {
    manager.updateAppWidget(id, views(context, isWide(manager, id)))
  }

  override fun onDisabled(context: Context) {
    prefs(context).edit().putBoolean("placed", false).apply()
  }

  companion object {
    const val REFRESH = "digital.joak.cora.WIDGET_REFRESH"

    fun draw(context: Context, manager: AppWidgetManager, ids: IntArray) {
      val at = java.text.SimpleDateFormat("dd/MM HH:mm", java.util.Locale.ROOT).format(java.util.Date())
      val edit = prefs(context).edit().putString("drawn_at", "$at (\${ids.size})")
      if (ids.isNotEmpty()) edit.putBoolean("placed", true)
      edit.apply()
      for (id in ids) manager.updateAppWidget(id, views(context, isWide(manager, id)))
    }

    fun prefs(context: Context) = context.getSharedPreferences("cora_widget", Context.MODE_PRIVATE)

    fun isWide(manager: AppWidgetManager, id: Int): Boolean =
      manager.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0) >= 150

    fun views(context: Context, wide: Boolean): RemoteViews {
      val layout = if (wide) R.layout.cora_sos_widget_wide else R.layout.cora_sos_widget
      val v = RemoteViews(context.packageName, layout)
      val status = prefs(context).getString("status", null) ?: "Toca para avisar a tu familia"
      v.setTextViewText(R.id.cora_widget_status, status)
      val open = Intent(Intent.ACTION_VIEW, Uri.parse("cora-protegido://sos"))
        .setPackage(context.packageName)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      val pi = PendingIntent.getActivity(
        context, 0, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
      v.setOnClickPendingIntent(R.id.cora_widget_root, pi)
      return v
    }
  }
}
`;

const LAYOUT = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/cora_widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/cora_widget_bg"
    android:gravity="center"
    android:orientation="vertical"
    android:padding="8dp"
    android:contentDescription="SOS de CORA. Toca para avisar a tu familia.">
    <TextView
        android:layout_width="56dp"
        android:layout_height="56dp"
        android:background="@drawable/cora_widget_circle"
        android:gravity="center"
        android:text="SOS"
        android:textColor="#FFFFFF"
        android:textSize="18sp"
        android:textStyle="bold" />
    <TextView
        android:id="@+id/cora_widget_status"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="4dp"
        android:gravity="center"
        android:maxLines="3"
        android:ellipsize="end"
        android:text="Toca para avisar a tu familia"
        android:textColor="#2B2B2B"
        android:textSize="11sp" />
</LinearLayout>
`;

const LAYOUT_WIDE = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/cora_widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/cora_widget_bg"
    android:gravity="center_vertical"
    android:orientation="horizontal"
    android:padding="12dp"
    android:contentDescription="SOS de CORA. Toca para avisar a tu familia.">
    <TextView
        android:layout_width="64dp"
        android:layout_height="64dp"
        android:background="@drawable/cora_widget_circle"
        android:gravity="center"
        android:text="SOS"
        android:textColor="#FFFFFF"
        android:textSize="22sp"
        android:textStyle="bold" />
    <LinearLayout
        android:layout_width="0dp"
        android:layout_height="wrap_content"
        android:layout_weight="1"
        android:layout_marginStart="12dp"
        android:orientation="vertical">
        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:maxLines="1"
            android:text="Avisar a mi familia"
            android:textColor="#B42828"
            android:textSize="15sp"
            android:textStyle="bold" />
        <TextView
            android:id="@+id/cora_widget_status"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="2dp"
            android:maxLines="3"
            android:ellipsize="end"
            android:text="Toca para avisar a tu familia"
            android:textColor="#2B2B2B"
            android:textSize="12sp" />
    </LinearLayout>
</LinearLayout>
`;

const BG = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#F5F2EA" />
    <corners android:radius="24dp" />
</shape>
`;

const CIRCLE = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="oval">
    <solid android:color="#D93A3A" />
</shape>
`;

const INFO = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="40dp"
    android:minHeight="40dp"
    android:targetCellWidth="2"
    android:targetCellHeight="2"
    android:resizeMode="horizontal|vertical"
    android:initialLayout="@layout/cora_sos_widget"
    android:previewImage="@drawable/cora_widget_preview"
    android:description="@string/cora_widget_description"
    android:updatePeriodMillis="0"
    android:widgetCategory="home_screen" />
`;

/** @type {import('expo/config-plugins').ConfigPlugin} */
module.exports = (config) => {
  const pkg = config.android?.package;
  if (!pkg) throw new Error('withSosWidget: falta android.package');
  config = withDangerousMod(config, [
    'android',
    (c) => {
      const main = join(c.modRequest.platformProjectRoot, 'app', 'src', 'main');
      const res = join(main, 'res');
      const code = join(main, 'java', ...pkg.split('.'), 'widget');
      for (const d of [
        code,
        join(res, 'layout'),
        join(res, 'drawable'),
        join(res, 'xml'),
        join(res, 'values'),
      ])
        mkdirSync(d, { recursive: true });
      writeFileSync(join(code, 'SosWidgetProvider.kt'), kotlin(pkg));
      writeFileSync(join(res, 'layout', 'cora_sos_widget.xml'), LAYOUT);
      writeFileSync(join(res, 'layout', 'cora_sos_widget_wide.xml'), LAYOUT_WIDE);
      writeFileSync(join(res, 'drawable', 'cora_widget_bg.xml'), BG);
      writeFileSync(join(res, 'drawable', 'cora_widget_circle.xml'), CIRCLE);
      writeFileSync(join(res, 'xml', 'cora_sos_widget_info.xml'), INFO);
      writeFileSync(
        join(res, 'values', 'cora_widget_strings.xml'),
        '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <string name="cora_widget_description" translatable="false">Toca para avisar a tu familia</string>\n</resources>\n',
      );
      copyFileSync(
        join(__dirname, '..', 'assets', 'widget-preview.png'),
        join(res, 'drawable', 'cora_widget_preview.png'),
      );
      return c;
    },
  ]);
  return withAndroidManifest(config, (c) => {
    const app = c.modResults.manifest.application?.[0];
    if (!app) return c;
    app.receiver = (app.receiver ?? []).filter(
      (r) => r.$['android:name'] !== '.widget.SosWidgetProvider',
    );
    app.receiver.push({
      $: {
        'android:name': '.widget.SosWidgetProvider',
        'android:exported': 'true',
        'android:label': 'SOS de CORA',
      },
      'intent-filter': [
        {
          action: [
            { $: { 'android:name': 'android.appwidget.action.APPWIDGET_UPDATE' } },
            { $: { 'android:name': 'android.intent.action.MY_PACKAGE_REPLACED' } },
          ],
        },
      ],
      'meta-data': [
        {
          $: {
            'android:name': 'android.appwidget.provider',
            'android:resource': '@xml/cora_sos_widget_info',
          },
        },
      ],
    });
    return c;
  });
};
