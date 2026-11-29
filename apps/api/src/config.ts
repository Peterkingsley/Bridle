import {configuredPairs} from './rates/catalog.js';
import type {CalculatorPair,RateMode} from '@bridle/domain';
type RuntimeEnvironment = 'mock' | 'sandbox';

export interface Config {
  environment: RuntimeEnvironment;
  providerMode: 'mock';
  rates:{mode:RateMode;pairs:CalculatorPair[];apiKey?:string};
  port: number;
  databaseUrl?: string;
  webOrigin?: string;
  otpPepper?: string;
  emailMode: 'mock' | 'resend';
  mockEmailCode?: string;
  google?:{webClientId:string;nativeClientIds:string[];testEmails:string[]};
  apple?:{clientId:string;teamId:string;keyId:string;privateKeyPath:string;testEmails:string[]};
  kyc:{mode:'unavailable'|'mock';mockSecret?:string;testTradePolicy:boolean};
  banks:{mode:'unavailable'|'mock'};
  buy:{mode:'unavailable'|'mock'};
  sell:{mode:'unavailable'|'mock'};
  funding:{mode:'unavailable'|'mock';mockSecret?:string};
  resend?: { apiKey: string; from: string; templateId: string; recipients: string[];resetTemplateId?:string;secondFactorTemplateId?:string };
}

export function readConfig(input: NodeJS.ProcessEnv = process.env): Config {
  const environment = input.BRIDLE_ENV ?? 'mock';
  if (environment === 'production') {
    throw new Error('Production startup requires approved provider adapters and deployment configuration.');
  }
  if (environment !== 'mock' && environment !== 'sandbox') {
    throw new Error('BRIDLE_ENV must be mock or sandbox in this module.');
  }
  if ((input.BRIDLE_PROVIDER_MODE ?? 'mock') !== 'mock') {
    throw new Error('Only mock provider adapters are available.');
  }

  const port = Number(input.PORT ?? input.BRIDLE_PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('BRIDLE_PORT must be an integer from 1 to 65535.');
  }

  const databaseUrl = input.BRIDLE_DATABASE_URL;
  if (databaseUrl) validateDatabase(databaseUrl, environment);
  const webOrigin = input.BRIDLE_WEB_ORIGIN;
  if (webOrigin && new URL(webOrigin).origin !== webOrigin) throw new Error('BRIDLE_WEB_ORIGIN must be an origin without a trailing slash.');
  const otpPepper = input.BRIDLE_OTP_PEPPER;
  if (otpPepper && otpPepper.length < 32) throw new Error('BRIDLE_OTP_PEPPER must have at least 32 characters.');
  const emailMode = input.BRIDLE_EMAIL_MODE ?? 'mock';
  if (emailMode !== 'mock' && emailMode !== 'resend') throw new Error('Invalid email mode.');
  const mockEmailCode = input.BRIDLE_MOCK_EMAIL_CODE;
  if (mockEmailCode && (environment !== 'mock' || emailMode !== 'mock' || !/^[0-9]{6}$/.test(mockEmailCode))) {
    throw new Error('A fixed verification code is allowed only with mock email in the mock environment.');
  }
  let resend: Config['resend'];
  if (emailMode === 'resend') {
    const { RESEND_API_KEY:apiKey,BRIDLE_EMAIL_FROM:from,BRIDLE_RESEND_TEMPLATE_ID:templateId } = input;
    const recipients = (input.BRIDLE_EMAIL_TEST_RECIPIENTS ?? '').split(',').map(value=>value.trim().toLowerCase()).filter(Boolean);
    if (environment !== 'sandbox' || !apiKey || !from || !templateId || !recipients.length) {
      throw new Error('Resend needs sandbox mode, sender, template, key and configured test recipients.');
    }
    resend = { apiKey,from,templateId,recipients,resetTemplateId:input.BRIDLE_RESEND_RESET_TEMPLATE_ID||undefined,
      secondFactorTemplateId:input.BRIDLE_RESEND_SECOND_FACTOR_TEMPLATE_ID||undefined };
  }
  let google:Config['google'];
  if(input.BRIDLE_GOOGLE_ENABLED!==undefined&&!['true','false'].includes(input.BRIDLE_GOOGLE_ENABLED))throw new Error('Invalid Google enabled setting.');
  if(input.BRIDLE_GOOGLE_ENABLED==='true'){
    const webClientId=input.BRIDLE_GOOGLE_WEB_CLIENT_ID??'';
    const nativeClientIds=(input.BRIDLE_GOOGLE_NATIVE_CLIENT_IDS??'').split(',').map(value=>value.trim()).filter(Boolean);
    const testEmails=(input.BRIDLE_GOOGLE_TEST_EMAILS??'').split(',').map(value=>value.trim().toLowerCase()).filter(Boolean);
    if(environment!=='sandbox'||!databaseUrl||!otpPepper||!nativeClientIds.length||!testEmails.length||
      ![webClientId,...nativeClientIds].every(value=>/^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(value))||
      !testEmails.every(value=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)))throw new Error('Google sandbox sign-in needs a database, pepper, client IDs and test-email allowlist.');
    google={webClientId,nativeClientIds,testEmails};
  }
  let apple:Config['apple'];
  if(input.BRIDLE_APPLE_ENABLED!==undefined&&!['true','false'].includes(input.BRIDLE_APPLE_ENABLED))throw new Error('Invalid Apple enabled setting.');
  if(input.BRIDLE_APPLE_ENABLED==='true'){
    const clientId=input.BRIDLE_APPLE_CLIENT_ID??'',teamId=input.BRIDLE_APPLE_TEAM_ID??'',keyId=input.BRIDLE_APPLE_KEY_ID??'';
    const privateKeyPath=input.BRIDLE_APPLE_PRIVATE_KEY_PATH??'';
    const testEmails=(input.BRIDLE_APPLE_TEST_EMAILS??'').split(',').map(value=>value.trim().toLowerCase()).filter(Boolean);
    if(environment!=='sandbox'||!databaseUrl||!otpPepper||!/^([A-Za-z0-9-]+\.)+[A-Za-z0-9-]+$/.test(clientId)||
      !/^[A-Z0-9]{10}$/.test(teamId)||!/^[A-Z0-9]{10}$/.test(keyId)||!privateKeyPath||!testEmails.length||
      !testEmails.every(value=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)))throw new Error('Apple sandbox sign-in needs a database, pepper, client/team/key IDs, private key path and test-email allowlist.');
    apple={clientId,teamId,keyId,privateKeyPath,testEmails};
  }
  const kycMode=input.BRIDLE_KYC_MODE??'unavailable';
  if(kycMode!=='unavailable'&&kycMode!=='mock')throw new Error('Smile ID integration is pending; KYC mode must be unavailable or explicit mock.');
  if(input.BRIDLE_KYC_TEST_TRADE_POLICY!==undefined&&!['true','false'].includes(input.BRIDLE_KYC_TEST_TRADE_POLICY))throw new Error('Invalid KYC test policy setting.');
  const testTradePolicy=input.BRIDLE_KYC_TEST_TRADE_POLICY==='true',mockSecret=input.BRIDLE_KYC_MOCK_CALLBACK_SECRET;
  if(kycMode==='mock'&&(environment!=='mock'||!databaseUrl||!otpPepper||!mockSecret||mockSecret.length<32))throw new Error('Mock KYC requires a mock database, pepper and private fixture callback secret.');
  if(testTradePolicy&&kycMode!=='mock')throw new Error('Test trade policy is available only with mock KYC.');
  const kyc:Config['kyc']={mode:kycMode,mockSecret:kycMode==='mock'?mockSecret:undefined,testTradePolicy};
  const ratesMode=input.BRIDLE_RATES_MODE??'unavailable';
  if(!['mock','reference','unavailable'].includes(ratesMode))throw Error('Invalid indicative rates mode.');
  const rates:Config['rates']={mode:ratesMode as RateMode,pairs:configuredPairs(input.BRIDLE_RATE_PAIRS),apiKey:input.COINGECKO_DEMO_API_KEY||undefined};
  if(rates.apiKey&&ratesMode!=='reference')throw Error('A market-data key needs reference rates mode.');
  const bankMode=input.BRIDLE_BANK_MODE??'unavailable';
  if(bankMode!=='unavailable'&&bankMode!=='mock')throw Error('Bank lookup is pending; only unavailable or explicit mock mode is supported.');
  if(bankMode==='mock'&&(environment!=='mock'||!databaseUrl))throw Error('Bank fixtures require the dedicated mock database.');
  const buyMode=input.BRIDLE_BUY_MODE??'unavailable';
  if(buyMode!=='unavailable'&&buyMode!=='mock')throw Error('Only unavailable or explicit mock Buy is supported.');
  if(buyMode==='mock'&&(environment!=='mock'||bankMode!=='mock'||kyc.mode!=='mock'||!kyc.testTradePolicy))throw Error('Buy fixtures require mock bank and KYC services with the explicit test trade policy.');
  const sellMode=input.BRIDLE_SELL_MODE??'unavailable';
  if(sellMode!=='unavailable'&&sellMode!=='mock')throw Error('Only unavailable or explicit mock Sell is supported.');
  if(sellMode==='mock'&&(environment!=='mock'||bankMode!=='mock'||kyc.mode!=='mock'||!kyc.testTradePolicy))throw Error('Sell fixtures require mock bank and KYC services with the explicit test trade policy.');
  const fundingMode=input.BRIDLE_FUNDING_MODE??'unavailable',fundingSecret=input.BRIDLE_FUNDING_MOCK_EVENT_SECRET;
  if(!['unavailable','mock'].includes(fundingMode))throw Error('Only unavailable or explicit fixture funding is supported.');
  if(fundingMode==='mock'&&(environment!=='mock'||buyMode!=='mock'||!fundingSecret||fundingSecret.length<32))throw Error('Funding fixtures require mock Buy and a private event secret.');
  return { environment,providerMode:'mock',rates,port,databaseUrl,webOrigin,otpPepper,emailMode,mockEmailCode,resend,google,apple,kyc,banks:{mode:bankMode},buy:{mode:buyMode},sell:{mode:sellMode},funding:{mode:fundingMode as 'unavailable'|'mock',mockSecret:fundingMode==='mock'?fundingSecret:undefined} };
}

function validateDatabase(value: string, environment: RuntimeEnvironment): void {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('BRIDLE_DATABASE_URL must be a PostgreSQL connection URL.');
  }
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || url.pathname !== '/bridle_' + environment) {
    throw new Error('Use a dedicated bridle_' + environment + ' database for this environment.');
  }
}
