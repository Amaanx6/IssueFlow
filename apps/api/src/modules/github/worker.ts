import {randomUUID} from "node:crypto";
import type {ClientSession} from "mongoose";
import type {Context,Issue} from "../context.js";
import {ProviderError,type GitHubConfig,type RemoteIssue} from "./provider.js";
import {actorToken} from "./secrets.js";
import {transaction} from "../../config/transaction.js";
import {event} from "../events.js";
import {participant} from "../projects/access.js";
import {guardProject} from "../issues/service.js";
import {enqueueIssue} from "./queue.js";
import {issueInput} from "@issueflow/shared";
type Connection=InstanceType<Context["githubConnections"]>;
type Operation=InstanceType<Context["githubOperations"]>;
type Snapshot={title:string,description:string,status:string,priority:string,assigneeId:string|null};
const snapshot=(i:Issue):Snapshot=>({title:i.title,description:i.description,status:i.status,priority:i.priority,assigneeId:i.assigneeId?String(i.assigneeId):null});
const strip=(body:string|null)=>(body??"").replace(/\n?<!-- issueflow:[a-f0-9:]+ -->/g,"");
function remoteSnapshot(c:Connection,r:RemoteIssue,previous?:Snapshot):Snapshot{
const priorities=Object.entries(c.priorityLabels??{}).filter(([key,label])=>["low","medium","high","urgent"].includes(key)&&r.labels.some(l=>l.name===label)).map(([key])=>key);
if(priorities.length>1||r.assignees.length>1)throw new ProviderError(409);
const mapping=r.assignees[0]?c.mappings.find(m=>m.githubId===String(r.assignees[0]!.id)):undefined;
if(r.assignees.length&&!mapping)throw new ProviderError(409);
return {title:r.title,description:strip(r.body),status:r.state==="closed"?(r.state_reason==="completed"?"done":previous?.status??"todo"):(previous?.status==="in_progress"?"in_progress":"todo"),priority:priorities[0]??previous?.priority??"medium",assigneeId:mapping?String(mapping.userId):previous?.assigneeId&&!c.mappings.some(m=>String(m.userId)===previous.assigneeId)?previous.assigneeId:null};
}
async function valid(ctx:Context,c:Connection,leaseId:string,session?:ClientSession){
const current=await ctx.githubConnections.findOne({_id:c._id,active:true,state:"connected",generation:c.generation,leaseId,leaseUntil:{$gt:new Date()}}).session(session??null);
if(!current)throw new ProviderError(410);return current;
}
async function finish(ctx:Context,op:Operation,session:ClientSession){
await ctx.githubOperations.updateOne({_id:op._id,leaseId:op.leaseId},{$set:{state:"done",failure:null},$unset:{resolution:1}},{session});
if(op.deliveryId)await ctx.githubDeliveries.updateOne({deliveryId:op.deliveryId},{$set:{processedAt:new Date(),expiresAt:new Date(Date.now()+7*86400000)}},{session});
}
async function inbound(ctx:Context,config:GitHubConfig,c:Connection,op:Operation,leaseId:string){
const delivery=await ctx.githubDeliveries.findOne({deliveryId:op.deliveryId});if(!delivery?.remoteNumber)throw new ProviderError(422);
if(delivery.event==="pull_request"){
const pr=await config.provider.readPull(c.installationId,c.repositoryId,delivery.remoteNumber);
const references=[...((pr.body??"").matchAll(/\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+(#\d+|[a-z][a-z0-9]*-\d+)\b/gi))].map(m=>m[1]!);
await transaction(ctx.connection,async session=>{
await valid(ctx,c,leaseId,session);
const p=await ctx.projects.findById(c.projectId).session(session);
if(!p||p.state!=="active")throw new ProviderError(410);
const numbers=references.filter(r=>r.startsWith("#")).map(r=>Number(r.slice(1)));
const localNumbers=references.filter(r=>r.toUpperCase().startsWith(p.key.toUpperCase()+"-")).map(r=>Number(r.slice(p.key.length+1)));
const links=await ctx.githubLinks.find({connectionId:c._id,number:{$in:numbers}}).session(session);
const issues=await ctx.issues.find({projectId:p._id,deletedAt:null,$or:[{_id:{$in:links.map(l=>l.issueId)}},{issueNumber:{$in:localNumbers}}]}).session(session);
const previous=await ctx.pullRequests.findOne({repositoryId:c.repositoryId,number:pr.number}).session(session);
await ctx.pullRequests.updateOne({repositoryId:c.repositoryId,number:pr.number},{$set:{connectionId:c._id,title:pr.title,url:pr.html_url,author:pr.user.login,branch:pr.head.ref,state:pr.merged_at?"merged":pr.state,mergedAt:pr.merged_at?new Date(pr.merged_at):null,issueIds:issues.map(i=>i._id)}},{session,upsert:true});
if(pr.merged_at)await guardProject(ctx,p,session);
for(const issue of issues){
const alreadyMerged=previous?.state==="merged"&&previous.issueIds.some(id=>String(id)===String(issue._id));
if(pr.merged_at&&!alreadyMerged&&issue.status!=="done"){
const old=issue.status;issue.status="done";issue.version++;await issue.save({session});
await event(ctx,session,{projectId:p._id,issueId:issue._id,issueVersion:issue.version,actorId:String(c.actorId),actorSource:"github",externalActor:{id:"github",name:pr.user.login},action:"updated",changes:[{field:"status",old,new:"done"}]},[String(issue.reporterId),...(issue.assigneeId?[String(issue.assigneeId)]:[])]);
await enqueueIssue(ctx,session,p._id,issue._id,issue.version);
}
if(!previous||previous.state!==(pr.merged_at?"merged":pr.state)||!previous.issueIds.some(id=>String(id)===String(issue._id)))await event(ctx,session,{projectId:c.projectId,issueId:issue._id,actorId:String(c.actorId),actorSource:"github",externalActor:{id:"github",name:pr.user.login},action:pr.merged_at?"github.pr_merged":"github.pr_linked"});
}
await finish(ctx,op,session);
});return;
}
const remote=await config.provider.readIssue(c.installationId,c.repositoryId,delivery.remoteNumber);
if(remote.pull_request||String(remote.id)!==delivery.remoteId)throw new ProviderError(422);
let link=await ctx.githubLinks.findOne({connectionId:c._id,remoteId:String(remote.id)});
if(!link&&new Date(remote.created_at)<c.connectedAt){await transaction(ctx.connection,s=>finish(ctx,op,s));return;}
if(!link&&/<!-- issueflow:/.test(remote.body??""))throw new ProviderError(409);
const previous=link?.snapshot as Snapshot|undefined;
const incoming=remoteSnapshot(c,remote,previous);
issueInput.parse(incoming);
await transaction(ctx.connection,async session=>{
await valid(ctx,c,leaseId,session);
const p=await ctx.projects.findById(c.projectId).session(session);if(!p||p.state!=="active")throw new ProviderError(410);
if(incoming.assigneeId&&!participant(p,incoming.assigneeId))throw new ProviderError(409);
await guardProject(ctx,p,session);
link=await ctx.githubLinks.findOne({connectionId:c._id,remoteId:String(remote.id)}).session(session);
if(!link){
const counter=await ctx.projects.findOneAndUpdate({_id:p._id},{$inc:{nextIssueNumber:1}},{session,returnDocument:"after"}).orFail();
const issue=await new ctx.issues({...incoming,projectId:p._id,issueNumber:counter.nextIssueNumber,reporterId:c.actorId,reporterExternal:{id:String(remote.id),name:"GitHub reporter"}}).save({session});
await event(ctx,session,{projectId:p._id,issueId:issue._id,issueVersion:1,actorId:String(c.actorId),actorSource:"github",externalActor:{id:"github",name:"GitHub"},action:"created"},incoming.assigneeId?[incoming.assigneeId]:[]);
await new ctx.githubLinks({connectionId:c._id,issueId:issue._id,remoteId:String(remote.id),number:remote.number,url:remote.html_url,snapshot:incoming,state:"synced",lastSyncedAt:new Date(),externalState:remote.state_reason??remote.state}).save({session});
}else{
const issue=await ctx.issues.findById(link.issueId).session(session);if(!issue)throw new ProviderError(410);
op.issueId=issue._id;await ctx.githubOperations.updateOne({_id:op._id},{$set:{issueId:issue._id}},{session});
if(issue.deletedAt){link.state="suspended";await link.save({session});await finish(ctx,op,session);return;}
const current=snapshot(issue),base=link.snapshot as Snapshot|undefined;
const conflict=base&&Object.keys(incoming).some(key=>{const k=key as keyof Snapshot;return incoming[k]!==base[k]&&current[k]!==base[k]&&current[k]!==incoming[k];});
if(conflict&&!op.resolution){link.state="conflict";link.remoteSnapshot=incoming;await link.save({session});await ctx.githubOperations.updateOne({_id:op._id},{$set:{state:"conflict",failure:"Local and GitHub edits conflict.",issueId:issue._id}},{session});return;}
if(op.resolution==="local"){
await new ctx.githubOperations({dedupeKey:"resolution:"+op._id,connectionId:c._id,generation:c.generation,issueId:issue._id,sourceVersion:issue.version,kind:"outbound",resolution:"local"}).save({session});await finish(ctx,op,session);return;
}
const changes:{field:string,old?:string|null,new?:string|null}[]=[];
for(const key of Object.keys(incoming) as (keyof Snapshot)[]){
if(current[key]!==incoming[key]&&(!base||incoming[key]!==base[key]||op.resolution==="remote")){changes.push(key==="description"?{field:key}:{field:key,old:current[key],new:incoming[key]});issue.set(key,incoming[key]);}
}
if(changes.length){issue.version++;await issue.save({session});await event(ctx,session,{projectId:p._id,issueId:issue._id,issueVersion:issue.version,actorId:String(c.actorId),actorSource:"github",externalActor:{id:"github",name:"GitHub"},action:"updated",changes},[String(issue.reporterId),...(issue.assigneeId?[String(issue.assigneeId)]:[])]);}
if(remote.state_reason==="not_planned"&&link.externalState!=="not_planned")await event(ctx,session,{projectId:p._id,issueId:issue._id,actorId:String(c.actorId),actorSource:"github",externalActor:{id:"github",name:"GitHub"},action:"github.closed_not_planned"});
link.snapshot=incoming;link.externalState=remote.state_reason??remote.state;link.state="synced";link.lastSyncedAt=new Date();link.remoteSnapshot=undefined;await link.save({session});
}
await finish(ctx,op,session);
});
}
async function outbound(ctx:Context,config:GitHubConfig,c:Connection,op:Operation,leaseId:string){
const issue=await ctx.issues.findById(op.issueId);if(!issue)throw new ProviderError(410);
let link=await ctx.githubLinks.findOne({connectionId:c._id,issueId:issue._id});
if(issue.deletedAt){if(link)await ctx.githubLinks.updateOne({_id:link._id},{$set:{state:"suspended"}});await transaction(ctx.connection,s=>finish(ctx,op,s));return;}
const local=snapshot(issue),marker="<!-- issueflow:"+c._id+":"+issue._id+" -->";
let remote=link?await config.provider.readIssue(c.installationId,c.repositoryId,link.number):await config.provider.findIssue(c.installationId,c.repositoryId,marker);
if(!remote&&op.ambiguous)throw new ProviderError(409);
if(remote&&link){
const currentRemote=remoteSnapshot(c,remote,link.snapshot as Snapshot|undefined);
const base=link.snapshot as Snapshot|undefined;
if(remote.state==="closed"&&remote.state_reason==="not_planned"&&op.resolution!=="local")throw new ProviderError(409);
if(base&&Object.keys(local).some(key=>{const k=key as keyof Snapshot;return currentRemote[k]!==base[k]&&currentRemote[k]!==local[k];})&&op.resolution!=="local"){
await ctx.githubLinks.updateOne({_id:link._id},{$set:{state:"conflict",remoteSnapshot:currentRemote}});
throw new ProviderError(409);
}
if(op.resolution==="remote"){
await transaction(ctx.connection,async session=>{
await valid(ctx,c,leaseId,session);
const deliveryId=randomUUID();await new ctx.githubDeliveries({deliveryId,event:"issues",action:"edited",installationId:c.installationId,repositoryId:c.repositoryId,remoteId:String(remote!.id),remoteNumber:remote!.number}).save({session});
await new ctx.githubOperations({dedupeKey:"remote:"+op._id,connectionId:c._id,generation:c.generation,issueId:issue._id,deliveryId,kind:"inbound",resolution:"remote"}).save({session});await finish(ctx,op,session);
});return;
}
}
const mapping=local.assigneeId?c.mappings.find(m=>String(m.userId)===local.assigneeId):undefined;

const p=await ctx.projects.findById(c.projectId);if(!p||p.state!=="active"||(local.assigneeId&&!participant(p,local.assigneeId)))throw new ProviderError(410);
const priorityLabels=c.priorityLabels;
const selected=priorityLabels?.[local.priority as "low"|"medium"|"high"|"urgent"];
const unmanaged=(remote?.labels??[]).map(l=>l.name).filter(l=>!Object.values(priorityLabels??{}).includes(l));
await valid(ctx,c,leaseId);
if(!remote){await ctx.githubOperations.updateOne({_id:op._id,leaseId:op.leaseId},{$set:{ambiguous:true}});op.ambiguous=true;}
let sent=await config.provider.writeIssue(c.installationId,c.repositoryId,remote?.number,{title:local.title,body:local.description+"\n"+marker,state:local.status==="done"?"closed":"open",...(local.status==="done"?{state_reason:"completed"}:{}),...(mapping?{assignees:[mapping.login]}:local.assigneeId?{}:{assignees:[]}),labels:[...unmanaged,...(selected?[selected]:[])]});
if(local.status==="done"&&sent.state!=="closed")sent=await config.provider.writeIssue(c.installationId,c.repositoryId,sent.number,{state:"closed",state_reason:"completed"});
remote=sent;
await transaction(ctx.connection,async session=>{
await valid(ctx,c,leaseId,session);
link=await ctx.githubLinks.findOneAndUpdate({connectionId:c._id,issueId:issue._id},{$set:{remoteId:String(sent.id),number:sent.number,url:sent.html_url,snapshot:local,state:"synced",lastSyncedAt:new Date(),externalState:sent.state_reason??sent.state},$unset:{remoteSnapshot:1}},{session,upsert:true,returnDocument:"after"});
await event(ctx,session,{projectId:c.projectId,issueId:issue._id,actorId:String(c.actorId),actorSource:"github",externalActor:{id:"github",name:"GitHub"},action:"github.synchronized"});
await ctx.githubOperations.updateOne({_id:op._id},{$set:{ambiguous:false}},{session});await finish(ctx,op,session);
});
}
export async function runGithub(ctx:Context,config:GitHubConfig,limit=5,connectionId?:string){
let processed=0;
const now=new Date();
const ready=await ctx.githubOperations.distinct("connectionId",{$or:[{state:"pending",nextAttemptAt:{$lte:now}},{state:"working",leaseUntil:{$lte:now}}]});
const connections=await ctx.githubConnections.find({active:true,state:"connected",_id:connectionId?{$eq:connectionId,$in:ready}:{$in:ready}}).sort({updatedAt:1}).limit(50);
for(const candidate of connections){
if(processed>=limit)break;
const leaseId=randomUUID(),now=new Date();
const c=await ctx.githubConnections.findOneAndUpdate({_id:candidate._id,active:true,state:"connected",$or:[{leaseUntil:{$lte:now}},{leaseUntil:null}]},{$set:{leaseId,leaseUntil:new Date(Date.now()+300000)}},{returnDocument:"after"});
if(!c)continue;
try{
const op=await ctx.githubOperations.findOneAndUpdate({connectionId:c._id,generation:c.generation,$or:[{state:"pending",nextAttemptAt:{$lte:now}},{state:"working",leaseUntil:{$lte:now}}]},{$set:{state:"working",leaseId,leaseUntil:new Date(Date.now()+300000)},$inc:{attempts:1}},{sort:{createdAt:1},returnDocument:"after"});
if(!op)continue;
processed++;
try{
await config.provider.verify(await actorToken(ctx,config,String(c.actorId)),c.installationId,c.repositoryId);
await valid(ctx,c,leaseId);
if(op.kind==="inbound")await inbound(ctx,config,c,op,leaseId);else await outbound(ctx,config,c,op,leaseId);
}catch(error){
const status=error instanceof ProviderError?error.status:500;
const state=status===410?"cancelled":status===409?"conflict":op.attempts>=5?"error":"pending";
const failure=status===409?"Synchronization requires owner review.":status===401||status===403||status===404?"GitHub authorization was revoked.":"GitHub synchronization failed.";
await transaction(ctx.connection,async session=>{
await ctx.githubOperations.updateOne({_id:op._id,leaseId},{$set:{state,failure,nextAttemptAt:new Date(Date.now()+1000*Math.max(2**op.attempts*10,error instanceof ProviderError?error.retryAfter:30))}},{session});
if([401,403,404].includes(status))await ctx.githubConnections.updateOne({_id:c._id,active:true},{$set:{state:"paused",lastError:failure}},{session});
if(state==="error"||state==="conflict"||[401,403,404].includes(status)){
await event(ctx,session,{projectId:c.projectId,issueId:op.issueId??undefined,actorId:String(c.actorId),actorSource:"github",externalActor:{id:"github",name:"GitHub"},action:"github.sync_failed"});
const record=await ctx.activities.findOne({projectId:c.projectId,action:"github.sync_failed"}).sort({createdAt:-1}).session(session);
if(record)await new ctx.notifications({recipientId:c.actorId,projectId:c.projectId,issueId:op.issueId??null,sourceEventId:record._id,type:"github.sync_failed"}).save({session});
}
});
}
}finally{await ctx.githubConnections.updateOne({_id:c._id,leaseId},{$unset:{leaseId:1,leaseUntil:1}});}
}
return {processed};
}

// Await the bounded attempt before responding; durable jobs remain available to the scheduler.
export async function kickGithub(ctx:Context,config:GitHubConfig|undefined,projectId:string){
if(!config||config.deferSync)return;
try{
const c=await ctx.githubConnections.findOne({projectId,active:true,state:"connected"}).select("_id");
if(c)await runGithub(ctx,config,1,String(c._id));
}catch{console.error("GitHub immediate synchronization deferred to scheduled worker.");}
}
