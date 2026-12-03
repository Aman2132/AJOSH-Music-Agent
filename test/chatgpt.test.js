'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {createHash, generateKeyPairSync, sign} = require('node:crypto');
const chatgpt = require('../chatgpt');

test('ChatGPT loopback sign-in validates state, proof of possession and the signed identity', async () => {
  const {publicKey, privateKey} = generateKeyPairSync('rsa', {modulusLength: 2048});
  const kid = 'test-identity-key';
  const clientId = 'oaiapp_test';
  const hostId = 'urn:uuid:29b20a35-ec31-4409-bf6e-79ee958b0736';
  let requested;
  function identity() {
    const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
    const payload = encode({alg: 'RS256', kid}) + '.' + encode({
      aud: clientId, iss: 'https://auth.openai.com', exp: Date.now() / 1000 + 300,
      nonce: requested.get('nonce'), sub: 'identity', email_verified: true, email: 'test@example.org',
    });
    return payload + '.' + sign('RSA-SHA256', Buffer.from(payload), privateKey).toString('base64url');
  }
  const result = await chatgpt.signIn({
    hostId, signal: AbortSignal.timeout(5000),
    async open(value) {
      const url = new URL(value);
      assert.equal(url.origin, 'https://auth.openai.com');
      requested = url.searchParams;
      assert.equal(requested.get('client_id'), 'dynamic_agent_client');
      assert.equal(requested.get('ext_agent_host_id'), hostId);
      const callback = new URL(requested.get('redirect_uri'));
      assert.equal(callback.hostname, '127.0.0.1');
      callback.search = new URLSearchParams({state: 'wrong', client_id: clientId, code: 'sample'});
      assert.equal((await fetch(callback)).status, 400);
      callback.searchParams.set('state', requested.get('state'));
      assert.equal((await fetch(callback)).status, 200);
    },
    async fetcher(url, options) {
      if (url.endsWith('/oauth/token')) {
        assert.equal(options.body.get('client_id'), clientId);
        assert.equal(options.body.get('redirect_uri'), requested.get('redirect_uri'));
        assert.equal(createHash('sha256').update(options.body.get('code_verifier')).digest('base64url'),
          requested.get('code_challenge'));
        return Response.json({access_token: 'access-token', refresh_token: 'refresh-token', id_token: identity(),
          expires_in: 3600, scope: 'chatgpt.tokens.use.direct resource.invoke'});
      }
      assert.equal(url, 'https://auth.openai.com/.well-known/jwks.json');
      return Response.json({keys: [{...publicKey.export({format: 'jwk'}), kid}]});
    },
  });
  assert.equal(result.clientId, clientId);
  assert.equal(result.email, 'test@example.org');
  assert.equal(result.sub, 'identity');
});

test('ChatGPT streams only complete responses and disables API storage', async () => {
  const result = await chatgpt.complete({accessToken: 'sample'}, 'available-model', 'prompt', undefined, async (url, init) => {
    assert.equal(url, 'https://api.openai.com/v1/responses');
    assert.deepEqual(JSON.parse(init.body), {model: 'available-model', input: [{role: 'user', content: 'prompt'}], store: false, stream: true});
    return new Response(
      'data: {"type":"response.output_text.delta","delta":"{\\"items\\":[]}"}\r\n\r\n' +
      'data: {"type":"response.completed"}\r\n\r\n'
    );
  });
  assert.deepEqual(result, {items: []});
  await assert.rejects(chatgpt.complete({accessToken: 'sample'}, 'available-model', 'prompt', undefined,
    async () => new Response('data: {"type":"response.output_text.delta","delta":"{}"}\n\n')), /incomplete response/);
});

test('HTTP 400 exposes bounded useful diagnostics and redacts credentials and request input', async () => {
  const session={accessToken:'access-secret',refreshToken:'refresh-secret',idToken:'identity-secret'};
  await assert.rejects(chatgpt.complete(session,'selected','private prompt',undefined,async()=>Response.json({error:{
    message:'input must be an array. access-secret refresh-secret identity-secret private prompt Bearer another-secret sk-abcdef12345',
    code:'subscription_sharing_unsupported_capability',param:'input',
  }},{status:400,headers:{'x-request-id':'req_test'}})),error=>{
    assert.equal(error.code,'SYSTEMIC');assert.equal(error.httpStatus,400);
    assert.equal(error.providerCode,'subscription_sharing_unsupported_capability');
    assert.equal(error.parameter,'input');assert.equal(error.requestId,'req_test');
    assert.match(error.message,/input must be an array/);
    assert.match(error.message,/HTTP 400/);assert.match(error.message,/req_test/);
    assert.doesNotMatch(JSON.stringify(error),/access-secret|refresh-secret|identity-secret|private prompt|another-secret|sk-abcdef12345/);
    assert.ok(error.message.length<=400);return true;
  });
});

test('admission detail bodies and non-JSON errors preserve the actual status without dumping raw HTML',async()=>{
  await assert.rejects(chatgpt.complete({accessToken:'sample'},'model','prompt',undefined,
    async()=>Response.json({detail:'This serving region is unavailable.'},{status:403})),error=>{
      assert.equal(error.responseShape,'detail');assert.equal(error.httpStatus,403);
      assert.match(error.message,/serving region/);return true;
    });
  let consumed=0,cancelled=false;
  const body=new ReadableStream({pull(controller){consumed++;controller.enqueue(Buffer.alloc(4096,65));},cancel(){cancelled=true;}});
  await assert.rejects(chatgpt.complete({accessToken:'sample'},'model','prompt',undefined,
    async()=>new Response(body,{status:502})),error=>{
      assert.equal(error.httpStatus,502);assert.doesNotMatch(error.message,/AAAA/);return true;
    });
  assert.ok(consumed<=4);assert.equal(cancelled,true);
});

test('errors after HTTP 200 streaming keep the provider code and are never treated as a successful verification',async()=>{
  for(const type of ['response.failed','error']){
    const error={code:'subscription_sharing_usage_limit_exceeded',message:'Application usage limit reached.'};
    const event=type==='error'?{type,...error}:{type,response:{error}};
    await assert.rejects(chatgpt.complete({accessToken:'sample'},'model','prompt',undefined,
      async()=>new Response('data: '+JSON.stringify(event)+'\n\n')),value=>{
        assert.equal(value.httpStatus,200);assert.equal(value.code,'SYSTEMIC');
        assert.equal(value.providerCode,error.code);assert.match(value.message,/Application usage/);return true;
      });
  }
});

test('an interrupted, incomplete or malformed stream is rejected even after valid JSON text',async()=>{
  const prefix='data: '+JSON.stringify({type:'response.output_text.delta',delta:'{"items":[]}'})+'\n\n';
  for(const ending of ['', 'data: {"type":"response.incomplete","response":{"incomplete_details":{"reason":"max_output_tokens"}}}\n\n','data: not-json\n\n']){
    await assert.rejects(chatgpt.complete({accessToken:'sample'},'model','prompt',undefined,
      async()=>new Response(prefix+ending)),error=>error.code==='SCHEMA');
  }
});
