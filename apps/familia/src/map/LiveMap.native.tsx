import { useEffect, useRef, useState, type ComponentType, type Ref } from 'react';
import { StyleSheet } from 'react-native';
import { WebView as RNWebView, type WebViewProps } from 'react-native-webview';

type Handle = { injectJavaScript: (js: string) => void };
// Los tipos de react-native-webview 14 (componente de clase) no encajan con los de React 19.3.
const WebView = RNWebView as unknown as ComponentType<WebViewProps & { ref?: Ref<Handle> }>;

import { MAP_HTML, type MapData } from './mapHtml';

/** Mapa real (Android): Leaflet en un WebView. */
export function LiveMap({ data }: { data: MapData }) {
  const ref = useRef<Handle>(null);
  const [ready, setReady] = useState(false);
  const json = JSON.stringify(data);
  useEffect(() => {
    if (ready) ref.current?.injectJavaScript(`window.coraUpdate(${json});true;`);
  }, [json, ready]);
  return (
    <WebView
      ref={ref}
      style={styles.map}
      originWhitelist={['*']}
      source={{ html: MAP_HTML, baseUrl: 'https://cora.app/' }}
      onMessage={(e) => e.nativeEvent.data === 'ready' && setReady(true)}
      javaScriptEnabled
      setSupportMultipleWindows={false}
    />
  );
}

const styles = StyleSheet.create({ map: { flex: 1, backgroundColor: '#F5F2EA' } });
