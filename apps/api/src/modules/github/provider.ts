import jwt from "jsonwebtoken";
import {z} from "zod";
export const remoteIssue=z.object({id:z.number().int(),number:z.number().int(),title:z.string(),body:z.string().nullable(),state:z.enum(["open","closed"]),state_reason:z.string().nullable().optional(),html_url:z.url(),created_at:z.iso.datetime(),updated_at:z.iso.datetime(),assignees:z.array(z.object({id:z.number().int(),login:z.string()})),labels:z.array(z.object({name:z.string()})),pull_request:z.unknown().optional()});
export type RemoteIssue=z.infer<typeof remoteIssue>;
export type RemoteRepo={id:number,full_name:string,private:boolean,permissions?:{push?:boolean,admin?:boolean,maintain?:boolean}};
export type Token={access_token:string,refresh_token?:string,expires_in?:number};
export class ProviderError extends Error{
constructor(public status:number,public retryAfter=30){super("GitHub request failed.");}
}
const discussionIssue = z.object({
  id: z.number().int(), comments: z.number().int().nonnegative(),
  state: z.string(), closed_by: z.object({ login: z.string() }).nullish(),
  closed_at: z.string().nullish(),
});
const discussionComment = z.object({
  id: z.number().int(), body: z.string().nullish(), created_at: z.string(),
  user: z.object({ login: z.string() }).nullable(),
});
export interface Provider{
discussion(auth:string,repo:string,number:number,remoteId:string,page:number):Promise<{
  comments:z.infer<typeof discussionComment>[]; closedBy:string|null; closedAt:string|null; total:number;
}>;
authorize(state:string):string;
exchange(code:string):Promise<Token>;
refresh(token:string):Promise<Token>;
viewer(token:string):Promise<{id:number,login:string}>;
installations(token:string,page:number):Promise<{id:number,account:{login:string},repository_selection:string}[]>;
repositories(token:string,installation:string,page:number):Promise<RemoteRepo[]>;
verify(token:string,installation:string,repo:string):Promise<{repository:RemoteRepo,accountId:string,permissions:{issues:string,pull_requests:string}}>;
readIssue(installation:string,repo:string,number:number):Promise<RemoteIssue>;
writeIssue(installation:string,repo:string,number:number|undefined,input:Record<string,unknown>):Promise<RemoteIssue>;
findIssue(installation:string,repo:string,marker:string):Promise<RemoteIssue|undefined>;
readPull(installation:string,repo:string,number:number):Promise<{number:number,title:string,html_url:string,user:{login:string},head:{ref:string},state:string,merged_at:string|null,body:string|null}>;
}
export type GitHubConfig={provider:Provider,installationUrl?:string,deferSync?:boolean,webhookSecret:string,workerSecret:string,encryptionKey:string};
export function githubProvider(config:{appId:string,clientId:string,clientSecret:string,privateKey:string,callbackUrl:string}):Provider{
const api="https://api.github.com";
const installationTokens=new Map<string,{value:string,expires:number}>();
async function send(path:string,token:string,method="GET",body?:unknown){
let response:Response;
try{response=await fetch(api+path,{method,headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(10000)});}catch{throw new ProviderError(0);}
if(!response.ok)throw new ProviderError(response.status,Math.min(3600,Math.max(1,Number(response.headers.get("retry-after"))||30)));
return response.json();
}
async function token(installation:string){
const cached=installationTokens.get(installation);
if(cached&&cached.expires>Date.now()+60000)return cached.value;
const now=Math.floor(Date.now()/1000),signed=jwt.sign({iat:now-30,exp:now+540,iss:config.appId},config.privateKey,{algorithm:"RS256"});
const result=await send("/app/installations/"+installation+"/access_tokens",signed,"POST",{});
const parsed=z.object({token:z.string(),expires_at:z.string()}).parse(result);
if(installationTokens.size>=100)installationTokens.clear();
installationTokens.set(installation,{value:parsed.token,expires:Date.parse(parsed.expires_at)});
return parsed.token;
}
async function oauth(body:Record<string,string>):Promise<Token>{
const response=await fetch("https://github.com/login/oauth/access_token",{method:"POST",headers:{Accept:"application/json","Content-Type":"application/json"},body:JSON.stringify({client_id:config.clientId,client_secret:config.clientSecret,...body}),signal:AbortSignal.timeout(10000)});
if(!response.ok)throw new ProviderError(response.status);
const result=z.object({access_token:z.string(),refresh_token:z.string().optional(),expires_in:z.number().optional()}).safeParse(await response.json());
if(!result.success)throw new ProviderError(401);return result.data;
}
return {
authorize:state=>"https://github.com/login/oauth/authorize?"+new URLSearchParams({client_id:config.clientId,redirect_uri:config.callbackUrl,state}),
exchange:code=>oauth({code,redirect_uri:config.callbackUrl}),refresh:refresh_token=>oauth({grant_type:"refresh_token",refresh_token}),
viewer:async access=>z.object({id:z.number(),login:z.string()}).parse(await send("/user",access)),
installations:async(access,page)=>z.object({installations:z.array(z.object({id:z.number().int(),account:z.object({login:z.string()}),repository_selection:z.string()}))}).parse(await send("/user/installations?per_page=50&page="+page,access)).installations,
repositories:async(access,installation,page)=>{
const result=await send("/user/installations/"+installation+"/repositories?per_page=50&page="+page,access);
return z.object({repositories:z.array(z.object({id:z.number(),full_name:z.string(),private:z.boolean(),permissions:z.object({push:z.boolean().optional(),admin:z.boolean().optional(),maintain:z.boolean().optional()}).optional()}))}).parse(result).repositories;
},
verify:async(access,installation,repo)=>{
let userRepo:RemoteRepo|undefined;
for(let page=1;page<=100;page++){
const rows=await send("/user/installations/"+installation+"/repositories?per_page=50&page="+page,access) as {repositories:RemoteRepo[]};
userRepo=rows.repositories.find(r=>String(r.id)===repo);
if(userRepo||rows.repositories.length<50)break;
}
if(!userRepo)throw new ProviderError(403);
if(!userRepo.permissions?.push&&!userRepo.permissions?.admin&&!userRepo.permissions?.maintain)throw new ProviderError(403);
const now=Math.floor(Date.now()/1000),signed=jwt.sign({iat:now-30,exp:now+540,iss:config.appId},config.privateKey,{algorithm:"RS256"});
const installed=await send("/app/installations/"+installation,signed);
if(installed.suspended_at||installed.permissions?.issues!=="write"||!["read","write"].includes(installed.permissions?.pull_requests))throw new ProviderError(403);
const repository=await send("/repositories/"+repo,await token(installation)) as RemoteRepo;
if(repository.id!==Number(repo))throw new ProviderError(403);
return {repository,accountId:String(installed.account.id),permissions:{issues:installed.permissions.issues,pull_requests:installed.permissions.pull_requests}};
},
async discussion(auth, repo, number, remoteId, page) {
  const path = "/repositories/" + repo + "/issues/" + number;
  const issue = discussionIssue.parse(await send(path, auth));
  if (String(issue.id) !== remoteId) throw new ProviderError(404);
  const comments = issue.comments ? z.array(discussionComment).parse(
    await send(path + "/comments?per_page=30&page=" + page, auth)
  ) : [];
  return {
    comments, total: issue.comments,
    closedBy: issue.state === "closed" ? issue.closed_by?.login ?? null : null,
    closedAt: issue.closed_at ?? null,
  };
},
readIssue:async(installation,repo,number)=>remoteIssue.parse(await send("/repositories/"+repo+"/issues/"+number,await token(installation))),
writeIssue:async(installation,repo,number,input)=>remoteIssue.parse(await send("/repositories/"+repo+"/issues"+(number?"/"+number:""),await token(installation),number?"PATCH":"POST",input)),
findIssue:async(installation,repo,marker)=>{
const auth=await token(installation);
for(let page=1;page<=20;page++){
const rows=z.array(remoteIssue).parse(await send("/repositories/"+repo+"/issues?state=all&per_page=100&page="+page,auth));
const found=rows.find(r=>r.body?.includes(marker));if(found)return found;
if(rows.length<100)return undefined;
}throw new ProviderError(409);
},
readPull:async(installation,repo,number)=>send("/repositories/"+repo+"/pulls/"+number,await token(installation))
};
}
