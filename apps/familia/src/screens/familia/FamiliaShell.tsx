import { StyleSheet, View } from 'react-native';

import { unreadCount } from '../../data/mock';
import type { FamiliaTab } from '../../navigation/routes';
import { colors } from '../../theme/tokens';
import { TabBar } from '../../ui/TabBar';
import { AvisosScreen } from './AvisosScreen';
import { CirculoScreen } from './CirculoScreen';
import { FamiliaMapScreen } from './FamiliaMapScreen';

export function FamiliaShell({
  tab,
  onTabChange,
  onSwitchProfile,
}: {
  tab: FamiliaTab;
  onTabChange: (t: FamiliaTab) => void;
  onSwitchProfile: () => void;
}) {
  return (
    <View style={styles.root}>
      <View style={{ flex: 1 }}>
        {tab === 'mapa' && <FamiliaMapScreen onSwitchProfile={onSwitchProfile} />}
        {tab === 'avisos' && <AvisosScreen />}
        {tab === 'circulo' && <CirculoScreen onSwitchProfile={onSwitchProfile} />}
      </View>
      <TabBar<FamiliaTab>
        active={tab}
        onChange={onTabChange}
        items={[
          { key: 'mapa', label: 'Mapa', icon: 'map' },
          { key: 'avisos', label: 'Avisos', icon: 'bell', badge: unreadCount },
          { key: 'circulo', label: 'Círculo', icon: 'users' },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: colors.ivory } });
