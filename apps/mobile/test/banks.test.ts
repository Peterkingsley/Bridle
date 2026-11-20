import assert from 'node:assert/strict';
import {test} from 'node:test';
import type {BankLookup,SavedBankAccount} from '@bridle/domain';
import {checkedBankAccount,checkedBankAccounts,compatibleAccounts,lookupMatches,withBankSelection} from '../src/banks/model';
const account:SavedBankAccount={id:'account-a',bankId:'fixture-ng-0',bankName:'Access Bank',country:'NG',currency:'NGN',accountName:'Demo Account',maskedNumber:'•••• 0001',mode:'mock',status:'verified',isDefault:true};
test('saved bank responses reject unverified, unmasked and unavailable fixture accounts',()=>{
  assert.equal(checkedBankAccount(account).id,'account-a');
  for(const value of [{...account,status:'failed'},{...account,maskedNumber:'0000000001'},{...account,mode:'live'}])assert.throws(()=>checkedBankAccount(value as SavedBankAccount));
  assert.throws(()=>checkedBankAccounts({mode:'unavailable',available:false,accounts:[account]}));
  assert.deepEqual(compatibleAccounts([account],{country:'GH',currency:'GHS'}),[]);
});
test('adding/selecting an account preserves Buy/Sell draft fields and rejects wrong currency',()=>{
  for(const side of ['buy','sell']){
    const draft={side,country:'NG',currency:'NGN',amount:'500.00000001',asset:'USDT',network:'TRC20',quoteId:'quote',walletAddress:'fixture-wallet',bankAccountId:'old'};
    assert.deepEqual(withBankSelection(draft,account),{...draft,bankAccountId:'account-a'});assert.equal(draft.bankAccountId,'old');
    assert.throws(()=>withBankSelection({...draft,currency:'USD'},account));
  }
});
test('form verification becomes unusable when bank, number or expiry changes',()=>{
  const value:BankLookup={...account,id:'lookup',expiresAt:new Date(10000).toISOString()};
  assert.equal(lookupMatches(value,account.bankId,'0000000001',9999),true);
  assert.equal(lookupMatches(value,'another-bank','0000000001',9999),false);
  assert.equal(lookupMatches(value,account.bankId,'0000000002',9999),false);
  assert.equal(lookupMatches(value,account.bankId,'0000000001',10000),false);
});
