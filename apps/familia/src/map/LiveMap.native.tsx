import { useEffect, useRef, useState, type ComponentType, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView as RNWebView, type WebViewProps } from 'react-native-webview';

import { colors, radius, space } from '../theme/tokens';
import { AppText } from '../ui/primitives';
import { MAP_HTML, type MapData } from './mapHtml';

type Handle = { injectJavaScript: (js: string) => void };
// Los tipos de react-native-webview 14 (componente de clase) no encajan con los de React 19.3.
const WebView = RNWebView as unknown as ComponentType<WebViewProps & { ref?: Ref<Handle> }>;

/** Mapa real (Android): Leaflet en un WebView. */
export function LiveMap({ data }: { data: MapData }) {
  const ref = useRef<Handle>(null);
  const [ready, setReady] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const json = JSON.stringify(data);
  useEffect(() => {
    if (ready) ref.current?.injectJavaScript(`window.coraUpdate(${json});true;`);
  }, [json, ready]);
  return (
    <View style={styles.map}>
      <WebView
        ref={ref}
        style={styles.map}
        originWhitelist={['*']}
        source={{ html: MAP_HTML, baseUrl: 'https://cora.app/' }}
        userAgent="CORA/0.1 (app familiar; Android)"
        onMessage={(e) => {
          const m = e.nativeEvent.data;
          if (m === 'ready') setReady(true);
          else if (m === 'tiles-error') setProblem('No se pudo descargar el mapa. ¿Hay conexión?');
          else if (m.startsWith('error:')) setProblem(`Error del mapa: ${m.slice(6, 120)}`);
        }}
        onError={() => setProblem('No se pudo abrir el mapa.')}
        javaScriptEnabled
        setSupportMultipleWindows={false}
      />
      {problem && (
        <View style={styles.problem} pointerEvents="none">
          <AppText variant="caption" color={colors.amberText}>
            {problem}
          </AppText>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  map: { flex: 1, backgroundColor: '#F5F2EA' },
  problem: {
    position: 'absolute',
    top: 100,
    left: space.lg,
    right: space.lg,
    backgroundColor: colors.amberSoft,
    borderRadius: radius.md,
    padding: space.md,
  },
});
