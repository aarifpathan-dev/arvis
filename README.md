# A.R.V.I.S. // Daily Command Center

Personal tactical HUD for tasks, habits, and reminders. It runs with no accounts on this machine, and can sync through Supabase when you add free keys.

```bash
npm install
npm run dev
```

Open http://localhost:5173. With a blank `.env`, everything is stored in `localStorage`. Copy `.env.example` to `.env` only when you are ready to connect Supabase, Groq, or Telegram, then restart the dev server. Vite reads env vars at startup.

Voice uses the browser speech engine (Chrome and Edge). Press `/` or `Ctrl/Cmd+K` to focus the command line. `habit Run` adds a protocol. The mute control plays the synth chime when sound is turned back on.

The Groq key is a `VITE_` variable, so it is visible in the built JavaScript. The Telegram bot token is read only by `/api/telegram` and is not imported by the client. Deploy the site as a private personal app if you add a Groq key.

See the deployment steps in the project chat, or follow `.env.example` plus `supabase/schema.sql`.
