import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import bwipjs from "bwip-js";

const app=express();
app.use(express.json({limit:"1mb"}));
const origins=(process.env.FRONTEND_ORIGIN||"").split(",").map(x=>x.trim()).filter(Boolean);
app.use(cors({origin:(origin,cb)=>!origin||!origins.length||origins.includes(origin)?cb(null,true):cb(new Error("Origin not allowed")),credentials:true}));

let dbPromise;
async function db(){
 if(!process.env.MONGODB_URI) throw new Error("MONGODB_URI is not configured");
 if(mongoose.connection.readyState===1)return;
 if(!dbPromise)dbPromise=mongoose.connect(process.env.MONGODB_URI).catch(e=>{dbPromise=null;throw e});
 await dbPromise;
}
const userSchema=new mongoose.Schema({email:{type:String,unique:true,lowercase:true,trim:true},passwordHash:String,role:{type:String,enum:["main","event"],default:"event"},eventIds:[String],active:{type:Boolean,default:true}},{timestamps:true});
const eventSchema=new mongoose.Schema({eventId:{type:String,unique:true},name:String,description:String,active:{type:Boolean,default:true},groupLink:String,formats:[String],createdBy:String},{timestamps:true});
const participantSchema=new mongoose.Schema({ticketCode:{type:String,unique:true},name:String,email:{type:String,lowercase:true,trim:true,index:true},phone:String,college:String,course:String,format:String,teamName:String,musicDriveLink:String,eventId:String,eventName:String,status:{type:String,enum:["registered","attended"],default:"registered"},checkedInAt:Date,checkedInBy:String},{timestamps:true});
const User=mongoose.models.User||mongoose.model("User",userSchema);
const Event=mongoose.models.Event||mongoose.model("Event",eventSchema);
const Participant=mongoose.models.Participant||mongoose.model("Participant",participantSchema);
const seedEvents=[
 {eventId:"dance",name:"Dance Competition",description:"Solo, Duet, Group",formats:["Solo","Duet","Group"]},
 {eventId:"singing",name:"Singing",description:"Solo, Duet, Rap",formats:["Solo","Duet","Rap"]},
 {eventId:"fashion",name:"Fashion Show",description:"Students",formats:["Individual","Group"]},
 {eventId:"personality",name:"Personality Contest",description:"Mr. Acharya / Mrs. Acharya",formats:["Mr. Acharya","Mrs. Acharya"]}
];
async function ensureSeed(){
 await db();
 for(const e of seedEvents)await Event.updateOne({eventId:e.eventId},{$setOnInsert:{...e,active:true,groupLink:""}},{upsert:true});
 if(process.env.MAIN_ADMIN_EMAIL&&process.env.MAIN_ADMIN_PASSWORD){
  const email=process.env.MAIN_ADMIN_EMAIL.toLowerCase();
  const exists=await User.findOne({email});
  if(!exists)await User.create({email,passwordHash:await bcrypt.hash(process.env.MAIN_ADMIN_PASSWORD,12),role:"main",eventIds:[],active:true});
 }
}
const wrap=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
function tokenUser(req,res,next){
 try{const h=req.headers.authorization||"";const token=h.startsWith("Bearer ")?h.slice(7):"";
  const p=jwt.verify(token,process.env.JWT_SECRET);req.user=p;next();
 }catch{res.status(401).json({message:"Authentication required"})}
}
const mainOnly=(req,res,next)=>req.user.role==="main"?next():res.status(403).json({message:"Main admin access required"});
const canAccess=(req,eventId)=>req.user.role==="main"||req.user.eventIds?.includes(eventId);
const makeCode=()=>`TRN-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2,7).toUpperCase()}`;
async function barcode(code){return "data:image/png;base64,"+(await bwipjs.toBuffer({bcid:"code128",text:code,scale:3,height:15,includetext:true,textxalign:"center",backgroundcolor:"FFFFFF"})).toString("base64")}
function safeParticipant(p){return {ticketCode:p.ticketCode,name:p.name,email:p.email,phone:p.phone,college:p.college,course:p.course,format:p.format,teamName:p.teamName,musicDriveLink:p.musicDriveLink,eventId:p.eventId,eventName:p.eventName,status:p.status,checkedInAt:p.checkedInAt,createdAt:p.createdAt}}
app.get("/api/health",(req,res)=>res.json({ok:true,service:"Tarunotsav API"}));
app.get("/api/public/events",wrap(async(req,res)=>{await ensureSeed();const events=await Event.find({active:true}).select("eventId name description formats groupLink").lean();res.json({events})}));
app.post("/api/public/register",wrap(async(req,res)=>{
 await ensureSeed();const {eventId,name,email,phone,college,course,format,teamName,musicDriveLink,consent}=req.body||{};
 if(!eventId||!name||!email||!phone||!college||!format||consent!==true)return res.status(400).json({message:"Please complete all required fields and accept the confirmation."});
 const event=await Event.findOne({eventId,active:true});if(!event)return res.status(404).json({message:"This event is not currently open for registration."});
 if(eventId==="dance"&&(!musicDriveLink||!/^https:\/\/(drive\.google\.com|docs\.google\.com)\//i.test(musicDriveLink)))return res.status(400).json({message:"A valid Google Drive link for the dance music is required."});
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return res.status(400).json({message:"Enter a valid email address."});
 const ticketCode=makeCode();
 const p=await Participant.create({ticketCode,name:name.trim(),email:email.toLowerCase().trim(),phone:phone.trim(),college:college.trim(),course,format,teamName,musicDriveLink,eventId,eventName:event.name});
 res.status(201).json({message:"Registration successful",ticket:{...safeParticipant(p),barcodeDataUrl:await barcode(ticketCode),groupLink:event.groupLink||""}});
}));
app.get("/api/public/tickets",wrap(async(req,res)=>{
 await db();const email=String(req.query.email||"").toLowerCase().trim();if(!email)return res.status(400).json({message:"Email is required"});
 const records=await Participant.find({email}).sort({createdAt:-1}).limit(20);
 if(!records.length)return res.status(404).json({message:"No registrations found for this email."});
 const tickets=await Promise.all(records.map(async p=>{const ev=await Event.findOne({eventId:p.eventId}).select("groupLink").lean();return {...safeParticipant(p),groupLink:ev?.groupLink||"",barcodeDataUrl:await barcode(p.ticketCode)}}));
 res.json({tickets});
}));
app.post("/api/auth/login",wrap(async(req,res)=>{
 await ensureSeed();const email=String(req.body.email||"").toLowerCase().trim(),password=String(req.body.password||"");
 const u=await User.findOne({email,active:true});if(!u||!await bcrypt.compare(password,u.passwordHash))return res.status(401).json({message:"Invalid login details"});
 const token=jwt.sign({id:String(u._id),email:u.email,role:u.role,eventIds:u.eventIds},process.env.JWT_SECRET,{expiresIn:"10h"});
 res.json({token,user:{email:u.email,role:u.role,eventIds:u.eventIds}});
}));
app.get("/api/admin/me",tokenUser,(req,res)=>res.json({user:req.user}));
app.use("/api/admin",tokenUser);
app.get("/api/admin/events",wrap(async(req,res)=>{await ensureSeed();const events=await Event.find(req.user.role==="main"?{}:{eventId:{$in:req.user.eventIds}}).sort({createdAt:1}).lean();res.json({events})}));
app.post("/api/admin/events",mainOnly,wrap(async(req,res)=>{
 const {eventId,name,description,groupLink,formats}=req.body||{};
 if(!/^[a-z0-9-]{2,40}$/.test(eventId||"")||!name)return res.status(400).json({message:"Use a unique lowercase event ID (letters, numbers, hyphens) and event name."});
 const e=await Event.create({eventId,name,description:description||"",groupLink:groupLink||"",formats:Array.isArray(formats)?formats:[],active:true,createdBy:req.user.email});res.status(201).json({event:e});
}));
app.patch("/api/admin/events/:id",mainOnly,wrap(async(req,res)=>{
 const allowed=["name","description","groupLink","formats","active"];const patch={};
 allowed.forEach(k=>{if(req.body[k]!==undefined)patch[k]=req.body[k]});
 const e=await Event.findOneAndUpdate({eventId:req.params.id},{$set:patch},{new:true});if(!e)return res.status(404).json({message:"Event not found"});res.json({event:e});
}));
app.post("/api/admin/users",mainOnly,wrap(async(req,res)=>{
 const {email,password,eventIds}=req.body||{};
 if(!email||!password||String(password).length<10||!Array.isArray(eventIds)||!eventIds.length)return res.status(400).json({message:"Email, password (minimum 10 characters) and at least one event are required."});
 const events=await Event.find({eventId:{$in:eventIds}}).select("eventId");if(events.length!==new Set(eventIds).size)return res.status(400).json({message:"One or more event IDs are invalid."});
 const existing=await User.findOne({email:email.toLowerCase()});if(existing)return res.status(409).json({message:"An account with this email already exists."});
 const user=await User.create({email:email.toLowerCase(),passwordHash:await bcrypt.hash(password,12),role:"event",eventIds,active:true});
 res.status(201).json({user:{email:user.email,role:user.role,eventIds:user.eventIds}});
}));
app.get("/api/admin/users",mainOnly,wrap(async(req,res)=>{const users=await User.find({role:"event"}).select("email eventIds active createdAt").lean();res.json({users})}));
app.patch("/api/admin/users/:id",mainOnly,wrap(async(req,res)=>{const patch={};if(Array.isArray(req.body.eventIds))patch.eventIds=req.body.eventIds;if(typeof req.body.active==="boolean")patch.active=req.body.active;const u=await User.findOneAndUpdate({_id:req.params.id,role:"event"},{$set:patch},{new:true}).select("email eventIds active");if(!u)return res.status(404).json({message:"Event admin not found"});res.json({user:u})}));
app.get("/api/admin/participants",wrap(async(req,res)=>{
 const filter={};if(req.query.eventId)filter.eventId=req.query.eventId;if(req.query.status)filter.status=req.query.status;
 if(req.user.role!=="main"){filter.eventId={$in:req.user.eventIds};if(req.query.eventId&&!req.user.eventIds.includes(req.query.eventId))return res.status(403).json({message:"Not assigned to this event"});}
 const rows=await Participant.find(filter).sort({createdAt:-1}).limit(10000).lean();res.json({participants:rows.map(safeParticipant)});
}));
app.post("/api/admin/checkin",wrap(async(req,res)=>{
 const {ticketCode,eventId}=req.body||{};if(!ticketCode)return res.status(400).json({message:"Barcode value is required"});
 const p=await Participant.findOne({ticketCode:String(ticketCode).trim().toUpperCase()});if(!p)return res.status(404).json({message:"Ticket not found"});
 if(!canAccess(req,p.eventId))return res.status(403).json({message:"You are not assigned to this event"});
 if(eventId&&eventId!==p.eventId)return res.status(400).json({message:"Ticket belongs to a different event"});
 if(p.status==="attended")return res.status(409).json({message:"Already checked in",participant:safeParticipant(p)});
 p.status="attended";p.checkedInAt=new Date();p.checkedInBy=req.user.email;await p.save();res.json({message:"Attendance marked successfully",participant:safeParticipant(p)});
}));
app.use((err,req,res,next)=>{console.error(err);if(err.code===11000)return res.status(409).json({message:"Duplicate record. Please retry or contact the administrator."});res.status(500).json({message:process.env.NODE_ENV==="production"?"Server error. Please try again later.":err.message})});
export default app;
