import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(scrypt);
const lifetime = 7 * 24 * 60 * 60;
const digest = value => createHash("sha256").update(value).digest("hex");
const safeUser = user => user && ({ id: user.id, name: user.name });
const attempts = new Map();

export function authentication({store, persist, send, HttpError}) {
  store.sessions ??= [];
  const sessionKey = req => digest((req.headers.cookie || "").match(/(?:^|;\s*)neura_session=([a-f0-9]{64})(?:;|$)/)?.[1] || "");
  function identity(req) {
    const session = store.sessions.find(s => s.key === sessionKey(req) && s.until > Date.now());
    return session && store.users.find(u => u.id === session.userId);
  }
  function cookie(res,value,age) {
    res.setHeader("Set-Cookie", "neura_session="+value+"; Path=/api; HttpOnly; SameSite=Lax; Max-Age="+age+(process.env.NODE_ENV==="production"?"; Secure":""));
  }
  function guard(req,id) {
    if (store.users.find(u=>u.id===id)?.auth && identity(req)?.id!==id) throw new HttpError(403,"Sign in to access this learner’s data.");
  }
  async function route(req,res,path,body,retry = false) {
    if(req.method==="GET" && path==="/api/auth/me") return send(res,200,{user:safeUser(identity(req)) || null});
    if(req.method!=="POST" || !["login","signup","logout","social"].includes(path.split("/").at(-1))) throw new HttpError(404,"Unknown account action.");
    if(!req.headers["content-type"]?.startsWith("application/json")) throw new HttpError(415,"Send a JSON request.");
    const oldKey=sessionKey(req);
    if(path.endsWith("/logout")) {
      store.sessions=store.sessions.filter(s=>s.key!==oldKey);await persist();cookie(res,"",0);return send(res,200,{ok:true});
    }
    const now=Date.now();
    if (!retry) {
      for(const [ip,entry] of attempts) if(entry.until<=now)attempts.delete(ip);
      const ip = process.env.VERCEL ? req.headers["x-vercel-forwarded-for"] || req.socket.remoteAddress : req.socket.remoteAddress;
      const attempt=attempts.get(ip) || {count:0,until:now+600000};
      if(++attempt.count>60)throw new HttpError(429,"Too many attempts. Try again in ten minutes.");
      attempts.set(ip,attempt);
    }
    let user;
    if(path.endsWith("/social")){
      const host=process.env.SUPABASE_URL, key=process.env.SUPABASE_PUBLISHABLE_KEY;
      if(!host || !key)throw new HttpError(503,"Social login is not configured.");
      if(typeof body.accessToken!=="string" || body.accessToken.length>16000)throw new HttpError(400,"Invalid identity token.");
      const result=await fetch(host.replace(/\/$/,"")+"/auth/v1/user",{headers:{apikey:key,Authorization:"Bearer "+body.accessToken},signal:AbortSignal.timeout(12000)});
      if(!result.ok)throw new HttpError(401,"The social login expired. Sign in again.");
      const verified=await result.json();
      if(!verified.id || !["google","github"].includes(verified.app_metadata?.provider))throw new HttpError(401,"Unsupported identity.");
      user=store.users.find(u=>u.auth?.issuer===host && u.auth?.subject===verified.id);
      if(!user){user={id:randomUUID(),name:verified.user_metadata?.full_name || verified.email?.split("@")[0] || "Learner",auth:{issuer:host,subject:verified.id}};store.users.push(user);}
    }else{
      const email=typeof body.email==="string"?body.email.trim().toLowerCase():"";
      const password=body.password;
      if(!/^\S+@\S+\.\S+$/.test(email) || email.length>254 || typeof password!=="string" || password.length>256)throw new HttpError(400,"Enter a valid email and password.");
      user=store.users.find(u=>u.auth?.email===email);
      if(path.endsWith("/signup")){
        const name=typeof body.name==="string"?body.name.trim():"";
        if(!name || name.length>80 || password.length<10)throw new HttpError(400,"Enter a name and a password of at least 10 characters.");
        const salt=randomBytes(16).toString("hex");
        const hash=(await derive(password,salt,64)).toString("hex");
        if(store.users.some(u=>u.auth?.email===email))throw new HttpError(409,"That email already has an account. Sign in instead.");
        user={id:randomUUID(),name,auth:{email,salt,hash}};store.users.push(user);
      }else{
        const hash=await derive(password,user?.auth.salt || "neura-login-dummy",64);
        if(!user || !timingSafeEqual(hash,Buffer.from(user.auth.hash,"hex")))throw new HttpError(401,"Email or password is incorrect.");
      }
    }
    const token=randomBytes(32).toString("hex");
    store.sessions=store.sessions.filter(s=>s.until>now && s.key!==oldKey);
    store.sessions.push({key:digest(token),userId:user.id,until:now+lifetime*1000});await persist();
    cookie(res,token,lifetime);return send(res,200,{user:safeUser(user)});
  }
  return {route,guard};
}
