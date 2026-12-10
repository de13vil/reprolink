# ReproLink

ReproLink lets a developer or QA engineer create a structured bug report, share it via a direct `/reports/:id` link, and let a tester mark it **Reproduced** or **Couldn't reproduce**.

## Stack

- **Frontend:** React + Vite
- **API:** Node.js (`server.js` + shared handlers in `server/`, Vercel serverless entrypoints in `api/`)
- **Database:** MongoDB Atlas (`mongodb` Node.js driver)

## Local Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a local `.env` file from `.env.example` and add your MongoDB Atlas connection string:

   ```bash
   cp .env.example .env
   ```

   Set `MONGODB_URI` in `.env` (never commit `.env` to Git):

   ```env
   MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/reprolink?retryWrites=true&w=majority
   MONGODB_DB=reprolink
   PORT=3000
   ```

3. Start the API server and Vite dev server in separate terminals:

   ```bash
   npm run api
   ```

   ```bash
   npm run dev
   ```

4. Open `http://localhost:5173`.

### Single-Server Production Preview

Build the frontend and serve both the static bundle and `/api/*` from `server.js`:

```bash
npm run build
npm start
```

Then open `http://localhost:3000`.

## API Endpoints

- `POST /api/reports` — Validates `title`, `steps`, and `expectedBehavior`, stores the report in MongoDB, and returns HTTP `201` with `{ "id": "<uuid>" }`.
- `GET /api/reports/:id` — Returns the saved report JSON (including `verdict`) or HTTP `404` if not found.
- `PATCH /api/reports/:id/verdict` — Validates `verdict` (`"reproduced"` or `"not_reproduced"`), persists it to MongoDB, and returns the updated report.

## Deploy (Vercel)

This repository includes `vercel.json` and `api/` serverless routes configured for Vercel:

1. Authenticate and link the project (`vercel login`).
2. Add the `MONGODB_URI` (and optional `MONGODB_DB`) environment variable in Vercel.
3. Deploy with `vercel --prod`.

## Demo Flow

1. Open the app and submit a bug report (`Title`, `Steps to reproduce`, `Expected behavior`).
2. Copy the generated `/reports/:id` link from the preview.
3. Open that link directly in a private/incognito window.
4. Click **Reproduced** or **Couldn't reproduce**.
5. Refresh the page and confirm the saved verdict persists.
