import { createClient } from "@supabase/supabase-js";
export function db(){const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;if(!url||!key)throw new Error("Konfigurasi database belum lengkap.");return createClient(url,key);}
export function isAdmin(event){const expected=process.env.ADMIN_PASSWORD;const supplied=event.headers["x-admin-password"]||event.headers["X-Admin-Password"];return !!expected&&!!supplied&&supplied===expected;}
export function json(statusCode,body){return {statusCode,headers:{"Content-Type":"application/json","Cache-Control":"no-store"},body:JSON.stringify(body)};}
