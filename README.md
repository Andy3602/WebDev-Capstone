# SyllabusTracker

SyllabusTracker is a MERN syllabus coverage and revision tracker with Student, Teacher and HOD roles.

## Run locally

1. Copy `backend/.env.example` to `backend/.env` and set MongoDB Atlas credentials.
2. Install everything from the project root: `npm run install:all`.
3. Seed demo data: `npm run seed`.
4. Start both frontend and backend during development: `npm run dev`.
5. For one combined production server: `npm run build` then `npm start`.

## Netlify deployment

The project supports a single Netlify deployment. Netlify builds `frontend/dist` and exposes the API through the `api` serverless function at `/api/*`. Set `MONGOURL`, `JWT_SECRET`, and `JWT_REFRESH_SECRET` as Netlify environment variables with Functions scope, then deploy from the repository root using `netlify.toml`.

Demo accounts use `Password123!`: `hod@syllabustrack.local`, `teacher@syllabustrack.local`, `student@syllabustrack.local`.

During development the API runs at `http://localhost:5000` and Vite at `http://localhost:5173`. After `npm run build`, Express serves the React app and API together from `http://localhost:5000`.
