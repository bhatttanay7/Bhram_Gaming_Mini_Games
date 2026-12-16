import 'dotenv/config'
import bcrypt from 'bcryptjs'
import pool from './pool.js'

const email=String(process.env.ADMIN_EMAIL||'').trim().toLowerCase()
const password=String(process.env.ADMIN_PASSWORD||'')
const fullName=String(process.env.ADMIN_FULL_NAME||'Bhram Admin').trim().slice(0,80)||'Bhram Admin'
if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<8||password.length>128){
  console.error('Set ADMIN_EMAIL and an ADMIN_PASSWORD of 8–128 characters before provisioning.')
  process.exitCode=1
  await pool.end()
}else{
  const client=await pool.connect()
  try{
    await client.query('BEGIN')
    const passwordHash=await bcrypt.hash(password,12)
    const {rows:existing}=await client.query('SELECT id FROM users WHERE LOWER(email)=LOWER($1) FOR UPDATE',[email])
    let userId
    if(existing[0]){
      userId=existing[0].id
      await client.query('UPDATE users SET password_hash=$2,is_admin=TRUE,updated_at=NOW() WHERE id=$1',[userId,passwordHash])
    }else{
      const {rows}=await client.query('INSERT INTO users(email,password_hash,is_admin) VALUES($1,$2,TRUE) RETURNING id',[email,passwordHash])
      userId=rows[0].id
    }
    await client.query(`INSERT INTO player_profiles(user_id,full_name,display_name) VALUES($1,$2,'Admin')
      ON CONFLICT(user_id) DO UPDATE SET full_name=COALESCE(player_profiles.full_name,EXCLUDED.full_name),updated_at=NOW()`,[userId,fullName])
    await client.query('INSERT INTO user_settings(user_id) VALUES($1) ON CONFLICT(user_id) DO NOTHING',[userId])
    await client.query('COMMIT')
    console.log(`Admin account ready for ${email}.`)
  }catch(error){await client.query('ROLLBACK').catch(()=>{});console.error('Could not provision admin:',error.message);process.exitCode=1}
  finally{client.release();await pool.end()}
}
