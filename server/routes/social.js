import { Router } from 'express'
import pool from '../db/pool.js'
import { requireAuth } from '../middleware/auth.js'
import { applyOnlineMove, createOnlineMatch, onlineGameSlugs, privateMatch } from '../games/onlineEngines.js'

const router = Router()
router.use(requireAuth)
const isDatabaseId = (value) => /^\d{1,19}$/.test(value) && BigInt(value) > 0n && BigInt(value) <= 9223372036854775807n

const profileColumns = `u.id, u.username, p.full_name, p.display_name, p.avatar_url, p.bio,
  COALESCE(p.full_name, p.display_name, u.username, 'Player') AS player_name,
  COALESCE(p.profile_visibility, 'private') AS profile_visibility,
  (u.last_seen_at > NOW() - INTERVAL '90 seconds') AS online`

router.post('/presence', async (req, res, next) => {
  try {
    await pool.query('UPDATE users SET last_seen_at = NOW() WHERE id = $1 AND is_active = TRUE', [req.user.id])
    res.json({ ok: true })
  } catch (error) { next(error) }
})

router.get('/notifications', async (req, res, next) => {
  const includeRead = req.query.all === 'true'
  try {
    // Older app builds could leave the original invite notification after a response.
    await pool.query(`DELETE FROM notifications n USING game_challenges c
      WHERE n.user_id = $1 AND n.kind = 'game_challenge'
        AND n.payload->>'challengeId' = c.id::text AND c.status <> 'pending'`, [req.user.id])
    const { rows } = await pool.query(`
      SELECT id::text, kind, title, body, created_at, payload, read_at, FALSE AS message_alert FROM notifications
        WHERE user_id=$1 AND ($2::boolean OR read_at IS NULL)
          AND NOT(kind='game_arrival' AND payload->>'dismissed'='true')
      UNION ALL
      SELECT ('message:' || m.id)::text, 'message', 'New message',
        COALESCE(p.full_name,u.username,'Friend') || ': ' || LEFT(m.body,120), m.created_at,
        jsonb_build_object('friendId',u.id), m.read_at, TRUE AS message_alert
        FROM chat_messages m JOIN users u ON u.id=m.sender_id
        LEFT JOIN player_profiles p ON p.user_id=u.id
        WHERE m.recipient_id=$1 AND ($2::boolean OR m.read_at IS NULL)
      ORDER BY created_at DESC LIMIT 100`, [req.user.id,includeRead])
    const { rows: arrivals } = await pool.query(`SELECT g.slug, g.title, g.created_at FROM games g
      WHERE g.is_published=TRUE AND g.created_at > NOW() - INTERVAL '14 days'
        AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.user_id=$1 AND n.kind='game_arrival' AND n.payload->>'slug'=g.slug AND n.read_at IS NOT NULL)
      ORDER BY g.created_at DESC LIMIT 5`, [req.user.id])
    const notifications=[...rows,...arrivals.map((game)=>({id:`game:${game.slug}`,kind:'game_arrival',title:'New game arrival',body:`${game.title} just joined the arcade.`,created_at:game.created_at,payload:{slug:game.slug},read_at:null,message_alert:false}))]
    notifications.sort((a,b)=>new Date(b.created_at)-new Date(a.created_at))
    res.json({notifications:notifications.slice(0,100),unread:notifications.filter(item=>!item.read_at).length})
  } catch(error){next(error)}
})

router.post('/notifications/read', async (req,res,next)=>{
  const ids=Array.isArray(req.body.ids)?req.body.ids.map(String).slice(0,40):[]
  const read=req.body.read!==false
  try{
    if(req.body.all===true && read){
      await pool.query('UPDATE notifications SET read_at=NOW() WHERE user_id=$1 AND read_at IS NULL',[req.user.id])
      await pool.query('UPDATE chat_messages SET read_at=NOW() WHERE recipient_id=$1 AND read_at IS NULL',[req.user.id])
      await pool.query(`INSERT INTO notifications(user_id,kind,title,body,payload,read_at)
        SELECT $1,'game_arrival','New game arrival','',jsonb_build_object('slug',g.slug),NOW() FROM games g
        WHERE g.is_published=TRUE AND g.created_at>NOW()-INTERVAL '14 days' AND NOT EXISTS
          (SELECT 1 FROM notifications n WHERE n.user_id=$1 AND n.kind='game_arrival' AND n.payload->>'slug'=g.slug AND n.read_at IS NOT NULL)`,[req.user.id])
      return res.json({read:true})
    }
    for(const id of ids){
      if(id.startsWith('message:')&&isDatabaseId(id.slice(8))) await pool.query('UPDATE chat_messages SET read_at=$1 WHERE id=$2::bigint AND recipient_id=$3',[read?new Date():null,id.slice(8),req.user.id])
      else if(id.startsWith('game:')){
        if(read) await pool.query(`INSERT INTO notifications(user_id,kind,title,body,payload,read_at) VALUES($1,'game_arrival','New game arrival','',jsonb_build_object('slug',$2),NOW())`,[req.user.id,id.slice(5)])
        else await pool.query(`DELETE FROM notifications WHERE user_id=$1 AND kind='game_arrival' AND payload->>'slug'=$2 AND read_at IS NOT NULL`,[req.user.id,id.slice(5)])
      } else if(isDatabaseId(id)) await pool.query('UPDATE notifications SET read_at=$1 WHERE id=$2::bigint AND user_id=$3',[read?new Date():null,id,req.user.id])
    }
    res.json({read})
  }catch(error){next(error)}
})

router.delete('/notifications/:id',async(req,res,next)=>{
  const id=String(req.params.id)
  try{
    if(id.startsWith('message:')) await pool.query('UPDATE chat_messages SET read_at=NOW() WHERE id=$1 AND recipient_id=$2',[id.slice(8),req.user.id])
    else if(id.startsWith('game:')) {
      const {rowCount}=await pool.query(`UPDATE notifications SET payload=payload||'{"dismissed":true}'::jsonb,read_at=NOW()
        WHERE user_id=$1 AND kind='game_arrival' AND payload->>'slug'=$2`,[req.user.id,id.slice(5)])
      if(!rowCount)await pool.query(`INSERT INTO notifications(user_id,kind,title,body,payload,read_at)
        VALUES($1,'game_arrival','New game arrival','',jsonb_build_object('slug',$2,'dismissed',true),NOW())`,[req.user.id,id.slice(5)])
    }
    else if(/^\d+$/.test(id)) await pool.query('DELETE FROM notifications WHERE id=$1 AND user_id=$2',[id,req.user.id])
    else return res.status(400).json({message:'Invalid notification.'})
    res.json({deleted:true})
  }catch(error){next(error)}
})

router.delete('/notifications',async(req,res,next)=>{
  try{
    await pool.query(`UPDATE notifications SET payload=payload||'{"dismissed":true}'::jsonb
      WHERE user_id=$1 AND kind='game_arrival' AND read_at IS NOT NULL`,[req.user.id])
    await pool.query(`INSERT INTO notifications(user_id,kind,title,body,payload,read_at)
      SELECT $1,'game_arrival','New game arrival','',jsonb_build_object('slug',g.slug,'dismissed',true),NOW()
      FROM games g WHERE g.is_published=TRUE AND g.created_at>NOW()-INTERVAL '14 days'
        AND NOT EXISTS(SELECT 1 FROM notifications n WHERE n.user_id=$1 AND n.kind='game_arrival' AND n.payload->>'slug'=g.slug AND n.read_at IS NOT NULL)`,[req.user.id])
    await pool.query(`DELETE FROM notifications WHERE user_id=$1
      AND NOT(kind='game_arrival' AND read_at IS NOT NULL)`,[req.user.id])
    await pool.query('UPDATE chat_messages SET read_at=NOW() WHERE recipient_id=$1 AND read_at IS NULL',[req.user.id])
    res.json({cleared:true})
  }catch(error){next(error)}
})

router.get('/popular-games',async(req,res,next)=>{
  try{
    const {rows}=await pool.query(`SELECT g.slug,(COUNT(DISTINCT s.id)+COUNT(DISTINCT sc.id))::int AS plays
      FROM games g LEFT JOIN game_sessions s ON s.game_id=g.id AND s.status IN ('active','completed')
      LEFT JOIN scores sc ON sc.game_id=g.id OR sc.game_slug=g.slug
      WHERE g.is_published=TRUE GROUP BY g.id ORDER BY plays DESC,g.sort_order ASC LIMIT 6`)
    res.json({games:rows})
  }catch(error){next(error)}
})

router.post('/suggestions',async(req,res,next)=>{
  const title=String(req.body.title||'').trim().slice(0,100)
  const description=String(req.body.description||'').trim().slice(0,3000)
  if(title.length<3||description.length<20)return res.status(400).json({message:'Give your game a title and describe how it should play (at least 20 characters).'})
  try{
    const {rows:proposerRows}=await pool.query("SELECT COALESCE(p.full_name,u.username,'A player') AS full_name,u.email,u.mobile FROM users u LEFT JOIN player_profiles p ON p.user_id=u.id WHERE u.id=$1",[req.user.id])
    if(!proposerRows[0]?.email||!proposerRows[0]?.mobile)return res.status(400).json({message:'Add both an email address and mobile number to your account before sending a suggestion.'})
    const {rows}=await pool.query('INSERT INTO game_suggestions(user_id,title,description) VALUES($1,$2,$3) RETURNING id',[req.user.id,title,description])
    await pool.query(`INSERT INTO notifications(user_id,kind,title,body,payload)
      SELECT id,'game_suggestion','New game suggestion',$1,jsonb_build_object('suggestionId',$2) FROM users WHERE is_admin=TRUE`,
      [`${proposerRows[0].full_name} <${proposerRows[0].email||proposerRows[0].mobile||'no contact provided'}> suggested “${title}”.\n\n${description}`,rows[0].id])
    await pool.query(`INSERT INTO notifications(user_id,kind,title,body,payload) VALUES($1,'suggestion_status','Suggestion under review',$2,jsonb_build_object('suggestionId',$3))`,
      [req.user.id,'Your suggestion is under review right now. Wait for admin approval. If your idea is approved, an admin will contact you for further information.',rows[0].id])
    res.status(201).json({submitted:true,id:rows[0].id})
  }catch(error){next(error)}
})

router.get('/reviews',async(req,res,next)=>{
  const slug=String(req.query.game||'').trim()
  try{
    const {rows}=await pool.query(`SELECT f.id,f.rating,f.message,f.created_at,COALESCE(p.full_name,u.username,'Player') AS author
      FROM feedback f JOIN users u ON u.id=f.user_id LEFT JOIN player_profiles p ON p.user_id=u.id
      JOIN games g ON g.id=f.game_id WHERE f.kind='rating' AND g.slug=$1 ORDER BY f.created_at DESC LIMIT 30`,[slug])
    res.json({reviews:rows})
  }catch(error){next(error)}
})

router.post('/reviews',async(req,res,next)=>{
  const gameSlug=String(req.body.gameSlug||'').trim(),rating=Number(req.body.rating),message=String(req.body.message||'').trim().slice(0,2000)
  if(!Number.isInteger(rating)||rating<1||rating>5||message.length<3)return res.status(400).json({message:'Choose a 1–5 star rating and write a short review.'})
  try{
    const {rows}=await pool.query('SELECT id FROM games WHERE slug=$1 AND is_published=TRUE',[gameSlug])
    if(!rows[0])return res.status(404).json({message:'That game was not found.'})
    await pool.query("INSERT INTO feedback(user_id,game_id,kind,rating,message) VALUES($1,$2,'rating',$3,$4)",[req.user.id,rows[0].id,rating,message])
    res.status(201).json({submitted:true})
  }catch(error){next(error)}
})

router.get('/website-reviews',async(req,res,next)=>{
  try{
    const {rows}=await pool.query(`SELECT f.id,f.rating,f.message,f.created_at,COALESCE(p.full_name,u.username,'Player') AS author
      FROM feedback f LEFT JOIN users u ON u.id=f.user_id LEFT JOIN player_profiles p ON p.user_id=u.id
      WHERE f.kind='rating' AND f.game_id IS NULL ORDER BY f.created_at DESC LIMIT 100`)
    res.json({reviews:rows})
  }catch(error){next(error)}
})

router.post('/website-reviews',async(req,res,next)=>{
  const rating=Number(req.body.rating),message=String(req.body.message||'').trim().slice(0,2000)
  if(!Number.isInteger(rating)||rating<1||rating>5||message.length<3)return res.status(400).json({message:'Choose a 1–5 star rating and write a short website review.'})
  try{
    await pool.query("INSERT INTO feedback(user_id,game_id,kind,rating,message) VALUES($1,NULL,'rating',$2,$3)",[req.user.id,rating,message])
    res.status(201).json({submitted:true})
  }catch(error){next(error)}
})

router.get('/profile', async (req, res, next) => {
  try {
    const { rows } = await pool.query(`SELECT ${profileColumns}, s.profile_visibility AS show_profile
      FROM users u LEFT JOIN player_profiles p ON p.user_id = u.id
      LEFT JOIN user_settings s ON s.user_id = u.id WHERE u.id = $1`, [req.user.id])
    res.json({ profile: rows[0] || null })
  } catch (error) { next(error) }
})

router.put('/profile/visibility', async (req, res, next) => {
  const visibility = req.body.showProfile === true ? 'public' : 'private'
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query(`INSERT INTO player_profiles (user_id, profile_visibility) VALUES ($1, $2)
      ON CONFLICT (user_id) DO UPDATE SET profile_visibility = EXCLUDED.profile_visibility, updated_at = NOW()`, [req.user.id, visibility])
    await client.query(`INSERT INTO user_settings (user_id, profile_visibility) VALUES ($1, $2)
      ON CONFLICT (user_id) DO UPDATE SET profile_visibility = EXCLUDED.profile_visibility, updated_at = NOW()`, [req.user.id, visibility])
    await client.query('COMMIT')
    res.json({ showProfile: visibility === 'public' })
  } catch (error) { await client.query('ROLLBACK').catch(() => {}); next(error) }
  finally { client.release() }
})

router.put('/profile/contact',async(req,res,next)=>{
  const email=String(req.body.email||'').trim().toLowerCase()||null
  const mobile=String(req.body.mobile||'').replace(/[\s()-]/g,'').trim()||null
  if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return res.status(400).json({message:'Enter a valid email address.'})
  if(mobile&&!/^\+?[0-9]{7,15}$/.test(mobile))return res.status(400).json({message:'Enter a valid mobile number with 7–15 digits.'})
  if(!email||!mobile)return res.status(400).json({message:'Both email and mobile number are required.'})
  try{const {rows}=await pool.query('UPDATE users SET email=$1,mobile=$2,updated_at=NOW() WHERE id=$3 RETURNING email,mobile',[email,mobile,req.user.id]);res.json({contact:rows[0]})}
  catch(error){if(error.code==='23505')return res.status(409).json({message:'That email or mobile number is already connected to another account.'});next(error)}
})

router.get('/users/search', async (req, res, next) => {
  const q = String(req.query.q || '').trim().replace(/[%_]/g, '')
  if (q.length === 1) return res.json({ users: [] })
  try {
    const filter = q.length >= 2 ? 'AND (COALESCE(u.username, \'\') ILIKE $2 OR COALESCE(p.full_name, \'\') ILIKE $2)' : ''
    const values = q.length >= 2 ? [req.user.id, `%${q}%`] : [req.user.id]
    const { rows } = await pool.query(`SELECT ${profileColumns} FROM users u
      JOIN player_profiles p ON p.user_id = u.id JOIN user_settings s ON s.user_id = u.id
      WHERE u.id <> $1 AND u.is_active = TRUE AND s.profile_visibility = 'public'
        ${filter} ORDER BY (u.last_seen_at > NOW() - INTERVAL '90 seconds') DESC, COALESCE(u.username, p.full_name) LIMIT 30`, values)
    res.json({ users: rows })
  } catch (error) { next(error) }
})

router.get('/friends', async (req, res, next) => {
  try {
    const [friends, incoming, outgoing] = await Promise.all([
      pool.query(`SELECT ${profileColumns}, f.updated_at AS since FROM friendships f
        JOIN users u ON u.id = CASE WHEN f.requester_id = $1 THEN f.addressee_id ELSE f.requester_id END
        LEFT JOIN player_profiles p ON p.user_id = u.id WHERE f.status = 'accepted'
          AND (f.requester_id = $1 OR f.addressee_id = $1) ORDER BY online DESC, u.username`, [req.user.id]),
      pool.query(`SELECT ${profileColumns}, f.created_at FROM friendships f JOIN users u ON u.id = f.requester_id
        LEFT JOIN player_profiles p ON p.user_id = u.id WHERE f.addressee_id = $1 AND f.status = 'pending' ORDER BY f.created_at DESC`, [req.user.id]),
      pool.query(`SELECT ${profileColumns}, f.created_at FROM friendships f JOIN users u ON u.id = f.addressee_id
        LEFT JOIN player_profiles p ON p.user_id = u.id WHERE f.requester_id = $1 AND f.status = 'pending' ORDER BY f.created_at DESC`, [req.user.id]),
    ])
    res.json({ friends: friends.rows, incoming: incoming.rows, outgoing: outgoing.rows })
  } catch (error) { next(error) }
})

router.post('/friends/:userId/request', async (req, res, next) => {
  const userId = Number(req.params.userId)
  if (!Number.isSafeInteger(userId) || userId === Number(req.user.id)) return res.status(400).json({ message: 'Choose another player.' })
  try {
    const { rows: target } = await pool.query(`SELECT u.id FROM users u JOIN user_settings s ON s.user_id = u.id
      WHERE u.id = $1 AND u.is_active = TRUE AND s.profile_visibility = 'public'`, [userId])
    if (!target[0]) return res.status(404).json({ message: 'That player is unavailable.' })
    const { rows: existing } = await pool.query(`SELECT id, status, requester_id FROM friendships
      WHERE (requester_id = $1 AND addressee_id = $2) OR (requester_id = $2 AND addressee_id = $1)`, [req.user.id, userId])
    if (existing.some((row) => row.status === 'accepted')) return res.status(409).json({ message: 'You are already friends.' })
    if (existing.some((row) => row.status === 'blocked')) return res.status(403).json({ message: 'A friend request cannot be sent to this player.' })
    const incomingRequest = existing.find((row) => row.status === 'pending' && String(row.requester_id) === String(userId))
    if (incomingRequest) {
      await pool.query(`UPDATE friendships SET status = 'accepted', updated_at = NOW() WHERE id = $1`, [incomingRequest.id])
      return res.json({ status: 'accepted' })
    }
    if (existing.some((row) => row.status === 'pending')) return res.status(409).json({ message: 'A request is already waiting.' })
    const { rows } = await pool.query(`INSERT INTO friendships (requester_id, addressee_id, status)
      VALUES ($1, $2, 'pending') ON CONFLICT (requester_id, addressee_id) DO NOTHING RETURNING id`, [req.user.id, userId])
    if (!rows[0]) return res.status(409).json({ message: 'A request is already waiting.' })
    await pool.query(`INSERT INTO notifications (user_id, kind, title, body, payload)
      SELECT $1, 'friend_request', 'New friend request', COALESCE(p.full_name,u.username,'A player') || ' sent you a friend request.', $3::jsonb
      FROM users u LEFT JOIN player_profiles p ON p.user_id=u.id WHERE u.id=$2`, [userId, req.user.id, JSON.stringify({ userId: req.user.id })])
    res.status(201).json({ status: 'pending' })
  } catch (error) { next(error) }
})

router.post('/friends/requests/:userId/accept', async (req, res, next) => {
  try {
    const { rows } = await pool.query(`UPDATE friendships SET status = 'accepted', updated_at = NOW()
      WHERE requester_id = $1 AND addressee_id = $2 AND status = 'pending' RETURNING id`, [req.params.userId, req.user.id])
    if (!rows[0]) return res.status(404).json({ message: 'That request is no longer pending.' })
    await pool.query(`INSERT INTO notifications(user_id,kind,title,body,payload)
      SELECT $1,'friend_request_accepted','Friend request accepted',COALESCE(p.full_name,u.username,'A player') || ' accepted your friend request.',jsonb_build_object('userId',$2)
      FROM users u LEFT JOIN player_profiles p ON p.user_id=u.id WHERE u.id=$2`, [req.params.userId,req.user.id])
    res.json({ status: 'accepted' })
  } catch (error) { next(error) }
})

router.delete('/friends/:userId', async (req, res, next) => {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query(`DELETE FROM friendships WHERE (requester_id = $1 AND addressee_id = $2)
      OR (requester_id = $2 AND addressee_id = $1)`, [req.user.id, req.params.userId])
    await client.query(`UPDATE game_challenges SET status = 'cancelled', updated_at = NOW()
      WHERE status = 'pending' AND ((challenger_id = $1 AND challenged_id = $2) OR (challenger_id = $2 AND challenged_id = $1))`, [req.user.id, req.params.userId])
    await client.query('COMMIT')
    res.json({ removed: true })
  } catch (error) { await client.query('ROLLBACK').catch(() => {}); next(error) }
  finally { client.release() }
})

router.get('/challenges', async (req, res, next) => {
  try {
    const { rows } = await pool.query(`SELECT c.id, c.game_slug, c.status, c.session_id, c.created_at, gs.status AS session_status,
      c.challenger_id, c.challenged_id, COALESCE(pa.full_name,pa.display_name,a.username,'Player') AS challenger,
      COALESCE(pb.full_name,pb.display_name,b.username,'Player') AS challenged
      FROM game_challenges c JOIN users a ON a.id = c.challenger_id JOIN users b ON b.id = c.challenged_id
      LEFT JOIN game_sessions gs ON gs.id=c.session_id
      LEFT JOIN player_profiles pa ON pa.user_id=a.id LEFT JOIN player_profiles pb ON pb.user_id=b.id
      WHERE (c.challenger_id = $1 OR c.challenged_id = $1) AND c.created_at > NOW() - INTERVAL '30 days'
      ORDER BY c.created_at DESC LIMIT 40`, [req.user.id])
    res.json({ challenges: rows })
  } catch (error) { next(error) }
})

router.delete('/challenges', async (req, res, next) => {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const { rows } = await client.query('DELETE FROM game_challenges WHERE challenger_id = $1 OR challenged_id = $1 RETURNING id, challenged_id', [req.user.id])
    for (const challenge of rows) await client.query(`DELETE FROM notifications WHERE user_id = $1 AND kind = 'game_challenge' AND payload->>'challengeId' = $2`, [challenge.challenged_id, String(challenge.id)])
    await client.query('COMMIT')
    res.json({ deleted: rows.length })
  } catch (error) { await client.query('ROLLBACK').catch(() => {}); next(error) }
  finally { client.release() }
})

router.delete('/challenges/:id', async (req, res, next) => {
  if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ message: 'Choose a valid challenge.' })
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const { rows } = await client.query(`DELETE FROM game_challenges WHERE id = $1 AND (challenger_id = $2 OR challenged_id = $2) RETURNING id, challenged_id`, [req.params.id, req.user.id])
    if (!rows[0]) { await client.query('ROLLBACK'); return res.status(404).json({ message: 'Challenge not found.' }) }
    await client.query(`DELETE FROM notifications WHERE user_id = $1 AND kind = 'game_challenge' AND payload->>'challengeId' = $2`, [rows[0].challenged_id, String(rows[0].id)])
    await client.query('COMMIT')
    res.json({ deleted: true })
  } catch (error) { await client.query('ROLLBACK').catch(() => {}); next(error) }
  finally { client.release() }
})

router.post('/challenges', async (req, res, next) => {
  const friendId = Number(req.body.friendId)
  const gameSlug = String(req.body.gameSlug || '')
  const difficulty = String(req.body.difficulty || 'medium')
  if (!onlineGameSlugs.includes(gameSlug)) return res.status(400).json({ message: 'Choose a published game for your online challenge.' })
  if (!['easy','medium','hard','extreme'].includes(difficulty)) return res.status(400).json({ message: 'Choose a valid difficulty.' })
  if (!Number.isSafeInteger(friendId) || friendId === Number(req.user.id)) return res.status(400).json({ message: 'Choose a friend to challenge.' })
  try {
    const { rows: games } = await pool.query('SELECT slug FROM games WHERE slug = $1 AND is_published = TRUE', [gameSlug])
    if (!games[0]) return res.status(404).json({ message: 'That game is not available for online play yet. Refresh the game catalog and try again.' })
    const { rows: friendship } = await pool.query(`SELECT 1 FROM friendships WHERE status = 'accepted'
      AND ((requester_id = $1 AND addressee_id = $2) OR (requester_id = $2 AND addressee_id = $1)) LIMIT 1`, [req.user.id, friendId])
    if (!friendship[0]) return res.status(403).json({ message: 'You can challenge only an accepted friend. Accept their friend request first.' })
    const { rows: challenge } = await pool.query(`INSERT INTO game_challenges (challenger_id, challenged_id, game_slug, difficulty)
      VALUES ($1, $2, $3, $4) RETURNING id, status, game_slug, difficulty, created_at`, [req.user.id, friendId, gameSlug, difficulty])
    await pool.query(`INSERT INTO notifications (user_id, kind, title, body, payload)
      SELECT $1, 'game_challenge', 'Game challenge', COALESCE(p.full_name,u.username,'A friend') || ' challenged you to ' || $2 || ' (' || $5 || ' difficulty).', $3::jsonb
      FROM users u LEFT JOIN player_profiles p ON p.user_id=u.id WHERE u.id=$4`, [friendId, gameSlug, JSON.stringify({ challengeId: challenge[0].id, gameSlug, difficulty }), req.user.id, difficulty])
    res.status(201).json({ challenge: challenge[0] })
  } catch (error) { next(error) }
})

router.post('/challenges/:id/respond', async (req, res, next) => {
  const accept = req.body.accept === true
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const { rows } = await client.query(`SELECT * FROM game_challenges WHERE id = $1 AND challenged_id = $2 FOR UPDATE`, [req.params.id, req.user.id])
    if (!rows[0]) { await client.query('ROLLBACK'); return res.status(404).json({ message: 'That challenge is no longer pending.' }) }
    const challenge = rows[0]
    if (challenge.status === 'accepted' && challenge.session_id) {
      await client.query(`DELETE FROM notifications WHERE user_id = $1 AND kind = 'game_challenge' AND payload->>'challengeId' = $2`, [req.user.id, String(challenge.id)])
      await client.query('COMMIT')
      return res.json({ status: 'accepted', sessionId: challenge.session_id, gameSlug: challenge.game_slug })
    }
    if (challenge.status === 'declined') {
      await client.query(`DELETE FROM notifications WHERE user_id = $1 AND kind = 'game_challenge' AND payload->>'challengeId' = $2`, [req.user.id, String(challenge.id)])
      await client.query('COMMIT')
      return res.json({ status: 'declined' })
    }
    if (challenge.status !== 'pending') {
      await client.query('ROLLBACK')
      return res.status(409).json({ message: 'This challenge was cancelled.' })
    }
    if (!accept) {
      await client.query(`UPDATE game_challenges SET status = 'declined', updated_at = NOW() WHERE id = $1`, [challenge.id])
      await client.query(`DELETE FROM notifications WHERE user_id = $1 AND kind = 'game_challenge' AND payload->>'challengeId' = $2`, [req.user.id, String(challenge.id)])
      await client.query('COMMIT')
      return res.json({ status: 'declined' })
    }
    const { rows: games } = await client.query('SELECT id FROM games WHERE slug = $1', [challenge.game_slug])
    if (!games[0]) throw new Error('The challenged game is no longer available.')
    const initialMatch=await createOnlineMatch(challenge.game_slug,client,[challenge.challenger_id,challenge.challenged_id],{difficulty:challenge.difficulty})
    if(!initialMatch)throw new Error('This game is not available for online play.')
    initialMatch.difficulty=challenge.difficulty||'medium'
    const sessionData = { challengeId: challenge.id, difficulty: challenge.difficulty || 'medium', match: initialMatch }
    const { rows: sessions } = await client.query(`INSERT INTO game_sessions (game_id, host_user_id, status, session_data)
      VALUES ($1, $2, 'active', $3::jsonb) RETURNING id`, [games[0].id, challenge.challenger_id, JSON.stringify(sessionData)])
    const sessionId = sessions[0].id
    await client.query(`INSERT INTO session_players (session_id, user_id, seat) VALUES ($1, $2, 1), ($1, $3, 2)`, [sessionId, challenge.challenger_id, challenge.challenged_id])
    await client.query(`UPDATE game_challenges SET status = 'accepted', session_id = $2, updated_at = NOW() WHERE id = $1`, [challenge.id, sessionId])
    await client.query(`INSERT INTO notifications(user_id,kind,title,body,payload)
      SELECT $1,'game_challenge_accepted','Challenge accepted',COALESCE(p.full_name,u.username,'Your friend') || ' accepted your challenge.',jsonb_build_object('challengeId',$2::bigint,'sessionId',$3::bigint,'gameSlug',$4::text)
      FROM users u LEFT JOIN player_profiles p ON p.user_id=u.id WHERE u.id=$1`, [challenge.challenger_id,challenge.id,sessionId,challenge.game_slug])
    await client.query(`DELETE FROM notifications WHERE user_id = $1 AND kind = 'game_challenge' AND payload->>'challengeId' = $2`, [req.user.id, String(challenge.id)])
    await client.query('COMMIT')
    res.json({ status: 'accepted', sessionId, gameSlug: challenge.game_slug })
  } catch (error) { await client.query('ROLLBACK').catch(() => {}); next(error) }
  finally { client.release() }
})

// Polling based game rooms keep both browsers on one authoritative, versioned board.
router.get('/sessions/:id', async (req, res, next) => {
  try {
    const { rows } = await pool.query(`SELECT s.id, g.slug AS game_slug, s.status, s.session_data,
      sp.seat FROM game_sessions s JOIN games g ON g.id = s.game_id
      JOIN session_players sp ON sp.session_id = s.id AND sp.user_id = $2 AND sp.left_at IS NULL
      WHERE s.id = $1`, [req.params.id, req.user.id])
    if (!rows[0]) return res.status(404).json({ message: 'Game session not found.' })
    const { rows: players } = await pool.query(`SELECT sp.seat,sp.user_id,COALESCE(p.full_name,u.username,'Player') AS full_name
      FROM session_players sp JOIN users u ON u.id=sp.user_id LEFT JOIN player_profiles p ON p.user_id=u.id
      WHERE sp.session_id=$1 AND sp.left_at IS NULL ORDER BY sp.seat`,[req.params.id])
    const session=rows[0]
    session.session_data={...session.session_data,match:privateMatch(session.session_data.match,session.game_slug,Number(session.seat))}
    res.json({ session: { ...session, players } })
  } catch (error) { next(error) }
})

router.put('/sessions/:id/state', async (req, res, next) => {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const { rows } = await client.query(`SELECT s.id, s.status, s.session_data, g.slug AS game_slug, sp.seat
      FROM game_sessions s JOIN games g ON g.id=s.game_id JOIN session_players sp ON sp.session_id=s.id
      WHERE s.id=$1 AND sp.user_id=$2 AND sp.left_at IS NULL FOR UPDATE OF s`, [req.params.id, req.user.id])
    const room=rows[0]
    if(!room){await client.query('ROLLBACK');return res.status(404).json({message:'Game session not found.'})}
    const current=room.session_data?.match
    if(room.status!=='active'){await client.query('ROLLBACK');return res.status(409).json({message:'This match has ended.'})}
    if(!onlineGameSlugs.includes(room.game_slug)){await client.query('ROLLBACK');return res.status(400).json({message:'This game is not available for online play.'})}
    if(!current){await client.query('ROLLBACK');return res.status(409).json({message:'The match is initializing. Refresh in a moment.'})}
    const simultaneous=['math-sprint','racing-duel'].includes(room.game_slug)
    const setupMove=['five-lines','sea-battle'].includes(room.game_slug)&&current.phase==='setup'
    if(!simultaneous&&!setupMove&&Number(req.body.revision)!==Number(current.revision)){await client.query('ROLLBACK');return res.status(409).json({message:'The game changed. Updating your view.',match:privateMatch(current,room.game_slug,Number(room.seat))})}
    const outcome=applyOnlineMove(room.game_slug,current,Number(room.seat),req.body.action||{})
    if(outcome.error){await client.query('ROLLBACK');return res.status(400).json({message:outcome.error})}
    const match={...outcome.match,revision:Number(current.revision)+1}
    const status=outcome.done?'completed':'active'
    await client.query(`UPDATE game_sessions SET session_data=jsonb_set(session_data,'{match}',$2::jsonb,true),
      status=$3::varchar,ended_at=CASE WHEN $3::varchar='completed' THEN NOW() ELSE ended_at END WHERE id=$1`,
      [room.id,JSON.stringify(match),status])
    await client.query('COMMIT')
    res.json({match:privateMatch(match,room.game_slug,Number(room.seat)),status})
  } catch(error){await client.query('ROLLBACK').catch(()=>{});next(error)}
  finally{client.release()}
})

router.get('/chat', async (req, res, next) => {
  const withUser = Number(req.query.withUser)
  const sessionId = Number(req.query.sessionId)
  const roomSlug = String(req.query.room || '')
  try {
    let rows
    if (Number.isSafeInteger(withUser) && withUser > 0) {
      const { rows: allowed } = await pool.query(`SELECT 1 FROM friendships WHERE status = 'accepted' AND
        ((requester_id = $1 AND addressee_id = $2) OR (requester_id = $2 AND addressee_id = $1))`, [req.user.id, withUser])
      if (!allowed.length) return res.status(403).json({ message: 'Direct chat is available between friends.' })
      await pool.query('UPDATE chat_messages SET read_at=NOW() WHERE sender_id=$1 AND recipient_id=$2 AND read_at IS NULL',[withUser,req.user.id])
      ;({ rows } = await pool.query(`SELECT m.id, m.body, m.created_at, m.sender_id, u.username AS sender
        FROM chat_messages m JOIN users u ON u.id = m.sender_id
        WHERE (m.sender_id = $1 AND m.recipient_id = $2) OR (m.sender_id = $2 AND m.recipient_id = $1)
        ORDER BY m.id DESC LIMIT 60`, [req.user.id, withUser]))
    } else if (Number.isSafeInteger(sessionId) && sessionId > 0) {
      const { rows: allowed } = await pool.query('SELECT 1 FROM session_players WHERE session_id = $1 AND user_id = $2 AND left_at IS NULL', [sessionId, req.user.id])
      if (!allowed.length) return res.status(403).json({ message: 'Join this game session to read its chat.' })
      ;({ rows } = await pool.query(`SELECT m.id, m.body, m.created_at, m.sender_id, u.username AS sender
        FROM chat_messages m JOIN users u ON u.id = m.sender_id WHERE m.session_id = $1 ORDER BY m.id DESC LIMIT 60`, [sessionId]))
    } else if (roomSlug) {
      const { rows: exists } = await pool.query('SELECT 1 FROM games WHERE slug = $1', [roomSlug])
      if (!exists.length) return res.status(404).json({ message: 'Game chat not found.' })
      ;({ rows } = await pool.query(`SELECT m.id, m.body, m.created_at, m.sender_id, u.username AS sender
        FROM chat_messages m JOIN users u ON u.id = m.sender_id WHERE m.room_slug = $1 ORDER BY m.id DESC LIMIT 60`, [roomSlug]))
    } else return res.status(400).json({ message: 'Choose a friend chat or game room.' })
    res.json({ messages: rows.reverse() })
  } catch (error) { next(error) }
})

router.post('/chat', async (req, res, next) => {
  const body = String(req.body.body || '').trim().slice(0, 1000)
  const recipientId = req.body.withUser ? Number(req.body.withUser) : null
  const sessionId = req.body.sessionId ? Number(req.body.sessionId) : null
  const roomSlug = req.body.room ? String(req.body.room) : null
  if (!body) return res.status(400).json({ message: 'Write a message first.' })
  if ([recipientId, sessionId, roomSlug].filter(Boolean).length !== 1) return res.status(400).json({ message: 'Choose exactly one chat.' })
  try {
    if (recipientId) {
      const { rows } = await pool.query(`SELECT 1 FROM friendships WHERE status = 'accepted' AND
        ((requester_id = $1 AND addressee_id = $2) OR (requester_id = $2 AND addressee_id = $1))`, [req.user.id, recipientId])
      if (!rows.length) return res.status(403).json({ message: 'Direct chat is available between friends.' })
    }
    if (sessionId) {
      const { rows } = await pool.query('SELECT 1 FROM session_players WHERE session_id = $1 AND user_id = $2 AND left_at IS NULL', [sessionId, req.user.id])
      if (!rows.length) return res.status(403).json({ message: 'Join this game session to chat.' })
    }
    if (roomSlug) {
      const { rows } = await pool.query('SELECT 1 FROM games WHERE slug = $1', [roomSlug])
      if (!rows.length) return res.status(404).json({ message: 'Game chat not found.' })
    }
    const { rows } = await pool.query(`INSERT INTO chat_messages (sender_id, recipient_id, room_slug, session_id, body)
      VALUES ($1, $2, $3, $4, $5) RETURNING id, body, created_at, sender_id`, [req.user.id, recipientId, roomSlug, sessionId, body])
    res.status(201).json({ message: { ...rows[0], sender: req.user.username } })
  } catch (error) { next(error) }
})

export default router
