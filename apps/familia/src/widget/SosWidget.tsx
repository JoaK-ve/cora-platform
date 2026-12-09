import { FlexWidget, TextWidget } from 'react-native-android-widget';

import { SOS_URI, widgetStatus, type WidgetState } from './sos';

/** Widget 2×2: círculo rojo «SOS» y una línea de estado. Todo él es un único botón. */
export function SosWidget({ state }: { state: WidgetState | null }) {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: SOS_URI }}
      accessibilityLabel="SOS de CORA. Toca para avisar a tu familia."
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: '#F5F2EA',
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 8,
      }}
    >
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: SOS_URI }}
        style={{
          height: 96,
          width: 96,
          borderRadius: 48,
          backgroundColor: '#D93A3A',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <TextWidget text="SOS" style={{ fontSize: 30, fontWeight: 'bold', color: '#FFFFFF' }} />
      </FlexWidget>
      <TextWidget
        text="Toca para avisar a tu familia"
        style={{ fontSize: 13, fontWeight: 'bold', color: '#2B2B2B', marginTop: 6 }}
      />
      <TextWidget
        text={widgetStatus(state)}
        maxLines={2}
        style={{ fontSize: 11, color: '#6B6B6B', textAlign: 'center' }}
      />
    </FlexWidget>
  );
}
