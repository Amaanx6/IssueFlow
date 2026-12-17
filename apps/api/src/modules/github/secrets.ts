import {createCipheriv,createDecipheriv,randomBytes} from "node:crypto";
import type {Context} from "../context.js";
import type {GitHubConfig} from "./provider.js";
import {ProviderError} from "./provider.js";
export function seal(value:string,key:string){const iv=randomBytes(12),cipher=createCipheriv("aes-256-gcm",Buffer.from(key,"hex"),iv);return Buffer.concat([iv,cipher.update(value,"utf8"),cipher.final(),cipher.getAuthTag()]).toString("base64");}
export function unseal(value:string,key:string){const raw=Buffer.from(value,"base64"),decipher=createDecipheriv("aes-256-gcm",Buffer.from(key,"hex"),raw.subarray(0,12));decipher.setAuthTag(raw.subarray(-16));return Buffer.concat([decipher.update(raw.subarray(12,-16)),decipher.final()]).toString("utf8");}
export async function actorToken(ctx:Context,config:GitHubConfig,actorId:string){
const grant=await ctx.githubGrants.findOne({actorId});if(!grant)throw new ProviderError(401);
if(grant.expiresAt&&grant.expiresAt.getTime()<Date.now()+60000){
if(!grant.refreshToken)throw new ProviderError(401);
const tokens=await config.provider.refresh(unseal(grant.refreshToken,config.encryptionKey));
grant.token=seal(tokens.access_token,config.encryptionKey);if(tokens.refresh_token)grant.refreshToken=seal(tokens.refresh_token,config.encryptionKey);
grant.expiresAt=tokens.expires_in?new Date(Date.now()+tokens.expires_in*1000):undefined;
await grant.save();
}
return unseal(grant.token,config.encryptionKey);
}
