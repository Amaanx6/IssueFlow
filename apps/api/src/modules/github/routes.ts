import {Router} from "express";
import {z} from "zod";
import {randomBytes,createHash} from "node:crypto";
import {objectId,version,pagination} from "@issueflow/shared";
import {Types} from "mongoose";
import type {Context} from "../context.js";
import type {GitHubConfig} from "./provider.js";
import {ProviderError} from "./provider.js";
import {parse,HttpError,expectedVersion,checkVersion,unavailable} from "../http.js";
import {access,participant} from "../projects/access.js";
import {issueAccess} from "../issues/service.js";
import {transaction} from "../../config/transaction.js";
import {event} from "../events.js";
import {kickGithub} from "./worker.js";
import {verifiedSession} from "../../middleware/auth.js";
import {seal,actorToken} from "./secrets.js";
const providerId=z.string().regex(/^[1-9]\d*$/).max(20);
const labels=z.strictObject({low:z.string().min(1).max(50),medium:z.string().min(1).max(50),high:z.string().min(1).max(50),urgent:z.string().min(1).max(50)}).refine(v=>new Set(Object.values(v)).size===4);
const settings=z.strictObject({priorityLabels:labels,mappings:z.array(z.strictObject({userId:objectId,githubId:providerId,login:z.string().min(1).max(100)})).max(10)});
const digest=(s:string)=>createHash("sha256").update(s).digest("hex");
const publicConnection=(c:InstanceType<Context["githubConnections"]>)=>({id:String(c._id),repositoryId:c.repositoryId,repositoryName:c.repositoryName,visibility:c.visibility,state:c.state,generation:c.generation,priorityLabels:c.priorityLabels,mappings:c.mappings.map(m=>({userId:String(m.userId),githubId:m.githubId,login:m.login})),lastError:c.lastError});
export async function disconnectProject(ctx:Context, projectId:Types.ObjectId, actor:string, session:import("mongoose").ClientSession) {
  const connection = await ctx.githubConnections.findOneAndUpdate(
    {projectId, active:true},
    {$set:{active:false,state:"disconnected"},$inc:{generation:1}},
    {session},
  );
  if (!connection) return false;
  await ctx.githubOperations.updateMany(
    {connectionId:connection._id,state:{$in:["pending","working","error","conflict"]}},
    {$set:{state:"cancelled"}},{session},
  );
  await event(ctx,session,{projectId,actorId:actor,action:"github.disconnected"});
  return true;
}
export async function disconnectRequired(ctx:Context,projectId:Types.ObjectId,session:import("mongoose").ClientSession){
if(await ctx.githubConnections.exists({projectId,active:true}).session(session))throw new HttpError(409,"VERSION_CONFLICT","Disconnect GitHub first.");
}
export function githubRoutes(ctx:Context,config:GitHubConfig|undefined,secret:string,ping:()=>Promise<boolean>,webOrigin?:string):Router{
const router=Router();
router.use(["/github","/projects/:projectId/github","/issues/:issueId/github"],(_req,_res,next)=>{
if(!config)throw new HttpError(503,"INTEGRATION_UNAVAILABLE","GitHub integration is not configured.");_res.set("Cache-Control","no-store");next();
});
router.get("/github/status",async(req,res)=>{
const {projectId}=parse(z.strictObject({projectId:objectId}),req.query);
await access(ctx,projectId,req.user!.id,{owner:true});
const grant=await ctx.githubGrants.findOne({actorId:req.user!.id}).select("login expiresAt refreshToken");
res.json({data:{authorized:!!grant&&(!grant.expiresAt||grant.expiresAt.getTime()>Date.now()||!!grant.refreshToken),login:grant?.login??null,installationUrl:config!.installationUrl??null}});
});
router.get("/github/installations",async(req,res)=>{
const input=parse(pagination.pick({page:true}).extend({projectId:objectId}),req.query);
await access(ctx,input.projectId,req.user!.id,{owner:true,write:true});
const rows=await config!.provider.installations(await actorToken(ctx,config!,req.user!.id),input.page);
res.json({data:rows.map(r=>({id:String(r.id),login:r.account.login,repositorySelection:r.repository_selection})),meta:{page:input.page,pageSize:50,hasMore:rows.length===50}});
});
router.post("/github/connect",async(req,res)=>{
const {projectId}=parse(z.strictObject({projectId:objectId}),req.body),actor=req.user!.id;
await access(ctx,projectId,actor,{owner:true,write:true});
const session=verifiedSession(req,secret);
if(!session||session._id!==actor)throw new HttpError(401,"UNAUTHENTICATED","Authentication required.");
const state=randomBytes(32).toString("hex");
await new ctx.githubStates({digest:digest(state),actorId:actor,projectId,sessionVersion:session.sessionVersion,expiresAt:new Date(Date.now()+600000)}).save();
res.set("Cache-Control","no-store");
res.json({data:{authorizationUrl:config!.provider.authorize(state)}});
});
router.get("/github/callback",async(req,res)=>{
const input=parse(z.strictObject({state:z.string().regex(/^[a-f0-9]{64}$/),iss:z.literal("https://github.com/login/oauth").optional(),code:z.string().min(1).max(512).optional(),error:z.string().max(100).optional(),error_description:z.string().max(1000).optional(),error_uri:z.string().max(1000).optional(),installation_id:providerId.optional(),setup_action:z.string().optional()}),req.query);
if(!(await ping().catch(()=>false)))throw new HttpError(503,"DB_UNAVAILABLE","Database unavailable.");
const session=verifiedSession(req,secret);
const state=await ctx.githubStates.findOneAndDelete({digest:digest(input.state),expiresAt:{$gt:new Date()},...(session?{actorId:session._id,sessionVersion:session.sessionVersion}:{})});
if(!state)throw new HttpError(400,"VALIDATION_ERROR","Authorization expired or does not match this account.");
const actor=String(state.actorId);
if(!Number.isSafeInteger(state.sessionVersion)||!await ctx.users.exists({_id:actor,sessionVersion:state.sessionVersion}))throw new HttpError(401,"UNAUTHENTICATED","Authorization session expired. Start again from IssueFlow.");
await access(ctx,String(state.projectId),actor,{owner:true,write:true});
if(input.error||!input.code){res.redirect(303,`${webOrigin??""}/projects/${String(state.projectId)}/integrations?github=denied`);return;}
const tokens=await config!.provider.exchange(input.code),viewer=await config!.provider.viewer(tokens.access_token);
const existing=await ctx.githubGrants.findOne({githubId:String(viewer.id)});
if(existing&&String(existing.actorId)!==actor)throw new HttpError(409,"VERSION_CONFLICT","GitHub account is already linked to another account.");
const grant=await ctx.githubGrants.findOne({actorId:actor})??new ctx.githubGrants({actorId:actor});
if(grant.githubId&&grant.githubId!==String(viewer.id)&&await ctx.githubConnections.exists({actorId:actor,active:true}))throw new HttpError(409,"VERSION_CONFLICT","Disconnect existing repositories before changing GitHub accounts.");
grant.set({githubId:String(viewer.id),login:viewer.login,token:seal(tokens.access_token,config!.encryptionKey),refreshToken:tokens.refresh_token?seal(tokens.refresh_token,config!.encryptionKey):undefined,expiresAt:tokens.expires_in?new Date(Date.now()+tokens.expires_in*1000):undefined});
await grant.save();
res.set("Cache-Control","no-store");
res.redirect(303,`${webOrigin??""}/projects/${String(state.projectId)}/integrations?github=authorized`);
});
router.get("/github/repositories",async(req,res)=>{
const input=parse(pagination.pick({page:true}).extend({projectId:objectId,installationId:providerId}),req.query);
await access(ctx,input.projectId,req.user!.id,{owner:true,write:true});
const token=await actorToken(ctx,config!,req.user!.id);
const rows=await config!.provider.repositories(token,input.installationId,input.page);
res.json({data:rows.map(r=>({id:String(r.id),name:r.full_name,visibility:r.private?"private":"public"})),meta:{page:input.page,pageSize:50,hasMore:rows.length===50}});
});
router.get("/projects/:projectId/github",async(req,res)=>{
const p=await access(ctx,req.params.projectId,req.user!.id,{owner:true});
const c=await ctx.githubConnections.findOne({projectId:p._id,active:true});
res.json({data:c?publicConnection(c):{state:"disconnected"}});
});
router.post("/projects/:projectId/github",async(req,res)=>{
const actor=req.user!.id,input=parse(settings.extend({version,installationId:providerId,repositoryId:providerId,consent:z.literal(true)}),req.body);
await access(ctx,req.params.projectId,actor,{owner:true,write:true});
const token=await actorToken(ctx,config!,actor),verified=await config!.provider.verify(token,input.installationId,input.repositoryId);
const data=await transaction(ctx.connection,async session=>{
const p=await access(ctx,req.params.projectId,actor,{owner:true,write:true,session});checkVersion(p.version,input.version);
if(await ctx.githubConnections.exists({$or:[{projectId:p._id},{repositoryId:input.repositoryId}],active:true}).session(session))throw new HttpError(409,"VERSION_CONFLICT","Project or repository already has an active connection.");
for(const mapping of input.mappings){if(!participant(p,mapping.userId)||!await ctx.githubGrants.exists({actorId:mapping.userId,githubId:mapping.githubId,login:mapping.login}).session(session))throw new HttpError(400,"VALIDATION_ERROR","Identity mappings require verified participant accounts.");}
if(new Set(input.mappings.map(m=>m.userId)).size!==input.mappings.length||new Set(input.mappings.map(m=>m.githubId)).size!==input.mappings.length)throw new HttpError(400,"VALIDATION_ERROR","Identity mappings must be unique.");
p.version++;await p.save({session});
await ctx.githubInstallations.updateOne({installationId:input.installationId},{$set:{accountId:verified.accountId,permissions:verified.permissions,state:"active"}},{session,upsert:true});
const c=await new ctx.githubConnections({projectId:p._id,actorId:actor,installationId:input.installationId,repositoryId:input.repositoryId,repositoryName:verified.repository.full_name,visibility:verified.repository.private?"private":"public",priorityLabels:input.priorityLabels,mappings:input.mappings,connectedAt:new Date()}).save({session});
await event(ctx,session,{projectId:p._id,actorId:actor,action:"github.connected"});
return publicConnection(c);
});res.status(201).json({data});
});
router.patch("/projects/:projectId/github",async(req,res)=>{
const actor=req.user!.id,input=parse(settings.extend({version,generation:version}),req.body);
const p=await access(ctx,req.params.projectId,actor,{owner:true,write:true});
const c=await ctx.githubConnections.findOne({projectId:p._id,active:true});if(!c)throw unavailable();
await config!.provider.verify(await actorToken(ctx,config!,actor),c.installationId,c.repositoryId);
const data=await transaction(ctx.connection,async session=>{
const project=await access(ctx,String(p._id),actor,{owner:true,write:true,session});checkVersion(project.version,input.version);
const current=await ctx.githubConnections.findOne({_id:c._id,active:true,generation:input.generation}).session(session);if(!current)throw new HttpError(409,"VERSION_CONFLICT","Connection changed.");
for(const m of input.mappings)if(!participant(project,m.userId)||!await ctx.githubGrants.exists({actorId:m.userId,githubId:m.githubId,login:m.login}).session(session))throw new HttpError(400,"VALIDATION_ERROR","Unverified mapping.");
if(new Set(input.mappings.map(m=>m.userId)).size!==input.mappings.length||new Set(input.mappings.map(m=>m.githubId)).size!==input.mappings.length)throw new HttpError(400,"VALIDATION_ERROR","Duplicate mapping.");
project.version++;await project.save({session});current.set({priorityLabels:input.priorityLabels,mappings:input.mappings,state:"connected",lastError:null});await current.save({session});
await event(ctx,session,{projectId:p._id,actorId:actor,action:"github.configured"});
return publicConnection(current);
});res.json({data});
});
router.delete("/projects/:projectId/github",async(req,res)=>{
const actor=req.user!.id,expected=expectedVersion(req);
await transaction(ctx.connection,async session=>{
const p=await access(ctx,req.params.projectId,actor,{owner:true,write:true,session});checkVersion(p.version,expected);
if (!await disconnectProject(ctx,p._id,actor,session)) throw unavailable();
p.version++;await p.save({session});
});res.status(204).end();
});
router.get("/issues/:issueId/github",async(req,res)=>{
const {issue,project}=await issueAccess(ctx,req.params.issueId,req.user!.id);
const c=await ctx.githubConnections.findOne({projectId:project._id,active:true});
if(!c){res.json({data:{state:"disconnected"}});return;}
const link=await ctx.githubLinks.findOne({connectionId:c._id,issueId:issue._id}),operation=await ctx.githubOperations.findOne({connectionId:c._id,issueId:issue._id}).sort({createdAt:-1});
const prs=await ctx.pullRequests.find({connectionId:c._id,issueIds:issue._id}).sort({number:-1}).limit(20);
res.json({data:{state:c.state==="paused"?"paused":operation&&operation.state!=="done"?operation.state:link?.state??"unlinked",number:link?.number??null,url:link?.url??null,lastSyncedAt:link?.lastSyncedAt??null,failure:c.state==="paused"?c.lastError:operation?.failure??null,externalState:link?.externalState??null,remoteSnapshot:link?.state==="conflict"?link.remoteSnapshot:null,pullRequests:prs.map(p=>({number:p.number,title:p.title,url:p.url,author:p.author,branch:p.branch,state:p.state,mergedAt:p.mergedAt??null}))}});
});
router.get("/issues/:issueId/github/discussion", async (req, res) => {
  const { page } = parse(pagination.pick({page:true}), req.query);
  const { issue, project } = await issueAccess(ctx, req.params.issueId, req.user!.id);
  const connection = await ctx.githubConnections.findOne({ projectId: project._id, active:true, state:"connected" });
  if (!connection) throw unavailable();
  const link = await ctx.githubLinks.findOne({connectionId:connection._id, issueId:issue._id});
  if (!link) throw unavailable();
  const data = await config!.provider.discussion(
    await actorToken(ctx, config!, String(connection.actorId)), connection.repositoryId, link.number, link.remoteId, page,
  );
  res.json({data});
});
router.post("/issues/:issueId/github/retry",async(req,res)=>{
const input=parse(z.strictObject({resolution:z.enum(["local","remote"]).optional()}),req.body);
const {issue,project}=await issueAccess(ctx,req.params.issueId,req.user!.id,{owner:true,write:true});
const c=await ctx.githubConnections.findOne({projectId:project._id,active:true,state:"connected"});if(!c)throw unavailable();
await config!.provider.verify(await actorToken(ctx,config!,req.user!.id),c.installationId,c.repositoryId);
const op=await ctx.githubOperations.findOne({connectionId:c._id,issueId:issue._id,state:{$in:["error","conflict"]}}).sort({createdAt:-1});if(!op)throw unavailable();
if(op.ambiguous)throw new HttpError(409,"VERSION_CONFLICT","Creation outcome is uncertain. Reconcile the external issue before retry.");
if(op.state==="conflict"&&!input.resolution)throw new HttpError(409,"VERSION_CONFLICT","Choose which version to keep.");
if(input.resolution)op.set("resolution",input.resolution);
op.state="pending";op.nextAttemptAt=new Date();op.attempts=0;await op.save();
await kickGithub(ctx,config,String(project._id));
res.status(202).json({data:{state:"pending"}});
});
router.use((error:unknown,_req:import("express").Request,_res:import("express").Response,next:import("express").NextFunction)=>{
if(error instanceof ProviderError)return next(new HttpError(error.status===403||error.status===401?403:503,error.status===403||error.status===401?"FORBIDDEN":"INTEGRATION_UNAVAILABLE","GitHub authorization or service unavailable."));
next(error);
});
return router;
}
