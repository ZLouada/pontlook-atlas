// Run on a trusted workstation. Output is PRIVATE SQL. Never check it into Git.
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import {z} from 'zod';
const gate=z.string().regex(/^[0-9a-f]{64}$/).parse(process.env.ATLAS_GATE);
const members=["OWNER_EMAIL","MEMBER_ONE_EMAIL","MEMBER_TWO_EMAIL"].map(k=>
 z.string().email().regex(/^[a-z0-9.+_-]+@[a-z0-9.-]+$/).parse(process.env[k]));
if(new Set(members).size!==3)throw Error('Use three distinct identities');
const digest=createHash("sha256").update(gate).digest("hex");
const sql=[
 "begin;",
 "insert into atlas_private.gateway(fingerprint) values(decode('"+digest+"','hex'));",
 ...members.map((mail,i)=>"insert into atlas_private.roster(slot,email) values("+(i+1)+",'"+mail+"');"),
 "commit;"
];
fs.mkdirSync("private",{recursive:true,mode:0o700});
fs.writeFileSync("private/provision.sql",sql.join("\n"),{flag:"wx",mode:0o600});
