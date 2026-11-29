import {createSell} from './sell/service.js';
import {mockSell,unavailableSell} from './providers/sell.js';
import { Pool } from 'pg';
import { readFile } from 'node:fs/promises';
import { createApp } from './app.js';
import { readConfig } from './config.js';
import { createOrderReader } from './db/orders.js';
import { createHomeReader } from './db/home.js';
import { createRegistration } from './auth/registration.js';
import { createStoredSessions } from './auth/stored-session.js';
import { createMockEmail, createResendEmail,createResendHtmlEmail } from './providers/email.js';
import { createAuthChallenges } from './auth/challenges.js';
import { createAuthentication } from './auth/login.js';
import { createSocialAuthentication } from './auth/social.js';
import { createGoogleIdentity } from './providers/google.js';
import { createAppleIdentity } from './providers/apple.js';
import { createMockVerification,unavailableVerification } from './providers/kyc.js';
import { createVerification } from './kyc/service.js';
import {createRates} from './rates/service.js';
import {createReferenceReader} from './providers/reference-rates.js';
import {createBanks} from './banks/service.js';
import {mockBankAdapter,unavailableBanks} from './providers/banks.js';
import {createBuy} from './buy/service.js';
import {mockBuy,unavailableBuy} from './providers/buy.js';
import {createFunding} from './funding/service.js';
import {createMockFunding,unavailableFunding} from './providers/funding.js';
import {createReceived} from './received/service.js';
import {createProfilePreferences} from './profile/service.js';
import {createSupportService} from './support/service.js';

try {
  const config = readConfig();
  const pool = config.databaseUrl ? new Pool({ connectionString: config.databaseUrl }) : undefined;
  const email = config.resend ? createResendEmail(config.resend) : createMockEmail();
  const registration = pool && config.otpPepper ? createRegistration(pool, {
    environment:config.environment,pepper:config.otpPepper,email,
    code:config.mockEmailCode ? () => config.mockEmailCode! : undefined,
  }) : undefined;
  const challengeEmail=async(purpose:'reset'|'login'|'security',templateId?:string)=>{
    if(!config.resend)return createMockEmail();
    const subject=purpose==='reset'?'Reset your Bridle password':purpose==='security'?'Confirm your Bridle security change':'Your Bridle sign-in code';
    return templateId?createResendEmail({...config.resend,templateId,subject}):createResendHtmlEmail({...config.resend,subject,
      htmlTemplate:await readFile(new URL('../templates/'+(purpose==='reset'?'reset-password':'login-code')+'.html',import.meta.url),'utf8')});
  };
  const challenges=pool&&config.otpPepper?createAuthChallenges(pool,{
    environment:config.environment,pepper:config.otpPepper,
    email:{password_reset:await challengeEmail('reset',config.resend?.resetTemplateId),login_second_factor:await challengeEmail('login',config.resend?.secondFactorTemplateId),security_change:await challengeEmail('security',config.resend?.secondFactorTemplateId)},
    code:config.mockEmailCode?()=>config.mockEmailCode!:undefined,
  }):undefined;
  const auth=pool&&config.otpPepper&&challenges?createAuthentication(pool,{environment:config.environment,pepper:config.otpPepper,challenges}):undefined;
  const google=config.google?createGoogleIdentity(config.google):undefined;
  const apple=config.apple?await createAppleIdentity({...config.apple,privateKey:await readFile(config.apple.privateKeyPath,'utf8')}):undefined;
  const social=pool&&config.otpPepper&&challenges?createSocialAuthentication(pool,{environment:config.environment,pepper:config.otpPepper,challenges,
    adapters:{...(google?{google}:{}),...(apple?{apple}:{})}}):undefined;
  const verification=pool?createVerification(pool,{environment:config.environment,testTradePolicy:config.kyc.testTradePolicy,
    adapter:config.kyc.mode==='mock'?createMockVerification(config.kyc.mockSecret!):unavailableVerification}):undefined;
  const funding=pool?createFunding(pool,{environment:config.environment,adapter:config.funding.mode==='mock'?createMockFunding(pool,config.funding.mockSecret!):unavailableFunding,verification}):undefined;
  const server = createApp(config, {
    received:pool?createReceived(pool,{environment:config.environment,enabled:{buy:config.buy.mode==='mock'&&config.funding.mode==='mock',sell:config.sell.mode==='mock'&&config.funding.mode==='mock'},secret:config.funding.mockSecret,verification}):undefined,
    funding,
    sell:pool?createSell(pool,{environment:config.environment,adapter:config.sell.mode==='mock'?mockSell:unavailableSell,verification}):undefined,
    buy:pool?createBuy(pool,{environment:config.environment,adapter:config.buy.mode==='mock'?mockBuy:unavailableBuy,verification}):undefined,
    banks:pool?createBanks(pool,{environment:config.environment,adapter:config.banks.mode==='mock'?mockBankAdapter:unavailableBanks}):undefined,
    rates:createRates({...config.rates,reader:config.rates.mode==='reference'?createReferenceReader({assets:[...new Set(config.rates.pairs.map(p=>p.asset))],fiats:[...new Set(config.rates.pairs.map(p=>p.fiat))],apiKey:config.rates.apiKey}):undefined}),
    orders:pool ? createOrderReader(pool) : undefined,
    homeOverview:pool ? createHomeReader(pool) : undefined,
    sessions:pool ? createStoredSessions(pool,config.environment) : undefined,
    registration,
    challenges,auth,social,verification,
    profile:pool?createProfilePreferences(pool,config.environment):undefined,
    support:pool?createSupportService(pool,config.environment):undefined,
  });
  if(config.funding.mode==='mock'&&funding){const timer=setInterval(()=>{void funding.tick().catch(()=>console.error('Fixture funding worker cycle failed; durable work remains queued.'));},2000);timer.unref();server.addHook('onClose',async()=>clearInterval(timer));}
  if (pool) server.addHook('onClose', () => pool.end());
  for (const signal of ['SIGTERM', 'SIGINT'] as const) {
    process.once(signal, () => { void server.close(); });
  }
  const address = await server.listen({ host: process.env.BRIDLE_HOST ?? '127.0.0.1', port: config.port });
  console.log('Bridle API listening at ' + address + ' (' + config.environment + ', mock providers)');
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Bridle API could not start.');
  process.exitCode = 1;
}
