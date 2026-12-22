import { registerRootComponent } from 'expo';

// Registra la tarea de ubicación en segundo plano antes que nada (Android puede despertar la app
// solo para entregar posiciones).
import './src/location/tracking';
import './src/push/push';
import './src/widget/widget';
import './src/meds/medSync';
import App from './App';

registerRootComponent(App);
