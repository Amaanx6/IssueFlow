import express,{Router} from "express";
import {createHmac,timingSafeEqual} from "node:crypto";
import {z} from "zod";
import type {Context} from "../context.js";
import type {GitHubConfig} from "./provider.js";
import {parse,HttpError} from "../http.js";
import {runGithub} from "./worker.js";
import {transaction} from "../../config/transaction.js";
export function githubWebhook(ctx:Context,config:GitHubConfig,ping:()=>Promise<boolean>):Router{
const router=Router();
router.post("/",express.raw({type:"application/json",limit:"2mb"}),async(req,res)=>{
const signature=req.get("X-Hub-Signature-256");
if(!Buffer.isBuffer(req.body)||!signature||!/^sha256=[a-f0-9]{64}$/.test(signature)||!timingSafeEqual(Buffer.from(signature.slice(7),"hex"),createHmac("sha256",config.webhookSecret).update(req.body).digest()))throw new HttpError(403,"FORBIDDEN","Invalid webhook signature.");
const deliveryId=parse(z.uuid(),req.get("X-GitHub-Delivery")),name=parse(z.string().max(80),req.get("X-GitHub-Event"));
if(!["issues","pull_request","installation","installation_repositories"].includes(name)){res.status(204).end();return;}
let json:unknown;try{json=JSON.parse(req.body.toString("utf8"));}catch{throw new HttpError(400,"VALIDATION_ERROR","Invalid delivery.");}
const payload=parse(z.object({action:z.string(),installation:z.object({id:z.number().int().positive()}),repository:z.object({id:z.number().int().positive()}).optional(),issue:z.object({id:z.number().int().positive(),number:z.number().int().positive()}).optional(),pull_request:z.object({id:z.number().int().positive(),number:z.number().int().positive()}).optional(),repositories_removed:z.array(z.object({id:z.number().int().positive()})).optional()}),json);
if(!await ping().catch(()=>false))throw new HttpError(503,"DB_UNAVAILABLE","Database unavailable.");
const installationId=String(payload.installation.id);
try{
await transaction(ctx.connection,async session=>{
if(await ctx.githubDeliveries.exists({deliveryId}).session(session))return;
const remote=payload.issue??payload.pull_request;
const delivery=await new ctx.githubDeliveries({deliveryId,event:name,action:payload.action,installationId,repositoryId:payload.repository?String(payload.repository.id):undefined,remoteNumber:remote?.number,remoteId:remote?String(remote.id):undefined}).save({session});
const revoked=name==="installation"&&["deleted","suspend","new_permissions_accepted"].includes(payload.action);
const removed=name==="installation_repositories"&&payload.action==="removed";
if(revoked||removed){
const filter={installationId,active:true,...(removed?{repositoryId:{$in:(payload.repositories_removed??[]).map(r=>String(r.id))}}:{})};
await ctx.githubConnections.updateMany(filter,{$set:{state:"paused",lastError:"Repository authorization changed."},$inc:{generation:1}},{session});
await ctx.githubInstallations.updateOne({installationId},{$set:{state:"paused"}},{session});
delivery.processedAt=new Date();delivery.expiresAt=new Date(Date.now()+7*86400000);await delivery.save({session});return;
}
const actions=name==="issues"?["opened","edited","assigned","unassigned","labeled","unlabeled","closed","reopened"]:name==="pull_request"?["opened","edited","closed","reopened","synchronize"]:[];
const c=payload.repository&&actions.includes(payload.action)?await ctx.githubConnections.findOne({installationId,repositoryId:String(payload.repository.id),active:true,state:"connected"}).session(session):null;
if(c&&remote)await new ctx.githubOperations({dedupeKey:"delivery:"+deliveryId,connectionId:c._id,generation:c.generation,deliveryId,kind:"inbound"}).save({session});
else{delivery.processedAt=new Date();delivery.expiresAt=new Date(Date.now()+7*86400000);await delivery.save({session});}
});
}catch(error){if(!(error instanceof Error&&"code" in error&&error.code===11000))throw error;}
if(payload.repository&&!config.deferSync){
try{
const c=await ctx.githubConnections.findOne({installationId,repositoryId:String(payload.repository.id),active:true,state:"connected"}).select("_id");
if(c)await runGithub(ctx,config,1,String(c._id));
}catch{console.error("GitHub webhook synchronization deferred to scheduled worker.");}
}
res.status(202).json({data:{accepted:true}});
});
return router;
}
