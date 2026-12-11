import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ApiError, Client } from '../../../backend/api';
import { colors } from '../../../theme/tokens';
import { TabBar } from '../../../ui/TabBar';
import { AlertasLiveScreen } from './AlertasLiveScreen';
import { CirculoLiveScreen } from './CirculoLiveScreen';
import { CreateFamilyScreen } from './CreateFamilyScreen';
import { LoginScreen } from './LoginScreen';
import { useFamily } from './useFamily';

type Tab = 'alertas' | 'circulo';

/** CORA Familia conectada a Supabase local. */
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
          { key: 'circulo', label: 'Círculo', icon: 'users' },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: colors.ivory } });
