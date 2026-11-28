import Svg, { Circle, Path, Rect } from 'react-native-svg';

const paths = {
  menu: 'M4 6h16M4 12h12M4 18h9',
  bell: 'M18 8a6 6 0 0 0-12 0c0 6-2 6-2 9h16c0-3-2-3-2-9m-8 12a2 2 0 0 0 4 0',
  buy: 'M6 5l12 12M18 9v8h-8',
  sell: 'M6 18 18 6M10 6h8v8',
  transactions: 'M5 7h14M5 12h14M5 17h9',
  rewards: 'M3 10V7h18v3M12 7v13m0-13c-1-4-5-5-6-3-1 2 1 3 6 3Zm0 0c1-4 5-5 6-3 1 2-1 3-6 3Z',
  bank: 'm3 9 9-6 9 6M5 10h14m-13 2v5m4-5v5m4-5v5m4-5v5M4 19h16M3 21h18',
  close: 'm6 6 12 12M18 6 6 18',
  profile: 'M5 20c0-4 3-6 7-6s7 2 7 6',
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon: 'M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z',
  down: 'm6 9 6 6 6-6',
  right: 'm9 6 6 6-6 6',
  back: 'm15 6-6 6 6 6',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  arrowDown: 'M12 4v15m-5-5 5 5 5-5',
  tick: 'm5 12 4 4 10-10',
  key: 'M14 10a5 5 0 1 0-5 5h2l2 2h3v-3h3l2-2-3-3h-4Zm-6 0h.01',
  lock: 'M6 10h12v10H6zM8 10V7a4 4 0 1 1 8 0v3m-4 4v2',
  eye: 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  trophy: 'M8 4h8v4a4 4 0 0 1-8 0V4Zm0 2H5v1a3 3 0 0 0 3 3m8-4h3v1a3 3 0 0 1-3 3m-4 2v5m-3 3h6M8 21h8',
  sparkle: 'm12 3 1.4 5.6L19 10l-5.6 1.4L12 17l-1.4-5.6L5 10l5.6-1.4L12 3ZM19 16l.6 2.4L22 19l-2.4.6L19 22l-.6-2.4L16 19l2.4-.6L19 16Z',
  checkCircle: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-4-9 2.5 2.5L16 9',
} as const;

export type IconName = keyof typeof paths;
export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color: string }) {
  return (
    <Svg accessible={false} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      <Path d={paths[name]} />
      {name === 'profile' && <Circle cx={12} cy={8} r={3} />}
      {name === 'sun' && <Circle cx={12} cy={12} r={4} />}
      {name === 'rewards' && <Rect x={4} y={10} width={16} height={10} rx={2} />}
      {name === 'transactions' && [7, 12, 17].map(y => <Circle key={y} cx={3} cy={y} r={0.35} />)}
    </Svg>
  );
}
