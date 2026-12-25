# 🍽️ LetsEat

LetsEat is a food ordering web app. Customers browse restaurants, search for dishes and place cash-on-delivery orders. Restaurant owners manage their menus and orders, and admins manage the platform.

The backend is a REST API written in Go, and the frontend is a React single-page app.

## Features

**Customers**
- Browse restaurants and menus, and search for food
- Cart (one restaurant at a time) and cash-on-delivery checkout
- Order history
- Profile with contact details and picture (JPG, PNG or WebP, up to 2 MB)

**Restaurant owners**
- Register restaurants, which stay hidden until an admin approves them
- Manage menu items, prices and availability
- View incoming orders and update their status

**Admins**
- Manage restaurants, categories and menu items
- View all orders and add other admins

**Accounts and security**
- Email verification and password reset by email
- Passwords hashed with bcrypt
- JWT authentication (24-hour tokens) with logout revocation
- Role-based access: `admin`, `owner`, `customer`

## Tech stack

| Area | Technology |
| --- | --- |
| Backend | Go 1.26.8, Echo v4, pgx v5 |
| Database | PostgreSQL 17 |
| Frontend | React 19, TypeScript, Vite 8, React Router 8, Tailwind CSS 4 |
| Tooling | Docker, Docker Compose, Oxlint |

## Project structure

```text
LetsEat/
├── cmd/
│   ├── api/            # API server and routes
│   └── create-admin/   # CLI to create an admin account
├── internal/
│   ├── database/       # PostgreSQL connection pool
│   ├── handlers/       # HTTP handlers
│   ├── middleware/     # JWT and role checks
│   ├── models/         # Data structures
│   ├── repositories/   # Database queries
│   └── services/       # Business logic and email
├── migrations/         # SQL schema, applied in order
├── frontend/           # React app
├── Dockerfile
└── docker-compose.yml
```

## Getting started

### Prerequisites

- Docker and Docker Compose
- Go 1.26.8 or later
- Node.js 22.22 or later, with npm

### 1. Clone

```bash
git clone https://github.com/Barrun-Kabir-Rifat/LetsEat.git
cd LetsEat
```

### 2. Configure the environment

```bash
cp .env.example .env
```

Set these values in `.env`:

```env
DB_HOST=localhost
DB_PORT=5433
DB_USER=letseat
DB_PASSWORD=change_me
DB_NAME=letseat_db
DB_SSLMODE=disable
SERVER_PORT=8080

# Generate your own: openssl rand -base64 32
JWT_SECRET=

# Required by docker-compose.yml, any non-empty value works
API_USERNAME=unused
API_PASSWORD=unused

# Gmail account and app password, used to send email
SMTP_USER=
SMTP_PASSWORD=

# Base URL of the frontend, used in email links
APP_URL=http://localhost:5173
```

### 3. Start the backend

```bash
docker compose up -d --build
```

This starts PostgreSQL (on host port `5433`) and the API (on `http://localhost:8080`). The migrations run automatically when the database volume is first created.

Check that it is running:

```bash
curl http://localhost:8080/api/v1/health
```

### 4. Create the first admin

With the database running, load `.env` into your shell and run the CLI:

```bash
set -a; source .env; set +a
go run ./cmd/create-admin
```

### 5. Start the frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. The dev server forwards `/api` requests to port 8080.

Add at least one category from **Manage → Categories** before creating menu items.

### Running the API without Docker

```bash
docker compose up -d postgres
set -a; source .env; set +a
go run ./cmd/api            # use --port=9000 to change the port
```

The API reads environment variables directly and does not load `.env` itself. The port is set by the `--port` flag, not `SERVER_PORT`. If you change it, update the proxy in `frontend/vite.config.ts` too.

### Email setup

New customer and owner accounts must verify their email before logging in, so set `SMTP_USER` and `SMTP_PASSWORD`. For local testing without email, verify an account by hand:

```bash
docker compose exec postgres psql -U letseat -d letseat_db \
  -c "UPDATE admins SET email_verified = TRUE WHERE username = 'your_username';"
```

## API reference

All paths start with `/api/v1`. Protected routes need the header `Authorization: Bearer <token>`.

### Accounts and profile

| Method | Path | Access |
| --- | --- | --- |
| POST | `/register` | Public |
| POST | `/admin/login` (all roles) | Public |
| POST | `/admin/logout` | Logged in |
| POST | `/admin/register` | Admin |
| POST | `/verify-email` | Public |
| POST | `/forgot-password` | Public |
| POST | `/reset-password` | Public |
| GET, PUT | `/me` | Logged in |
| POST | `/me/avatar` | Logged in |

### Restaurants and categories

| Method | Path | Access |
| --- | --- | --- |
| GET | `/restaurants`, `/restaurants/:id` | Public |
| GET | `/restaurants/search?name=` | Public |
| POST | `/restaurants` | Admin |
| PUT, DELETE | `/restaurants/:id` | Admin |
| GET | `/categories`, `/categories/:id` | Public |
| POST | `/categories` | Admin |
| PUT, DELETE | `/categories/:id` | Admin |
| GET, POST | `/my/restaurants` | Logged in (creating needs the owner role) |
| PUT | `/my/restaurants/:id` | Owner |

### Menu items

| Method | Path | Access |
| --- | --- | --- |
| GET | `/restaurants/:id/menu-items` | Public |
| GET | `/menu-items/:id` | Public |
| GET | `/menu-items/search` | Public |
| POST | `/restaurants/:id/menu-items` | Admin or owning owner |
| PUT, DELETE | `/menu-items/:id` | Admin or owning owner |
| PATCH | `/menu-items/:id/price` | Admin or owning owner |
| PATCH | `/menu-items/:id/availability` | Admin or owning owner |

Menu search accepts `name`, `category_id`, `restaurant_id` and `available` (defaults to `true`).

### Orders

| Method | Path | Access |
| --- | --- | --- |
| POST | `/orders` | Logged in |
| GET | `/orders/mine` | Logged in |
| GET | `/orders` | Admin |
| GET | `/my/orders` | Owner |
| PATCH | `/orders/:id/status` | Admin or owning owner |

Order statuses: `pending`, `preparing`, `delivering`, `delivered`, `cancelled`.

Example order:

```json
{
  "restaurant_id": 1,
  "phone": "01700000000",
  "address": "House 1, Road 2, Dhaka",
  "items": [{ "menu_item_id": 3, "quantity": 2 }]
}
```

## Development

```bash
go fmt ./...
go vet ./...

cd frontend
npm run lint
npm run build
```

Stop the containers with `docker compose down`. Adding `-v` also **deletes all database data**.

Migrations only run automatically on an empty database. Apply any new migration to an existing one by hand:

```bash
docker compose exec -T postgres psql -U letseat -d letseat_db < migrations/NEW_FILE.sql
```

## Author

**Barrun Kabir Rifat** · [GitHub](https://github.com/Barrun-Kabir-Rifat)
