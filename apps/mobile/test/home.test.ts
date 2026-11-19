import assert from 'node:assert/strict';
import {test} from 'node:test';
import {checkedHomeOverview,homeFixture} from '../src/home/overview';

test('signed-in Home rejects other owners, sample data and incomplete totals',()=>{
 const value={userId:'owner',dataMode:'account',state:'empty',updatedAt:'2026-11-19T12:00:00Z',summary:{volume:'$0.00',tier:null,experience:null,growth:null,level:null}};
 assert.equal(checkedHomeOverview(value,'owner').summary.volume,'$0.00');
 for(const bad of [{...value,userId:'stranger'},{...value,dataMode:'mock'},{...value,summary:{}},{...value,updatedAt:'unknown'}])assert.throws(()=>checkedHomeOverview(bad,'owner'));
});
test('explicit Home fixtures preserve the four current design states',()=>{
 assert.equal(homeFixture().experience,'320 / 1,000 XP');
 assert.equal(homeFixture('after_buy').experience,'370 / 1,000 XP');
 assert.equal(homeFixture('after_sell').experience,'370 / 1,000 XP');
 assert.equal(homeFixture('new_account').volume,'$0.00');assert.equal(homeFixture('new_account').level,'Level 1');
});
