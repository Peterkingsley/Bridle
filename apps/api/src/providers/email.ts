export interface VerificationEmail {
  send(message: { to: string; code: string; idempotencyKey: string }): Promise<void>;
}

// The mock deliberately keeps message bodies and codes out of logs.
export function createMockEmail(capture?: VerificationEmail['send']): VerificationEmail {
  return { async send(message) { await capture?.(message); } };
}

export function createResendEmail(options: {
  apiKey: string; from: string; templateId: string; recipients: readonly string[];subject?:string;
}): VerificationEmail {
  return {
    async send(message) {
      if (!options.recipients.includes(message.to)) throw new Error('Email test recipient is not configured.');
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST', signal: AbortSignal.timeout(10000),
        headers: {
          Authorization: 'Bearer ' + options.apiKey, 'Content-Type': 'application/json',
          'Idempotency-Key': message.idempotencyKey,
        },
        body: JSON.stringify({
          from: options.from, to: [message.to], ...(options.subject?{subject:options.subject}:{}),
          template: { id: options.templateId, variables: { CODE: message.code, EXPIRES_MINUTES: 10 } },
        }),
      });
      if (!response.ok) throw new Error('Verification delivery unavailable.');
    },
  };
}

export function createResendHtmlEmail(options:{apiKey:string;from:string;recipients:readonly string[];subject:string;htmlTemplate:string}):VerificationEmail {
  if(!options.htmlTemplate.includes('{{{CODE}}}')||!options.htmlTemplate.includes('{{{EXPIRES_MINUTES}}}'))throw new Error('Email template is missing its variables.');
  return {async send(message){
    if(!options.recipients.includes(message.to)||!/^\d{6}$/.test(message.code))throw new Error('Invalid test email request.');
    const html=options.htmlTemplate.replaceAll('{{{CODE}}}',message.code).replaceAll('{{{EXPIRES_MINUTES}}}','10');
    const response=await fetch('https://api.resend.com/emails',{
      method:'POST',signal:AbortSignal.timeout(10000),headers:{Authorization:'Bearer '+options.apiKey,'Content-Type':'application/json','Idempotency-Key':message.idempotencyKey},
      body:JSON.stringify({from:options.from,to:[message.to],subject:options.subject,html}),
    });
    if(!response.ok)throw new Error('Verification delivery unavailable.');
  }};
}
