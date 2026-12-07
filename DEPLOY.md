# Deploy ChatSphere for free

| Part | Service | Plan |
| --- | --- | --- |
| Frontend (React) | Vercel | Hobby (free, personal / non-commercial) |
| Backend (Express + Socket.IO) | Render | Free web service |
| Database | MongoDB Atlas | Free cluster |
| Email codes | Brevo | Free (300 emails/day) |
| AI | Google Gemini | Free tier |

Do the steps in this order: each one gives you a value the next one needs.

---

## 1. MongoDB Atlas (database)

1. Sign up at https://www.mongodb.com/cloud/atlas/register and create a **Free** cluster.
2. **Database Access** → add a database user with a password (save it).
3. **Network Access** → add IP address `0.0.0.0/0` (Render's free servers don't have a fixed IP).
4. **Connect** → **Drivers** → copy the connection string. Put your password in it and add the
   database name before the `?`, for example:
   `mongodb+srv://chatsphere:PASSWORD@cluster0.xxxxx.mongodb.net/chatsphere?retryWrites=true&w=majority`

→ This is `MONGODB_URI`.

## 2. Brevo (email codes)

Render's free plan blocks email ports, so codes are sent with Brevo's web API instead of Gmail SMTP.

1. Sign up at https://app.brevo.com (no card needed).
2. **Senders, domains & dedicated IPs** → **Senders** → add your Gmail address and confirm the
   email Brevo sends you.
3. **SMTP & API** → **API keys** → **Generate a new API key**.

→ `BREVO_API_KEY` = the key, `MAIL_FROM` = `ChatSphere <your-verified-address@gmail.com>`

## 3. Render (backend)

1. Sign up at https://render.com with GitHub.
2. **New +** → **Blueprint** → pick the ChatSphere repo (it reads `render.yaml`).
   Or **New +** → **Web Service** with: Build `npm install`, Start `npm start`,
   Instance type **Free**, Health check path `/health`.
3. Fill in the environment variables:

| Key | Value |
| --- | --- |
| `MONGODB_URI` | from step 1 |
| `JWT_SECRET` | any long random text (the Blueprint makes one for you) |
| `GOOGLE_AI_KEY` | a Gemini key from https://aistudio.google.com/apikey |
| `GEMINI_MODEL` | `gemini-3.8-flash` |
| `GEMINI_FALLBACK_MODEL` | `gemini-3.1-flash-lite` |
| `BREVO_API_KEY`, `MAIL_FROM` | from step 2 |
| `CLIENT_ORIGIN` | leave empty for now; filled in after step 4 |
| `NODE_VERSION` | `22` |

4. Deploy. When it's live, open `https://YOUR-SERVICE.onrender.com/health`; it should show `{"ok":true,...}`.

→ Your backend address, e.g. `https://chatsphere-api.onrender.com`

## 4. Vercel (frontend)

1. Sign up at https://vercel.com with GitHub → **Add New** → **Project** → import the ChatSphere repo.
2. Framework: **Vite** (detected). Add one environment variable:
   `VITE_API_URL` = your Render address from step 3 (no slash at the end).
3. Deploy. You get an address like `https://chatsphere.vercel.app`.

## 5. Connect them

In Render → your service → **Environment**, set `CLIENT_ORIGIN` to your Vercel address
(e.g. `https://chatsphere.vercel.app`) and save. Render redeploys automatically.
Until this is set, the backend accepts requests from any website.

## 6. Keep the free server awake (optional)

Render's free servers sleep after 15 minutes without visitors and take about a minute to wake up.
To avoid that, create a free job at https://cron-job.org that opens
`https://YOUR-SERVICE.onrender.com/health` every 10 minutes. One always-on service fits in
Render's 750 free hours per month.

## 7. Check it works

1. Open your Vercel address → **Create an account** → the code should arrive by email.
2. Create a project, send `@ai say hello`, open a file, press **Run**.
3. In a private window, make a second account and start a chat with your ChatSphere ID.

If something fails, Render → your service → **Logs** shows the server's errors.
