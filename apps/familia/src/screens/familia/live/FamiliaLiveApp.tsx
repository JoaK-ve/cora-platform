import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ApiError, Client } from '../../../backend/api';
import { registerPush } from '../../../push/push';
import { colors } from '../../../theme/tokens';
import { TabBar } from '../../../ui/TabBar';
import { AlertasLiveScreen } from './AlertasLiveScreen';
import { CirculoLiveScreen } from './CirculoLiveScreen';
import { CreateFamilyScreen } from './CreateFamilyScreen';
import { LoginScreen } from './LoginScreen';
import { MapaLiveScreen } from './MapaLiveScreen';
import { useFamily } from './useFamily';

type Tab = 'mapa' | 'alertas' | 'circulo';

/** CORA Familia conectada al backend (Supabase en la nube). */
export function FamiliaLiveApp({ onSwitchProfile }: { onSwitchProfile?: () => void }) {
  const client = useMemo(() => new Client('familia'), []);
  const [, setVersion] = useState(0);
  const rerender = () => setVersion((v) => v + 1);

  if (!client.session) return <LoginScreen client={client} onDone={rerender} />;
  return (
    <SignedIn
      client={client}
      onLogout={() => {
        client.setSession(null);
        rerender();
      }}
      onSwitchProfile={onSwitchProfile}
    />
  );
}

function SignedIn({
  client,
  onLogout,
  onSwitchProfile,
}: {
  client: Client;
  onLogout: () => void;
  onSwitchProfile?: () => void;
}) {
  const { data, error, refresh } = useFamily(client);
  const [tab, setTab] = useState<Tab>('alertas');
  // Avisos push: se registra el token del teléfono al entrar (y en cada arranque, por si cambió).
  useEffect(() => {
    void registerPush(client);
  }, [client]);
  useEffect(() => {
    if (error instanceof ApiError && (error.status === 401 || error.code === 'no_session'))
      onLogout();
  }, [error, onLogout]);
  if (!data) return <View style={styles.root} />;
  if (!data.workspace)
    return <CreateFamilyScreen client={client} onDone={() => void refresh()} onLogout={onLogout} />;

  return (
    <View style={styles.root}>
      <View style={{ flex: 1 }}>
        {tab === 'mapa' && <MapaLiveScreen client={client} family={data} />}
        {tab === 'alertas' && <AlertasLiveScreen client={client} family={data} />}
        {tab === 'circulo' && (
          <CirculoLiveScreen
            client={client}
            family={data}
            refresh={refresh}
            onLogout={onLogout}
            onSwitchProfile={onSwitchProfile}
          />
        )}
      </View>
      <TabBar<Tab>
        active={tab}
        onChange={setTab}
        items={[
          { key: 'alertas', label: 'Alertas', icon: 'bell' },
          { key: 'mapa', label: 'Mapa', icon: 'map' },
          { key: 'circulo', label: 'Círculo', icon: 'users' },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: colors.ivory } });
