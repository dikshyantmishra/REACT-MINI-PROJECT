# Library System (MERN) - CSE 3395 Mini Project

Full-stack library application: **M**ongoDB, **E**xpress.js, **R**eact.js, **N**ode.js.

* Database: `librarysystem`, library records in collection `library_data` (plus `users`, `loans`)
* Auth: bcrypt-hashed passwords + JWT, roles `member` / `admin`
* Members: search, borrow (14 days), return, view loans. Admins: add / edit / delete records.

## Folder structure
```
server/   Express API + Mongoose models, tests, seed script
client/   React (Vite) single page application
render.yaml   Render blueprint for the backend
```

## Run locally
Prerequisites: Node.js 18+, MongoDB running locally (or an Atlas URI).

```bash
# 1. Backend
cd server
cp .env.example .env        # set MONGODB_URI, JWT_SECRET ...
npm install
npm run seed                # optional: sample books + admin (admin@library.com / admin123)
npm run dev                 # http://localhost:5000

# 2. Frontend (new terminal)
cd client
cp .env.example .env        # VITE_API_URL=http://localhost:5000/api
npm install
npm run dev                 # http://localhost:5173
```

## Run the automated tests (needs a running MongoDB)
```bash
cd server
MONGODB_URI=mongodb://localhost:27017/librarysystem_test npm test
```
On Windows PowerShell: `$env:MONGODB_URI="mongodb://localhost:27017/librarysystem_test"; npm test`

## Deploy
1. **Atlas**: create M0 cluster, DB user, allow 0.0.0.0/0, copy the `mongodb+srv://...` string and add `/librarysystem` as the database name.
2. **Render** (backend): root dir `server`, build `npm install`, start `npm start`, env vars `MONGODB_URI`, `JWT_SECRET`, `ADMIN_EMAILS`, `CLIENT_URL`.
3. **Vercel / Netlify** (frontend): root dir `client`, build `npm run build`, output `dist`, env var `VITE_API_URL=https://<render-service>.onrender.com/api`.
4. Put the final frontend URL in Render's `CLIENT_URL` and redeploy the backend.

## API summary
| Method | Endpoint | Access |
|---|---|---|
| POST | /api/auth/register, /api/auth/login | Public |
| GET | /api/auth/me | User |
| GET | /api/library, /api/library/stats, /api/library/:id, /api/library/loans/mine | User |
| POST/PUT/DELETE | /api/library, /api/library/:id | Admin |
| POST | /api/library/:id/borrow, /api/library/:id/return | User |
