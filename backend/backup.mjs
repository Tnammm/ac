import {DatabaseSync,backup} from 'node:sqlite'
import {existsSync} from 'node:fs'
const [source,target,mode]=process.argv.slice(2)
if(existsSync(target))throw Error('Target exists')
const db=new DatabaseSync(source,{readOnly:true})
await backup(db,target)
db.close()
const copy=new DatabaseSync(target)
if(copy.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||copy.prepare('PRAGMA foreign_key_check').get()||copy.prepare('PRAGMA user_version').get().user_version!==1)throw Error('Invalid backup')
for(const table of ['users','sessions','player_profiles','dinosaur_records','dinosaur_snapshots','garage_operations','player_events','server_instances','server_capabilities','user_settings','audit_logs'])copy.prepare('SELECT 1 FROM '+table+' LIMIT 1').get()
if(mode==='restore')copy.exec('DELETE FROM sessions')
copy.close()
