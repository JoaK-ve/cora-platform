import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ApiError, Client } from '../../../backend/api';
import { flushSignOut, registerPush, signOutPush } from '../../../push/push';
import { colors } from '../../../theme/tokens';
import { TabBar } from '../../../ui/TabBar';
import { AlertasLiveScreen } from './AlertasLiveScreen';
import { CirculoLiveScreen } from './CirculoLiveScreen';
import { CuidadoScreen } from './CuidadoScreen';
import { CreateFamilyScreen } from './CreateFamilyScreen';
import { LoginScreen } from './LoginScreen';
import { MapaLiveScreen } from './MapaLiveScreen';
import { PeopleSummary } from './PeopleSummary';
import { useFamily } from './useFamily';

type Tab = 'inicio' | 'mapa' | 'cuidado' | 'familia';

/** CORA Familia conectada al backend (Supabase en la nube). */
export function FamiliaLiveApp({ onSwitchProfile }: { onSwitchProfile?: () => void }) {
  const client = useMemo(() => new Client('familia'), []);
  const [, setVersion] = useState(0);
  const rerender = () => setVersion((v) => v + 1);

  // Sesión cerrada sin conexión: se insiste hasta que el servidor dé de baja este teléfono.
  const signedOut = !client.session;
  useEffect(() => {
    if (!signedOut) return;
    const id = setInterval(() => void flushSignOut(), 15_000);
    void flushSignOut();
    return () => clearInterval(id);
  }, [signedOut]);

  if (!client.session) return <LoginScreen client={client} onDone={rerender} />;
  return (
    <SignedIn
      client={client}
      onLogout={() => {
        signOutPush(client);
        rerender();
      }}
      // La sesión caducó sin que nadie la cerrara: el teléfono sigue recibiendo los SOS.
      onExpired={() => {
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
  onExpired,
  onSwitchProfile,
}: {
  client: Client;
  onLogout: () => void;
  onExpired: () => void;
  onSwitchProfile?: () => void;
}) {
  const { data, error, refresh } = useFamily(client);
  const [tab, setTab] = useState<Tab>('inicio');
  const [fullScreen, setFullScreen] = useState(false);
  const [mapFocus, setMapFocus] = useState<string | null>(null);
  const openMap = (personId: string) => {
    setMapFocus(personId);
    setTab('mapa');
  };
  // Avisos push: se registra el token del teléfono al entrar (y en cada arranque, por si cambió).
  useEffect(() => {
    let retry: ReturnType<typeof setTimeout> | undefined;
    let gone = false;
    const run = async () => {
      const state = await registerPush(client).catch(() => 'unavailable' as const);
      // Sin red al entrar: se insiste, porque sin el alta no llegan los SOS a este teléfono.
      if (state === 'unavailable' && !gone) retry = setTimeout(() => void run(), 30_000);
    };
    void run();
    return () => {
      gone = true;
      clearTimeout(retry);
    };
  }, [client]);
  useEffect(() => {
    if (error instanceof ApiError && (error.status === 401 || error.code === 'no_session'))
      onExpired();
  }, [error, onExpired]);
  if (!data) return <View style={styles.root} />;
  if (!data.workspace)
    return <CreateFamilyScreen client={client} onDone={() => void refresh()} onLogout={onLogout} />;

  const activeSos = data.recentSos.filter(
    (e) => e.status === 'received' || e.status === 'accepted',
  ).length;
  return (
    <View style={styles.root}>
      <View style={{ flex: 1 }}>
        {tab === 'inicio' && (
          <AlertasLiveScreen
            client={client}
            family={data}
            title="Inicio"
            top={<PeopleSummary client={client} family={data} onOpenMap={openMap} />}
          />
        )}
        {tab === 'mapa' && <MapaLiveScreen client={client} family={data} initialFocus={mapFocus} />}
        {tab === 'cuidado' && (
          <CuidadoScreen
            client={client}
            family={data}
            onOpenMap={openMap}
            onFullScreen={setFullScreen}
          />
        )}
        {tab === 'familia' && (
          <CirculoLiveScreen
            client={client}
            family={data}
            refresh={refresh}
            onLogout={onLogout}
            onSwitchProfile={onSwitchProfile}
          />
        )}
      </View>
      {!fullScreen && (
        <TabBar<Tab>
          active={tab}
          onChange={(t) => {
            if (t === 'mapa') setMapFocus(null);
            setTab(t);
          }}
          items={[
            { key: 'inicio', label: 'Inicio', icon: 'home', badge: activeSos || undefined },
            { key: 'mapa', label: 'Mapa', icon: 'map' },
            { key: 'cuidado', label: 'Cuidado', icon: 'heart' },
            { key: 'familia', label: 'Familia', icon: 'users' },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: colors.ivory } });
