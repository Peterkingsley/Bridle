import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {createResendHtmlEmail} from '../src/providers/email.js';

test('reset and login email content stays purpose-specific and only configured recipients can receive codes',async()=>{
  const originalFetch=globalThis.fetch;
  try {
    for(const [file,subject,heading] of [['reset-password','Reset your Bridle password','Reset your password'],['login-code','Your Bridle sign-in code','Verify your sign-in']]){
      const htmlTemplate=await readFile(new URL('../templates/'+file+'.html',import.meta.url),'utf8');
      let calls=0;
      globalThis.fetch=async(_url,request)=>{
        calls++;
        const body=JSON.parse(request?.body as string);
        assert.equal(body.subject,subject);assert.ok(body.html.includes(heading));
        assert.ok(body.html.includes('123456'));assert.ok(body.html.includes('expires in 10 minutes'));
        assert.equal(body.html.includes('{{{'),false);assert.equal(body.template,undefined);
        return new Response('{}',{status:200});
      };
      const email=createResendHtmlEmail({apiKey:'synthetic-test-key',from:'Bridle <onboarding@resend.dev>',recipients:['test@example.test'],subject:subject!,htmlTemplate});
      await email.send({to:'test@example.test',code:'123456',idempotencyKey:'test/1'});
      await assert.rejects(email.send({to:'other@example.test',code:'123456',idempotencyKey:'test/2'}));
      await assert.rejects(email.send({to:'test@example.test',code:'<script>',idempotencyKey:'test/3'}));
      assert.equal(calls,1);
    }
  }finally{globalThis.fetch=originalFetch;}
});
