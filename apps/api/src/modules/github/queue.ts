import type {ClientSession,Types} from "mongoose";
import type {Context} from "../context.js";
export async function enqueueIssue(ctx:Context,session:ClientSession,projectId:Types.ObjectId,issueId:Types.ObjectId,sourceVersion:number){
const connection=await ctx.githubConnections.findOne({projectId,active:true}).session(session);
if(!connection)return;
await new ctx.githubOperations({connectionId:connection._id,generation:connection.generation,issueId,sourceVersion,kind:"outbound",dedupeKey:"issue:"+connection._id+":"+issueId+":"+sourceVersion}).save({session});
}
