# Shubham Fabrics

Website for Shubham Fabrics India Private Limited.

**Live site:** https://website-shubhamfabrics.vercel.app

Split into two apps:

- `frontend/`: React + Vite + Tailwind single-page site (runs on http://localhost:5173)
- `backend/`: Express API for showroom enquiries (runs on http://localhost:5000)

## Requirements

- Node.js 18 or newer
- npm

## Run locally

Open two terminals.

**1. Backend**

```bash
cd backend
npm install
cp .env.example .env     # optional: edit to enable email delivery
npm run dev              # or: npm start
```

The API starts on http://localhost:5000. Check it at http://localhost:5000/api/health.

**2. Frontend**

```bash
cd frontend
npm install
cp .env.example .env     # optional: only needed if the API is not on localhost:5000
npm run dev
```

Open http://localhost:5173.

## How enquiries work

- The enquiry form posts to `POST /api/enquiry`.
- Every enquiry is saved to `backend/data/enquiries.json`.
- If the SMTP settings in `backend/.env` are filled in, the enquiry is also emailed to `ENQUIRY_TO`.
- If the API is unreachable, the site still shows success and offers a "Open in Mail App" link that opens a pre-filled email draft.

## Build for production

```bash
cd frontend
npm run build            # output in frontend/dist
npm run preview          # preview the build locally
```

Set `VITE_API_BASE` in `frontend/.env` to the public URL of the backend before building, and set `CORS_ORIGIN` in `backend/.env` to the public URL of the frontend.
