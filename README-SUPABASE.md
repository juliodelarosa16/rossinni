# Rossinni · Starter con Supabase

## Qué incluye
- autenticación anónima para arrancar rápido
- tabla de perfiles (`profiles`)
- tabla de contactos (`contacts`)
- chats directos (`chats`, `direct_chats`, `chat_members`)
- mensajes (`messages`) en tiempo real

## Cómo usarlo
1. Crea un proyecto en Supabase.
2. En Authentication habilita Anonymous sign-ins.
3. En SQL Editor pega `supabase-schema.sql` y ejecútalo.
4. En `app.js` reemplaza:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
5. Sube esta carpeta a Netlify.

## Qué falta después
- pasar de anónimo a email / Google / teléfono
- subir avatar real
- grupos
- notificaciones push
- estados online / escribiendo

## Nota
Esta versión está pensada para que puedas destrabarte rápido y ver usuarios, contactos y mensajes sin pelear con Firebase.
