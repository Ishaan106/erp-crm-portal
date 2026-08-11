# Mini ERP + CRM Operations Portal

A small ERP/CRM system for a wholesale/distribution company — customers, products/inventory, and
sales challans, with role-based access for Admin, Sales, Warehouse, and Accounts teams.

**Stack:** Node.js + TypeScript + Express + Prisma + MySQL (backend) · React + TypeScript + Vite +
plain CSS (frontend) · JWT auth.

---

## 1. Project Structure

```
erp-crm-portal/
├── backend/                 # Express + TypeScript API
│   ├── prisma/
│   │   ├── schema.prisma    # DB models (User, Customer, Product, SalesChallan, ...)
│   │   └── seed.ts          # Seeds one login per role + sample products/customer
│   ├── src/
│   │   ├── config/db.ts     # Prisma client singleton
│   │   ├── middleware/      # auth, role check, validation, error handler
│   │   ├── controllers/     # business logic per module
│   │   ├── routes/          # route definitions + validators
│   │   ├── utils/           # ApiError, JWT helpers, challan number generator
│   │   ├── app.ts
│   │   └── server.ts
│   ├── Dockerfile
│   └── .env.example
├── frontend/                 # React + Vite + TypeScript
│   ├── src/
│   │   ├── api/              # axios client + endpoint wrappers
│   │   ├── context/AuthContext.tsx
│   │   ├── components/       # Layout, ProtectedRoute
│   │   ├── pages/            # Login, Dashboard, Customers, Products, Challans, Users
│   │   └── styles/global.css
│   ├── Dockerfile
│   ├── nginx.conf
│   └── .env.example
├── docker-compose.yml        # MySQL + backend + frontend, one command local stack
├── postman_collection.json   # All API endpoints, ready to import
└── README.md                 # This file
```

---

## 2. Architecture Overview

- **Backend** is a layered REST API: `routes` (validation) → `controllers` (business logic) →
  `Prisma` (data access) → MySQL. A central `errorHandler` middleware converts thrown `ApiError`s
  and Prisma errors into consistent JSON error responses with correct HTTP status codes.
- **Auth** is stateless JWT. The token encodes `userId`, `role`, and `email`. `authenticate`
  middleware verifies the token; `requireRole(...)` middleware enforces per-route role checks
  (e.g. only Admin/Warehouse can edit products).
- **Sales Challan business logic** (the core of the assignment) lives in
  `backend/src/controllers/challan.controller.ts`:
  - Creating a challan **snapshots** product name, SKU, and price into `ChallanItem` rows, so
    historical challans stay accurate even if a product is later renamed or repriced.
  - Stock is only deducted when a challan is **Confirmed** (either at creation or via the
    `PATCH /challans/:id/confirm` action) — Draft challans do not touch stock.
  - Every stock change (confirm, cancel/restock, manual movement) is wrapped in a Prisma
    `$transaction` and re-validates current stock immediately before writing, so **stock can never
    go negative**, even under concurrent requests. Insufficient stock returns a `400` with a clear
    message naming the product and the available/requested quantities.
  - Cancelling a Confirmed challan automatically reverses the stock deduction and logs it as an
    `IN` movement for audit purposes.
- **Frontend** is a single-page app (React Router) with an `AuthContext` holding the logged-in
  user, an axios instance that attaches the JWT to every request and force-logs-out on `401`, and
  role-aware UI (e.g. only Admin sees "User Management"; only Admin/Sales can edit customers).

---

## 3. Prerequisites

- Node.js 20+
- npm
- A MySQL 8 database (local install, Docker, or a free hosted instance — see §6)

---

## 4. Local Setup (without Docker)

### 4.1 Backend

```bash
cd backend
cp .env.example .env
# Edit .env: set DATABASE_URL to your MySQL connection string and a random JWT_SECRET

npm install
npx prisma generate       # generates the Prisma client from schema.prisma
npx prisma migrate dev --name init   # creates tables in your database
npm run prisma:seed       # creates one login per role + sample products/customer
npm run dev                # starts the API on http://localhost:4000
```

> **Note:** `npx prisma generate` and `npx prisma migrate dev` need internet access to download
> Prisma's query engine binary the first time. This is a one-time download.

Seeded logins (password for all: `Password@123`):

| Role      | Email               |
|-----------|---------------------|
| Admin     | admin@erp.test       |
| Sales     | sales@erp.test       |
| Warehouse | warehouse@erp.test   |
| Accounts  | accounts@erp.test    |

### 4.2 Frontend

```bash
cd frontend
cp .env.example .env
# Edit .env: set VITE_API_BASE_URL to your backend URL (default http://localhost:4000)

npm install
npm run dev                # starts the app on http://localhost:5173
```

Open `http://localhost:5173` and log in with any seeded account above.

---

## 5. Local Setup with Docker (single command)

This spins up MySQL, the backend (running migrations automatically), and the frontend behind
nginx.

```bash
docker compose up --build
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:4000
- MySQL: localhost:3306 (user `root`, password `rootpassword`, db `erp_crm_db`)

After the stack is up, seed the database once:

```bash
docker compose exec backend npm run prisma:seed
```

---

## 6. Deployment (free hosting)

AWS is optional/bonus per the assignment; below is the recommended free path.

### 6.1 Database — Railway / Render Postgres alt: PlanetScale, Aiven, or Railway MySQL
1. Create a free MySQL instance (e.g. Railway "MySQL" template, or Aiven free tier).
2. Copy the connection string into `DATABASE_URL`.

### 6.2 Backend — Render / Railway
1. New Web Service → point at `backend/` (or the repo root with root directory set to `backend`).
2. Build command: `npm install && npx prisma generate && npm run build`
3. Start command: `npx prisma migrate deploy && npm start`
4. Environment variables: `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `PORT` (Render sets this
   automatically), `CORS_ORIGIN` (your deployed frontend URL), `NODE_ENV=production`.
5. After first deploy, run the seed once via the platform's shell/console:
   `npm run prisma:seed`.

### 6.3 Frontend — Vercel / Netlify
1. New project → point at `frontend/`.
2. Build command: `npm run build`. Output directory: `dist`.
3. Environment variable: `VITE_API_BASE_URL` = your deployed backend URL.

### 6.4 AWS (bonus, optional)
- Backend: deploy the `backend/Dockerfile` image to ECS Fargate or an EC2 instance behind an ALB;
  RDS for MySQL.
- Frontend: build (`npm run build`) and upload `dist/` to an S3 bucket configured for static
  website hosting, fronted by CloudFront.
- Environment variables managed via ECS task definitions / EC2 `.env` (never commit secrets).

---

## 7. Environment Variables

**backend/.env**

| Variable        | Description                                      |
|-----------------|---------------------------------------------------|
| `DATABASE_URL`  | MySQL connection string                            |
| `PORT`          | API port (default 4000)                            |
| `NODE_ENV`      | `development` or `production`                      |
| `JWT_SECRET`    | Long random string used to sign tokens              |
| `JWT_EXPIRES_IN`| Token lifetime, e.g. `8h`                           |
| `CORS_ORIGIN`   | Comma-separated allowed frontend origin(s)          |

**frontend/.env**

| Variable              | Description                  |
|-----------------------|-------------------------------|
| `VITE_API_BASE_URL`   | URL of the deployed/local API |

---

## 8. API Overview

Base URL: `http://localhost:4000`

| Method | Endpoint                              | Roles                          | Notes |
|--------|----------------------------------------|----------------------------------|-------|
| POST   | `/auth/login`                          | Public                          | |
| POST   | `/auth/register`                       | Admin                           | Creates a new employee login |
| GET    | `/auth/me`                             | Any authenticated user          | |
| GET    | `/customers`                           | Any authenticated user          | `?search=&status=&customerType=&page=&limit=` |
| POST   | `/customers`                           | Admin, Sales                    | |
| PUT    | `/customers/:id`                       | Admin, Sales                    | |
| GET    | `/customers/:id`                       | Any authenticated user          | Includes follow-ups & challans |
| POST   | `/customers/:id/follow-ups`            | Admin, Sales                    | |
| GET    | `/products`                            | Any authenticated user          | `?search=&category=&lowStock=true&page=&limit=` |
| POST   | `/products`                            | Admin, Warehouse                | |
| PUT    | `/products/:id`                        | Admin, Warehouse                | Stock is not edited here, see below |
| GET    | `/products/:id`                        | Any authenticated user          | Includes stock movement log |
| POST   | `/products/:id/stock-movements`        | Admin, Warehouse                | `{ quantity, movementType: IN|OUT, reason }` |
| GET    | `/challans`                            | Any authenticated user          | `?status=&customerId=&page=&limit=` |
| POST   | `/challans`                            | Admin, Sales                    | `{ customerId, items:[{productId,quantity}], status? }` |
| GET    | `/challans/:id`                        | Any authenticated user          | |
| PATCH  | `/challans/:id/confirm`                | Admin, Sales                    | Draft → Confirmed, deducts stock |
| PATCH  | `/challans/:id/cancel`                 | Admin, Sales, Warehouse         | Reverses stock if it was Confirmed |
| GET    | `/health`                              | Public                          | Health check |

Full request/response examples: see `postman_collection.json` (import into Postman; set the
`baseUrl` variable and run "Login" first — it auto-saves the JWT into the collection variable used
by every other request).

All list endpoints return:
```json
{ "success": true, "data": [...], "pagination": { "page": 1, "limit": 20, "total": 42, "totalPages": 3 } }
```
All errors return:
```json
{ "success": false, "message": "Human readable message", "details": [ /* validation errors, optional */ ] }
```

---

## 9. Known Limitations / Not Implemented

- No PDF export of invoices/challans (bonus item, not implemented).
- No AWS S3 image upload for products (bonus item, not implemented).
- No GitHub Actions CI/CD pipeline configured (bonus item, not implemented).
- Password reset / "forgot password" flow is not implemented — only login and admin-created
  accounts.
- Stock movement corrections cannot be edited or deleted once logged (by design, for audit
  integrity) — only new offsetting movements can be recorded.
- Frontend does not currently paginate the product/customer pickers inside the "New Challan"
  modal (fetches up to 100–200 records) — fine for demo/assignment scale, would need
  search-as-you-type for a large catalog in production.
- No automated test suite (unit/integration tests) included given the assignment's time frame.

---

## 10. Assumptions Made

- One `GST number` field is optional and unvalidated for real GSTIN format (kept as free text) —
  format validation was out of scope.
- Challan numbers are generated as `CH-<year>-<sequence>` and reset the sequence each calendar
  year.
- "Accounts" role has read-only access across all modules (viewing challans/customers/products for
  billing purposes) — the assignment didn't specify write actions for Accounts, so none were
  added; this can be extended easily via `requireRole(...)` in the relevant routes.
- Editing a product does not allow directly overwriting `currentStock` — stock is only ever
  changed via logged movements (manual IN/OUT, or confirm/cancel of a challan), to guarantee the
  stock movement log is always a complete, trustworthy audit trail.
