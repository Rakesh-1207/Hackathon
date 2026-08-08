# Smart Search

React + Express + MySQL search demo with a 300ms debounced input, loading / empty / error states, and a responsive glass-style UI.

## Setup

1. Copy `.env.example` to `.env` and adjust MySQL credentials if needed.
2. Start MySQL:

```bash
docker compose up -d mysql
```

3. Install dependencies:

```bash
npm install
```

4. Start the app in development:

```bash
npm run dev
```

The frontend runs on `http://localhost:5173` and the API on `http://localhost:4000`.

## How It Works

- Typing in the search box waits 300ms before firing a request.
- The React UI fetches `/api/search?query=...`.
- Express queries MySQL with parameterized `LIKE` filters across name, description, category, and tags.
- If the table is empty, the backend seeds sample rows automatically.
- If MySQL credentials are unavailable in a local environment, the API falls back to the same seeded sample data so the demo still runs.

## Production Build

```bash
npm run build
npm start
```

The Express server serves the built frontend from `frontend/dist` in production.

## Render Deployment

1. Push this repository to GitHub.
2. In Render, create a new **Web Service** and connect the GitHub repo.
3. Use these settings:
	- Build command: `npm install && npm run build`
	- Start command: `npm start`
	- Root directory: leave blank because the repo root contains `package.json`
4. Add the environment variables from `.env.example` in Render.
5. Point the MySQL variables to a real MySQL provider such as Railway, Aiven, or another hosted MySQL service.
6. Deploy the service. Render will give you a live URL like `https://your-app.onrender.com`.

Important: Render does not provide the MySQL database itself here, so the app needs an external MySQL host. The backend reads `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, and `MYSQL_DATABASE` from environment variables.