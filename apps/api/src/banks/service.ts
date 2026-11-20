import {randomUUID} from 'node:crypto';
import type {Pool,PoolClient} from 'pg';
import type {BankAccounts,BankCatalog,BankErrorCode,BankLookup,BankScope,SavedBankAccount} from '@bridle/domain';
import {transaction,type Environment} from '../auth/shared.js';
import type {BankAdapter} from '../providers/banks.js';

export class BankError extends Error {constructor(public code:BankErrorCode){super(code);}}
type Row={id:string;bank_id:string;bank_name:string;country:string;currency:string;account_name:string;last_four:string;mode:'mock';is_default:boolean;expires_at:Date;provider_reference:string};
const lookupView=(r:Row):BankLookup=>({id:r.id,bankId:r.bank_id,bankName:r.bank_name,country:r.country,currency:r.currency,accountName:r.account_name,maskedNumber:'•••• '+r.last_four,expiresAt:r.expires_at.toISOString(),mode:r.mode});
const accountView=(r:Row):SavedBankAccount=>({id:r.id,bankId:r.bank_id,bankName:r.bank_name,country:r.country,currency:r.currency,accountName:r.account_name,maskedNumber:'•••• '+r.last_four,mode:r.mode,status:'verified',isDefault:r.is_default});

export function createBanks(pool:Pool,options:{environment:Environment;adapter:BankAdapter;now?:()=>number}){
  const {environment,adapter}=options,now=options.now??Date.now;
  if(adapter.mode==='mock'&&environment!=='mock')throw Error('Bank fixtures require the isolated mock environment.');
  const ready=()=>{if(adapter.mode!=='mock')throw new BankError('BANKS_UNAVAILABLE');};
  async function lock(db:PoolClient,userId:string){
    const found=await db.query('SELECT id FROM bridle.auth_users WHERE environment=$1 AND id=$2 FOR UPDATE',[environment,userId]);
    if(!found.rowCount)throw new BankError('NOT_FOUND');
  }
  async function list(userId:string):Promise<BankAccounts>{
    if(adapter.mode==='unavailable')return {mode:'unavailable',available:false,accounts:[]};
    const rows=await pool.query<Row>('SELECT * FROM bridle.bank_accounts WHERE environment=$1 AND user_id=$2 ORDER BY created_at,id',[environment,userId]);
    return {mode:adapter.mode,available:adapter.mode==='mock',accounts:rows.rows.map(accountView)};
  }
  async function catalog(scope?:BankScope):Promise<BankCatalog>{
    if(adapter.mode==='unavailable')return {mode:'unavailable',scopes:[],banks:[]};
    return {mode:'mock',scopes:[...adapter.scopes],banks:adapter.banks.filter(b=>!scope||(b.country===scope.country&&b.currency===scope.currency))};
  }
  async function lookup(userId:string,input:BankScope&{bankId:string;accountNumber:string}):Promise<BankLookup>{
    ready();
    // Reserve before contacting a provider; failures also count, including invalid bank input.
    const reserved=await transaction(pool,async db=>{
      await lock(db,userId);
      const count=await db.query<{count:string}>('SELECT count(*) FROM bridle.bank_lookup_attempts WHERE environment=$1 AND user_id=$2 AND issued_at>$3',[environment,userId,new Date(now()-3600000)]);
      if(Number(count.rows[0]!.count)>=5)return false;
      await db.query('INSERT INTO bridle.bank_lookup_attempts VALUES($1,$2,$3,$4)',[environment,randomUUID(),userId,new Date(now())]);return true;
    });
    if(!reserved)throw new BankError('LOOKUP_LIMIT');
    const bank=adapter.banks.find(b=>b.id===input.bankId&&b.country===input.country&&b.currency===input.currency);
    if(!bank)throw new BankError('UNSUPPORTED_BANK');
    if(!new RegExp('^[0-9]{'+bank.accountNumberLength+'}$').test(input.accountNumber))throw new BankError('INVALID_ACCOUNT');
    let result;try{result=await adapter.resolve(bank,input.accountNumber);}catch{throw new BankError('LOOKUP_UNAVAILABLE');}
    if(result.kind==='invalid')throw new BankError('INVALID_ACCOUNT');
    if(result.kind==='unavailable')throw new BankError('LOOKUP_UNAVAILABLE');
    if(result.kind==='name_review')throw new BankError('NAME_REVIEW_REQUIRED');
    if(!result.accountName.trim()||result.accountName.length>100||!result.providerReference.startsWith('fixture:')||!/^[0-9]{4}$/.test(result.lastFour)||result.lastFour!==input.accountNumber.slice(-4))throw new BankError('LOOKUP_UNAVAILABLE');
    const row=(await pool.query<Row>(`INSERT INTO bridle.bank_lookups(environment,id,user_id,mode,provider,provider_reference,bank_id,bank_name,country,currency,account_name,last_four,expires_at)
      VALUES($1,$2,$3,'mock','fixture',$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,[environment,randomUUID(),userId,result.providerReference,bank.id,bank.name,bank.country,bank.currency,result.accountName,result.lastFour,new Date(now()+300000)])).rows[0]!;
    return lookupView(row);
  }
  async function save(userId:string,lookupId:string):Promise<SavedBankAccount>{
    ready();return transaction(pool,async db=>{
      await lock(db,userId);
      const row=(await db.query<Row>('SELECT * FROM bridle.bank_lookups WHERE environment=$1 AND user_id=$2 AND id=$3 FOR UPDATE',[environment,userId,lookupId])).rows[0];
      if(!row)throw new BankError('NOT_FOUND');
      // A transport retry of an already confirmed lookup returns the same account.
      const saved=(await db.query<Row>('SELECT * FROM bridle.bank_accounts WHERE environment=$1 AND user_id=$2 AND lookup_id=$3',[environment,userId,lookupId])).rows[0];
      if(saved)return accountView(saved);
      if(row.expires_at.getTime()<=now())throw new BankError('LOOKUP_EXPIRED');
      const duplicate=(await db.query<Row>('SELECT * FROM bridle.bank_accounts WHERE environment=$1 AND user_id=$2 AND provider_reference=$3',[environment,userId,row.provider_reference])).rows[0];
      if(duplicate)return accountView(duplicate);
      const hasAccount=(await db.query('SELECT id FROM bridle.bank_accounts WHERE environment=$1 AND user_id=$2 LIMIT 1',[environment,userId])).rowCount;
      const added=(await db.query<Row>(`INSERT INTO bridle.bank_accounts(environment,id,user_id,lookup_id,mode,provider,provider_reference,bank_id,bank_name,country,currency,account_name,last_four,status,is_default,created_at)
        VALUES($1,$2,$3,$4,'mock','fixture',$5,$6,$7,$8,$9,$10,$11,'verified',$12,$13) RETURNING *`,[environment,randomUUID(),userId,row.id,row.provider_reference,row.bank_id,row.bank_name,row.country,row.currency,row.account_name,row.last_four,!hasAccount,new Date(now())])).rows[0]!;
      return accountView(added);
    });
  }
  async function selectable(userId:string,id:string,scope:BankScope):Promise<SavedBankAccount>{
    ready();const row=(await pool.query<Row>(`SELECT * FROM bridle.bank_accounts WHERE environment=$1 AND user_id=$2 AND id=$3 AND country=$4 AND currency=$5 AND status='verified' AND mode='mock'`,[environment,userId,id,scope.country,scope.currency])).rows[0];
    if(!row)throw new BankError('NOT_FOUND');return accountView(row);
  }
  return {list,catalog,lookup,save,selectable};
}
export type BankService=ReturnType<typeof createBanks>;
