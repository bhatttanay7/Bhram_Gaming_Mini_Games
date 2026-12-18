import { Router } from 'express'
import pool from '../db/pool.js'
import { requireAuth } from '../middleware/auth.js'

const router=Router()
let suggestionSchemaReady
function ensureSuggestionSchema(){
  if(!suggestionSchemaReady){
    suggestionSchemaReady=pool.query(`ALTER TABLE game_suggestions
      ADD COLUMN IF NOT EXISTS admin_read BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS admin_notes TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS created_game_slug VARCHAR(50),
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`)
      .catch(error=>{suggestionSchemaReady=null;throw error})
  }
  return suggestionSchemaReady
}
router.use(requireAuth)
router.use(async(req,res,next)=>{
  try{
    const {rows}=await pool.query('SELECT is_admin FROM users WHERE id=$1 AND is_active=TRUE',[req.user.id])
    if(!rows[0]?.is_admin)return res.status(403).json({message:'Admin access is required.'})
    next()
  }catch(error){next(error)}
})

router.get('/suggestions',async(req,res,next)=>{
  const status=String(req.query.status||'all')
  try{
    await ensureSuggestionSchema()
    const {rows}=await pool.query(`SELECT s.id,s.title,s.description,s.status,s.admin_notes,s.created_game_slug,s.created_at,s.updated_at,s.admin_read,
      u.id AS user_id,u.email,u.mobile,COALESCE(p.full_name,u.username,'Player') AS author
      FROM game_suggestions s JOIN users u ON u.id=s.user_id LEFT JOIN player_profiles p ON p.user_id=u.id
      WHERE $1='all' OR s.status=$1 ORDER BY s.created_at DESC LIMIT 200`,[status])
    res.json({suggestions:rows})
  }catch(error){next(error)}
})

router.patch('/suggestions/read',async(req,res,next)=>{
  try{
    if(req.body.all===true) await pool.query('UPDATE game_suggestions SET admin_read=TRUE')
    else await pool.query('UPDATE game_suggestions SET admin_read=$1 WHERE id=$2',[req.body.read!==false,req.body.id])
    res.json({updated:true})
  }catch(error){next(error)}
})
router.delete('/suggestions',async(req,res,next)=>{try{await pool.query('DELETE FROM game_suggestions');res.json({deleted:true})}catch(error){next(error)}})
router.delete('/suggestions/:id',async(req,res,next)=>{try{const {rowCount}=await pool.query('DELETE FROM game_suggestions WHERE id=$1',[req.params.id]);res.json({deleted:rowCount>0})}catch(error){next(error)}})

router.patch('/suggestions/:id',async(req,res,next)=>{
  const status=String(req.body.status||'')
  const allowed=['pending','reviewing','approved','rejected','converted']
  const notes=String(req.body.adminNotes||'').trim().slice(0,3000)
  const gameSlug=String(req.body.createdGameSlug||'').trim().slice(0,50)||null
  if(!allowed.includes(status))return res.status(400).json({message:'Choose a valid suggestion status.'})
  if(status==='converted'&&!gameSlug)return res.status(400).json({message:'Enter the game slug that was created.'})
  try{
    await ensureSuggestionSchema()
    const {rows}=await pool.query(`UPDATE game_suggestions SET status=$2,admin_notes=$3,created_game_slug=$4,updated_at=NOW()
      WHERE id=$1 RETURNING id,user_id,title,status,created_game_slug`,[req.params.id,status,notes,gameSlug])
    if(!rows[0])return res.status(404).json({message:'Suggestion not found.'})
    let title='',body=''
    if(status==='approved'){title='Your game idea was approved';body='Your idea has been approved. Please wait for an admin to contact you for further information.'}
    if(status==='rejected'){title='Game idea update';body=`Your suggestion “${rows[0].title}” was not approved this time.`}
    if(status==='converted'){
      const {rows:game}=await pool.query('SELECT title FROM games WHERE slug=$1',[gameSlug])
      title='Your idea became a game';body=`Your idea has been converted into ${game[0]?.title||gameSlug}. Thanks for helping shape the arcade!`
    }
    if(body){
      try{
        await pool.query(`INSERT INTO notifications(user_id,kind,title,body,payload) VALUES($1,'suggestion_status',$2,$3,jsonb_build_object('suggestionId',$4))`,[rows[0].user_id,title,body,rows[0].id])
      }catch(error){console.error('Could not create a suggestion status notification:',error)}
    }
    res.json({suggestion:rows[0]})
  }catch(error){next(error)}
})

router.get('/reviews',async(req,res,next)=>{
  try{
    const {rows}=await pool.query(`SELECT f.id,f.rating,f.message,f.created_at,f.admin_read,g.slug AS game_slug,g.title AS game_title,
      u.email,COALESCE(p.full_name,u.username,'Player') AS author
      FROM feedback f LEFT JOIN games g ON g.id=f.game_id LEFT JOIN users u ON u.id=f.user_id
      LEFT JOIN player_profiles p ON p.user_id=u.id WHERE f.kind='rating' ORDER BY f.created_at DESC LIMIT 300`)
    res.json({reviews:rows})
  }catch(error){next(error)}
})

router.get('/website-reviews',async(req,res,next)=>{
  try{
    const {rows}=await pool.query(`SELECT f.id,f.rating,f.message,f.created_at,f.admin_read,COALESCE(p.full_name,u.username,'Player') AS author,u.email
      FROM feedback f LEFT JOIN users u ON u.id=f.user_id LEFT JOIN player_profiles p ON p.user_id=u.id
      WHERE f.kind='rating' AND f.game_id IS NULL ORDER BY f.created_at DESC LIMIT 300`)
    res.json({reviews:rows})
  }catch(error){next(error)}
})

router.patch('/reviews/read',async(req,res,next)=>{
  try{
    if(req.body.all===true) await pool.query("UPDATE feedback SET admin_read=TRUE WHERE kind='rating'")
    else await pool.query("UPDATE feedback SET admin_read=$1 WHERE id=$2 AND kind='rating'",[req.body.read!==false,req.body.id])
    res.json({updated:true})
  }catch(error){next(error)}
})
router.delete('/reviews',async(req,res,next)=>{try{await pool.query("DELETE FROM feedback WHERE kind='rating'");res.json({deleted:true})}catch(error){next(error)}})
router.delete('/reviews/:id',async(req,res,next)=>{try{const {rowCount}=await pool.query("DELETE FROM feedback WHERE id=$1 AND kind='rating'",[req.params.id]);res.json({deleted:rowCount>0})}catch(error){next(error)}})

export default router
