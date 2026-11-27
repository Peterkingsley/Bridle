import buyUSDTdark from "../../assets/received/buy-usdt-dark.png";
import buyUSDTlight from "../../assets/received/buy-usdt-light.png";
import buyBTCdark from "../../assets/received/buy-btc-dark.png";
import buyBTClight from "../../assets/received/buy-btc-light.png";
import buyETHdark from "../../assets/received/buy-eth-dark.png";
import buyETHlight from "../../assets/received/buy-eth-light.png";
import buyBNBdark from "../../assets/received/buy-bnb-dark.png";
import buyBNBlight from "../../assets/received/buy-bnb-light.png";
import buySOLdark from "../../assets/received/buy-sol-dark.png";
import buySOLlight from "../../assets/received/buy-sol-light.png";
import buyXRPdark from "../../assets/received/buy-xrp-dark.png";
import buyXRPlight from "../../assets/received/buy-xrp-light.png";
import sellUSDTdark from "../../assets/received/sell-usdt-dark.png";
import sellUSDTlight from "../../assets/received/sell-usdt-light.png";
import sellBTCdark from "../../assets/received/sell-btc-dark.png";
import sellBTClight from "../../assets/received/sell-btc-light.png";
import sellETHdark from "../../assets/received/sell-eth-dark.png";
import sellETHlight from "../../assets/received/sell-eth-light.png";
import sellBNBdark from "../../assets/received/sell-bnb-dark.png";
import sellBNBlight from "../../assets/received/sell-bnb-light.png";
import sellSOLdark from "../../assets/received/sell-sol-dark.png";
import sellSOLlight from "../../assets/received/sell-sol-light.png";
import sellXRPdark from "../../assets/received/sell-xrp-dark.png";
import sellXRPlight from "../../assets/received/sell-xrp-light.png";
export const receivedArt = {
  buy: {
    USDT: { dark: buyUSDTdark, light: buyUSDTlight },
    BTC: { dark: buyBTCdark, light: buyBTClight },
    ETH: { dark: buyETHdark, light: buyETHlight },
    BNB: { dark: buyBNBdark, light: buyBNBlight },
    SOL: { dark: buySOLdark, light: buySOLlight },
    XRP: { dark: buyXRPdark, light: buyXRPlight },
  },
  sell: {
    USDT: { dark: sellUSDTdark, light: sellUSDTlight },
    BTC: { dark: sellBTCdark, light: sellBTClight },
    ETH: { dark: sellETHdark, light: sellETHlight },
    BNB: { dark: sellBNBdark, light: sellBNBlight },
    SOL: { dark: sellSOLdark, light: sellSOLlight },
    XRP: { dark: sellXRPdark, light: sellXRPlight },
  },
} as const;
