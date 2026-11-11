import type { Coin } from '@bridle/domain';
import { Image } from 'expo-image';

import USDT from '../../assets/coins/USDT.svg';
import BTC from '../../assets/coins/BTC.svg';
import ETH from '../../assets/coins/ETH.svg';
import BNB from '../../assets/coins/BNB.svg';
import SOL from '../../assets/coins/SOL.svg';
import XRP from '../../assets/coins/XRP.svg';

const artwork: Record<Coin, number> = { USDT, BTC, ETH, BNB, SOL, XRP };

export function CoinMark({ coin, size = 22 }: { coin: Coin; size?: number }) {
  return <Image accessible={false} source={artwork[coin]} style={{ width: size, height: size }} contentFit="contain" />;
}
