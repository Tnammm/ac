import {DatabaseSync} from 'node:sqlite'
import {createHash,randomUUID} from 'node:crypto'
export const digest=data=>createHash('sha256').update(data).digest('hex')
export function open(file){
 const db=new DatabaseSync(file)
 db.exec('PRAGMA busy_timeout=3000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;')
 if(db.prepare('PRAGMA user_version').get().user_version>1) throw Error('schema too new')
 db.exec(`BEGIN IMMEDIATE;
 CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,owner TEXT REFERENCES users(id),expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS player_profiles(owner TEXT PRIMARY KEY REFERENCES users(id),name TEXT,avatar TEXT);
 CREATE TABLE IF NOT EXISTS user_settings(owner TEXT PRIMARY KEY REFERENCES users(id),settings TEXT CHECK(json_valid(settings)));
 CREATE TABLE IF NOT EXISTS player_events(owner TEXT REFERENCES users(id),id TEXT,at INTEGER,kind TEXT,species TEXT,cause TEXT,session TEXT,PRIMARY KEY(owner,id));
 CREATE INDEX IF NOT EXISTS history ON player_events(owner,at DESC);
 CREATE TABLE IF NOT EXISTS server_instances(id TEXT PRIMARY KEY,build TEXT,updated INTEGER);
 CREATE TABLE IF NOT EXISTS server_capabilities(server TEXT REFERENCES server_instances(id),build TEXT,name TEXT,evidence TEXT,PRIMARY KEY(server,build,name));
 CREATE TABLE IF NOT EXISTS dinosaur_records(owner TEXT REFERENCES users(id),id TEXT,build TEXT NOT NULL,species TEXT NOT NULL,saved INTEGER,status TEXT,details TEXT,PRIMARY KEY(owner,id));
 CREATE TABLE IF NOT EXISTS dinosaur_snapshots(owner TEXT,id TEXT,payload BLOB NOT NULL,checksum TEXT NOT NULL,PRIMARY KEY(owner,id),FOREIGN KEY(owner,id) REFERENCES dinosaur_records(owner,id));
 CREATE TABLE IF NOT EXISTS garage_operations(id TEXT PRIMARY KEY,owner TEXT REFERENCES users(id),action TEXT,record TEXT,status TEXT,created INTEGER);
 CREATE UNIQUE INDEX IF NOT EXISTS pending ON garage_operations(owner) WHERE status IN ('PENDING','RECONCILIATION_REQUIRED');
 CREATE TABLE IF NOT EXISTS audit_logs(at INTEGER,operation TEXT,event TEXT);
 PRAGMA user_version=1; COMMIT;`)
 return db
}
export function transaction(db,work){
 db.exec('BEGIN IMMEDIATE')
 try{const result=work();db.exec('COMMIT');return result}
 catch(e){db.exec('ROLLBACK');throw e}
}
export function signIn(db,id,key){
 transaction(db,()=>{
 const now=Date.now()
 db.prepare('INSERT OR IGNORE INTO users VALUES(?,?)').run(id,now)
 db.prepare('INSERT OR IGNORE INTO player_profiles(owner) VALUES(?)').run(id)
 db.prepare('DELETE FROM sessions WHERE expires<=? OR hash=?').run(now,digest(key))
 db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(key),id,now+86400000)
 db.prepare("INSERT INTO audit_logs VALUES(?,NULL,'steam.verified')").run(now)
 })
}
export function owner(db,key){
 return db.prepare('SELECT owner FROM sessions WHERE hash=? AND expires>?').get(digest(key),Date.now())?.owner
}
export function garage(db,user){
 return db.prepare("SELECT id,species,saved,status,build,details FROM dinosaur_records WHERE owner=? AND status='STORED' ORDER BY saved DESC").all(user)
}
export async function operate(db,user,action,id,key,bridge){
 if(!user||!['save','load'].includes(action)||!bridge?.ready(user,action))throw Error('UNSUPPORTED')
 const build=bridge.build
 const prior=db.prepare('SELECT * FROM garage_operations WHERE owner=? AND id=?').get(user,key)
 if(prior){
 if(prior.action!==action||prior.record!==id)throw Error('CONFLICT')
 return prior.status
 }
 let payload
 transaction(db,()=>{
 if(action==='load'){
 const row=db.prepare("SELECT payload,checksum FROM dinosaur_records JOIN dinosaur_snapshots USING(owner,id) WHERE owner=? AND id=? AND status='STORED' AND build=?").get(user,id,build)
 if(!row||digest(row.payload)!==row.checksum)throw Error('INVALID_RECORD')
 payload=Buffer.from(row.payload).toString('base64')
 }
 db.prepare("INSERT INTO garage_operations VALUES(?,?,?,?,'PENDING',?)").run(key,user,action,id,Date.now())
 })
 try{
 const ack=await bridge.send({key,user,action,id,build,payload})
 if(ack.key!==key||ack.user!==user||ack.build!==build||ack.action!==action||ack.id!==id||!bridge.ready(user,action))throw Error()
 return transaction(db,()=>{
 const status=ack.rejected===true&&ack.changed===false?'FAILED':'CONFIRMED'
 if(status==='CONFIRMED'){
 if(ack.confirmed!==true||ack.verified!==true)throw Error()
 if(action==='save'){
 const bytes=Buffer.from(ack.payload,'base64')
 if(!bytes.length||digest(bytes)!==ack.checksum||!ack.species||!Number.isSafeInteger(ack.saved)||ack.parked!==true)throw Error()
 const record=randomUUID()
 db.prepare("INSERT INTO dinosaur_records VALUES(?,?,?,?,?,'STORED',?)").run(user,record,build,ack.species,ack.saved,JSON.stringify({growth:ack.growth,prime:ack.prime,elder:ack.elder}))
 db.prepare('INSERT INTO dinosaur_snapshots VALUES(?,?,?,?)').run(user,record,bytes,ack.checksum)
 if(digest(db.prepare('SELECT payload FROM dinosaur_snapshots WHERE owner=? AND id=?').get(user,record).payload)!==ack.checksum)throw Error()
 }else if(ack.restored!==true||ack.checksum!==digest(Buffer.from(payload,'base64'))||db.prepare("UPDATE dinosaur_records SET status='LOADED' WHERE owner=? AND id=? AND status='STORED'").run(user,id).changes!==1)throw Error()
 }
 db.prepare('UPDATE garage_operations SET status=? WHERE id=?').run(status,key)
 db.prepare('INSERT INTO audit_logs VALUES(?,?,?)').run(Date.now(),key,status)
 return status
 })
 }catch{
 db.prepare("UPDATE garage_operations SET status='RECONCILIATION_REQUIRED' WHERE id=?").run(key)
 return 'RECONCILIATION_REQUIRED'
 }
}
