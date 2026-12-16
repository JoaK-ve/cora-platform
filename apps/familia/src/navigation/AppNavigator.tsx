import { useState } from 'react';
import { Platform } from 'react-native';

import { FamiliaShell } from '../screens/familia/FamiliaShell';
import { ProfileSelectScreen } from '../screens/ProfileSelectScreen';
import { ProtegidoHomeScreen } from '../screens/protegido/ProtegidoHomeScreen';
import { initialRoute, type Route } from './routes';

/**
 * Navegador mínimo basado en estado. Suficiente para esta base visual sin añadir dependencias;
 * cuando haya inicio de sesión y enlaces profundos se valorará expo-router.
 */
export function AppNavigator() {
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
      return <ProtegidoHomeScreen onSwitchProfile={toSelector} />;
    case 'familia':
      return (
        <FamiliaShell
          tab={route.tab}
          onTabChange={(tab) => setRoute({ name: 'familia', tab })}
          onSwitchProfile={toSelector}
        />
      );
  }
}
