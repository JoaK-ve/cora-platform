import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { colors } from '../theme/tokens';

export type IconName =
  | 'map'
  | 'bell'
  | 'users'
  | 'settings'
  | 'chevron-down'
  | 'chevron-right'
  | 'shield'
  | 'pin'
  | 'battery'
  | 'signal'
  | 'check'
  | 'arrive'
  | 'leave'
  | 'move'
  | 'pause'
  | 'phone'
  | 'locate'
  | 'plus'
  | 'swap'
  | 'home'
  | 'heart'
  | 'clock'
  | 'calendar'
  | 'close'
  | 'chevron-left';

type Props = { name: IconName; size?: number; color?: string; strokeWidth?: number };

/** Iconografía lineal y redondeada (IDENTITY.md §6), dibujada en SVG sin dependencias externas. */
export function Icon({ name, size = 22, color = colors.text, strokeWidth = 2 }: Props) {
  const p = {
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden>
      {name === 'map' && (
        <>
          <Path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4Z" {...p} />
          <Path d="M9 4v14M15 6v14" {...p} />
        </>
      )}
      {name === 'bell' && (
        <>
          <Path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16Z" {...p} />
          <Path d="M10 20.5a2.2 2.2 0 0 0 4 0" {...p} />
        </>
      )}
      {name === 'users' && (
        <>
          <Circle cx="9" cy="8.5" r="3.5" {...p} />
          <Path d="M2.5 20a6.5 6.5 0 0 1 13 0" {...p} />
          <Path d="M16 5.2a3.5 3.5 0 0 1 0 6.6M18.5 14.5A6.5 6.5 0 0 1 21.5 20" {...p} />
        </>
      )}
      {name === 'settings' && (
        <>
          <Circle cx="12" cy="12" r="3" {...p} />
          <Path
            d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"
            {...p}
          />
        </>
      )}
      {name === 'chevron-down' && <Path d="m6 9 6 6 6-6" {...p} />}
      {name === 'chevron-right' && <Path d="m9 6 6 6-6 6" {...p} />}
      {name === 'chevron-left' && <Path d="m15 6-6 6 6 6" {...p} />}
      {name === 'close' && <Path d="M6 6l12 12M18 6 6 18" {...p} />}
      {name === 'clock' && (
        <>
          <Circle cx="12" cy="12" r="9" {...p} />
          <Path d="M12 7v5.5l3 2" {...p} />
        </>
      )}
      {name === 'calendar' && (
        <>
          <Rect x="3.5" y="5" width="17" height="15.5" rx="2.5" {...p} />
          <Path d="M3.5 10h17M8 2.8V6.5M16 2.8V6.5" {...p} />
        </>
      )}
      {name === 'shield' && (
        <>
          <Path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.2 7.5 9.5 4.4-1.3 7.5-4.9 7.5-9.5V6L12 3Z" {...p} />
          <Path d="m8.8 12 2.2 2.2 4.2-4.4" {...p} />
        </>
      )}
      {name === 'pin' && (
        <>
          <Path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 1 1 13 0c0 5.4-6.5 11-6.5 11Z" {...p} />
          <Circle cx="12" cy="10" r="2.3" {...p} />
        </>
      )}
      {name === 'battery' && (
        <>
          <Rect x="2.5" y="7" width="17" height="10" rx="2.5" {...p} />
          <Path d="M21.5 10.5v3" {...p} />
        </>
      )}
      {name === 'signal' && <Path d="M4 19v-3M9 19v-6M14 19v-9M19 19V5" {...p} />}
      {name === 'check' && <Path d="m5 12.5 4.5 4.5L19 7.5" {...p} />}
      {name === 'arrive' && (
        <>
          <Path d="M4 11.5 12 4.5l8 7V20h-5v-5h-6v5H4v-8.5Z" {...p} />
        </>
      )}
      {name === 'leave' && (
        <>
          <Path d="M14 4h5v16h-5" {...p} />
          <Path d="M10 8l-4 4 4 4M6 12h9" {...p} />
        </>
      )}
      {name === 'move' && (
        <>
          <Path d="M5 19 19 5" {...p} />
          <Path d="M10 5h9v9" {...p} />
        </>
      )}
      {name === 'pause' && <Path d="M9 5v14M15 5v14" {...p} />}
      {name === 'phone' && (
        <Path
          d="M5 4h3.5l1.7 4.3-2.2 1.4a11 11 0 0 0 6.3 6.3l1.4-2.2L20 15.5V19a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"
          {...p}
        />
      )}
      {name === 'locate' && (
        <>
          <Circle cx="12" cy="12" r="6.5" {...p} />
          <Circle cx="12" cy="12" r="2" fill={color} stroke="none" />
          <Path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" {...p} />
        </>
      )}
      {name === 'home' && <Path d="M3.5 11 12 4l8.5 7v9h-5.5v-5.5h-6V20H3.5v-9Z" {...p} />}
      {name === 'heart' && (
        <Path
          d="M12 20s-7.5-4.4-7.5-10A4.4 4.4 0 0 1 12 7.3 4.4 4.4 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10Z"
          {...p}
        />
      )}
      {name === 'plus' && <Path d="M12 5v14M5 12h14" {...p} />}
      {name === 'swap' && (
        <>
          <Path d="M7 7h12l-3-3M17 17H5l3 3" {...p} />
        </>
      )}
    </Svg>
  );
}
