import { useState } from 'react';
import { Platform } from 'react-native';

import { appVariant, backendEnabled } from '../backend/config';
import { FamiliaShell } from '../screens/familia/FamiliaShell';
import { FamiliaLiveApp } from '../screens/familia/live/FamiliaLiveApp';
import { ProfileSelectScreen } from '../screens/ProfileSelectScreen';
import { ProtegidoHomeScreen } from '../screens/protegido/ProtegidoHomeScreen';
import { ProtegidoLiveApp } from '../screens/protegido/live/ProtegidoLiveApp';
import { initialRoute, type Route } from './routes';

/**
 * Navegador mínimo basado en estado. Con backend local configurado (`pnpm demo`) muestra la demo
 * conectada; sin él, la vista previa con datos simulados.
 */
export function AppNavigator() {
  // APK Android de una sola experiencia: CORA Protegido o CORA Familia, sin selector.
  if (appVariant === 'protegido') return <ProtegidoLiveApp />;
  if (appVariant === 'familia') return <FamiliaLiveApp />;
  return <ProfileNavigator />;
}

function ProfileNavigator() {
  const [route, setRoute] = useState<Route>(() =>
    initialRoute(Platform.OS === 'web' ? globalThis.location?.search : undefined),
  );
  const toSelector = () => setRoute({ name: 'selector' });

  switch (route.name) {
    case 'selector':
      return (
        <ProfileSelectScreen
          onSelect={(p) =>
            setRoute(p === 'protegido' ? { name: 'protegido' } : { name: 'familia', tab: 'mapa' })
          }
        />
      );
    case 'protegido':
      return backendEnabled ? (
        <ProtegidoLiveApp onSwitchProfile={toSelector} />
      ) : (
        <ProtegidoHomeScreen onSwitchProfile={toSelector} />
      );
    case 'familia':
      if (backendEnabled) return <FamiliaLiveApp onSwitchProfile={toSelector} />;
      return (
        <FamiliaShell
          tab={route.tab}
          onTabChange={(tab) => setRoute({ name: 'familia', tab })}
          onSwitchProfile={toSelector}
        />
      );
  }
}
