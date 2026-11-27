// Run against an isolated test deployment; creates and then deletes its own test account.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const base=process.env.BASE_URL||'http://127.0.0.1:8088';
const cookies=new Map();
async function request(path,method='GET',data){
  const headers={'Content-Type':'application/json',Cookie:[...cookies].map(([k,v])=>`${k}=${v}`).join('; ')};
  if(cookies.has('XSRF-TOKEN'))headers['X-XSRF-TOKEN']=decodeURIComponent(cookies.get('XSRF-TOKEN'));
  const response=await fetch(base+path,{method,headers,body:data===undefined?undefined:JSON.stringify(data)});
  for(const cookie of response.headers.getSetCookie()){const [pair]=cookie.split(';');const equals=pair.indexOf('=');cookies.set(pair.slice(0,equals),pair.slice(equals+1));}
  assert.ok(response.ok,`${method} ${path}: ${response.status} ${await response.clone().text()}`);
  const text=await response.text();return text?JSON.parse(text):null;
}
await request('/api/auth/csrf');
const password=crypto.randomUUID()+crypto.randomUUID();
await request('/api/auth/register','POST',{name:'Deployment smoke test',email:`smoke-${crypto.randomUUID()}@lifeos.test`,password});
try{
 const a=await request('/api/accounts','POST',{name:'Smoke account',type:'BANK',currency:'INR',openingBalance:'100'});
 const categories=await request('/api/categories');
 await request('/api/transactions','POST',{type:'EXPENSE',amount:'0.10',accountId:a.id,categoryId:categories.find(c=>c.kind==='EXPENSE').id,description:'Smoke expense',paymentMethod:'UPI',date:new Date().toISOString().slice(0,10),requestKey:crypto.randomUUID()});
 const today=new Date().toISOString().slice(0,10);const report=await request(`/api/analytics?from=${today}&to=${today}`);assert.equal(report.financial.expenses,"0.10");assert.equal(report.balance,"99.90");
 const timer=await request('/api/activities/start','POST',{description:'Smoke timer',categoryId:categories.find(c=>c.kind==='TIME').id});
 if(process.env.VERIFY_RESTART==='1'){
   // Opt in only on a test deployment: this intentionally restarts the API container.
   const container=process.env.RESTART_CONTAINER;
   if(container)assert.match(container,/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/,'Invalid restart container name');
   const waitSeconds=Number(process.env.RESTART_WAIT_SECONDS||40);
   assert.ok(Number.isInteger(waitSeconds)&&waitSeconds>=1&&waitSeconds<=600,'Restart wait must be 1..600 seconds');
   const restart=container?['restart','--timeout','40',container]:['compose','restart','api'];
   execFileSync(process.env.DOCKER_CLI||'docker',restart,{cwd:resolve(dirname(fileURLToPath(import.meta.url)),'..'),timeout:60000,stdio:'pipe'});
   let active;
   for(let attempt=0;attempt<waitSeconds;attempt++){
     try{active=await request('/api/activities/active');break;}catch(error){if(attempt===waitSeconds-1)throw error;await new Promise(done=>setTimeout(done,1000));}
   }
   assert.equal(active.id,timer.id);assert.equal(active.status,'RUNNING');assert.ok(active.seconds>=1);
   const restoredAccounts=await request('/api/accounts');assert.equal(restoredAccounts.find(account=>account.id===a.id).balance,'99.90');
   console.log('Container restart verified: session, running timer, elapsed time and exact account balance persisted.');
 }
 await request(`/api/activities/${timer.id}/stop`,'POST',{});
 assert.ok((await request('/api/openapi')).openapi);
 console.log('Deployment smoke passed: registration, cookies, CSRF, accounts, accounting, analytics, timer, OpenAPI.');
}finally{await request('/api/profile','DELETE',{password});}
