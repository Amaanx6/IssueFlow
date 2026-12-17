import {Schema,type Connection} from "mongoose";
const options={timestamps:true,autoCreate:false,autoIndex:false,bufferCommands:false,versionKey:false} as const;
const id={type:Schema.Types.ObjectId,required:true} as const;
const text={type:String,required:true} as const;
const snapshot=new Schema({title:String,description:String,status:String,priority:String,assigneeId:{type:String,default:null}},{_id:false});
const grant=new Schema({actorId:id,githubId:text,login:text,token:text,refreshToken:String,expiresAt:Date},options);
grant.index({actorId:1},{unique:true});grant.index({githubId:1},{unique:true});
const state=new Schema({digest:text,actorId:id,projectId:id,sessionVersion:{type:Number,required:true},expiresAt:{type:Date,required:true}},options);
state.index({digest:1},{unique:true});state.index({expiresAt:1},{expireAfterSeconds:0});
const installation=new Schema({installationId:text,accountId:text,permissions:{issues:String,pull_requests:String},state:{...text,enum:["active","paused"]}},options);
installation.index({installationId:1},{unique:true});
const connection=new Schema({
projectId:id,installationId:text,repositoryId:text,repositoryName:text,visibility:{...text,enum:["public","private"]},
actorId:id,state:{...text,enum:["connected","paused","disconnected"],default:"connected"},active:{type:Boolean,default:true},
generation:{type:Number,default:1},connectedAt:{type:Date,required:true},
priorityLabels:{low:String,medium:String,high:String,urgent:String},
mappings:[new Schema({userId:id,githubId:text,login:text},{_id:false})],
lastError:{type:String,default:null},leaseId:String,leaseUntil:Date
},options);
connection.index({projectId:1},{unique:true,partialFilterExpression:{active:true}});
connection.index({repositoryId:1},{unique:true,partialFilterExpression:{active:true}});
const link=new Schema({connectionId:id,issueId:id,remoteId:text,number:{type:Number,required:true},url:text,snapshot,
state:{...text,enum:["synced","pending","conflict","suspended","error"],default:"synced"},
externalState:{type:String,default:null},lastSyncedAt:Date,remoteSnapshot:snapshot},options);
link.index({connectionId:1,issueId:1},{unique:true});link.index({connectionId:1,remoteId:1},{unique:true});
const operation=new Schema({
dedupeKey:text,connectionId:id,generation:{type:Number,required:true},issueId:Schema.Types.ObjectId,deliveryId:String,
sourceVersion:Number,kind:{...text,enum:["outbound","inbound"]},
state:{...text,enum:["pending","working","done","error","conflict","cancelled"],default:"pending"},
leaseId:String,leaseUntil:Date,attempts:{type:Number,default:0},nextAttemptAt:{type:Date,default:Date.now},
failure:{type:String,default:null},ambiguous:{type:Boolean,default:false},resolution:{type:String,enum:["local","remote"]}
},options);
operation.index({dedupeKey:1},{unique:true});operation.index({state:1,nextAttemptAt:1});operation.index({leaseUntil:1});
const delivery=new Schema({deliveryId:text,event:text,action:text,installationId:text,repositoryId:String,remoteNumber:Number,remoteId:String,issueNumbers:[Number],processedAt:Date,expiresAt:Date},options);
delivery.index({deliveryId:1},{unique:true});delivery.index({expiresAt:1},{expireAfterSeconds:0});
const pr=new Schema({connectionId:id,repositoryId:text,number:{type:Number,required:true},title:text,url:text,author:text,branch:text,state:text,mergedAt:Date,issueIds:[Schema.Types.ObjectId]},options);
pr.index({repositoryId:1,number:1},{unique:true});
export function githubModels(c:Connection,p=""){
return {githubGrants:c.model(p+"GithubGrant",grant,p+"github_grants"),githubStates:c.model(p+"GithubState",state,p+"github_states"),githubInstallations:c.model(p+"GithubInstallation",installation,p+"github_installations"),githubConnections:c.model(p+"GithubConnection",connection,p+"github_connections"),githubLinks:c.model(p+"GithubLink",link,p+"github_issue_links"),githubOperations:c.model(p+"GithubOperation",operation,p+"github_sync_operations"),githubDeliveries:c.model(p+"GithubDelivery",delivery,p+"webhook_deliveries"),pullRequests:c.model(p+"PullRequest",pr,p+"pull_requests")};
}
