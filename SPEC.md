# Myanmar Property Portal — Technical & Product Specification (`SPEC.md`)

> **Status:** Full Stack (`api` + `app` + `mobile`) Implemented & Verified (Expo Web E2E Verified; Native Device Check Optional)  
> **Working Title:** **ShweHome** (Myanmar Multi-City Property Portal)  
> **Locations:** Yangon, Mandalay, Bago  
> **Transaction Flows:** Buy, Sell, Rent  
> **Delivery Strategy:** Web First (`app` + `api`), Mobile Later (`mobile`)  
> **Repository Structure:** Three completely separated Git repositories (`api`, `app`, `mobile`)

---

## 1. Executive Summary & Goals

**ShweHome** is a full-stack real estate and property portal tailored for Myanmar's primary urban and regional markets—**Yangon**, **Mandalay**, and **Bago**. Any visitor can publicly search, filter, and browse properties for **Buy** or **Rent** without signing in, while **any user with an account** (homeowner, landlord, or agent) can immediately post, manage, and update their own property listings for **Sale** or **Rent**.

### Core Objectives
1. **Clean Separation of Concerns:** Three independent repositories (`api`, `app`, `mobile`) sharing zero workspace/monorepo coupling and communicating strictly over a documented REST + JSON API contract.
2. **Web-First Velocity:** Ship a complete, responsive web application (`app`) backed by a production-structured Express + SQLite API (`api`) first, then add the React Native + Expo app (`mobile`) against the exact same API without backend rewrites.
3. **Consistent Design Language:** Build the web UI using `shadcn/ui` initialized with preset **`b7ClNFsdU`** (`luma` style, `mist` base, `emerald` primary theme, `Inter` font, `Phosphor` icons) and carry the same tokens over to React Native later.
4. **Authentic Local Experience:** Real Myanmar townships per city, **Lakhs MMK** pricing alongside exact MMK integers, realistic Myanmar property types and amenities, and rich seed data with verified high-resolution property photography.

---

## 2. Repository Topology (Three Separated Repositories)

The workspace root (`c:\Users\Admin\Desktop\property\`) serves solely as the project umbrella holding this `SPEC.md` and, once implemented, **three independent Git repositories**.

> **Important Constraint:** This is **NOT** a monorepo. There is no root `package.json`, no `pnpm-workspace.yaml`, no Turborepo, and **zero** cross-repo relative imports (`../`).

```text
property/
├── SPEC.md                 # Canonical architecture, schema, and API contract (this file)
├── api/                    # Repo 1: Express + TypeScript + SQLite REST API (own .git)
├── app/                    # Repo 2: React + TypeScript + Vite + shadcn/ui Web App (own .git)
└── mobile/                 # Repo 3: React Native + Expo + TypeScript Mobile App (own .git, Phase 4)
```

### Repository Summary

| Repository | Purpose | Tech Stack | Default Dev Port | Delivery Phase |
| :--- | :--- | :--- | :--- | :--- |
| **`api`** | REST API, Auth, SQLite DB, Seed Script, Local Upload Static Server | Node.js 24, Express, TypeScript, Prisma 7 (`@prisma/adapter-better-sqlite3` + `better-sqlite3`), Zod, Multer, JWT | `4000` | Phase 1 (Web First) |
| **`app`** | Public Property Search/Detail + Account Portal & Listing Editor | React 19, TypeScript, Vite, React Router, TanStack Query, Tailwind CSS, `shadcn/ui` (`b7ClNFsdU`) | `5173` | Phases 2–3 (Web First) |
| **`mobile`** | Native iOS & Android Property Search, Posting & Saved Homes | React Native, Expo (SDK 52+), Expo Router, TypeScript, TanStack Query, `expo-secure-store` | Metro (`8081`) | Phase 4 (Mobile Later) |

### Cross-Repo Type Synchronization
Because the three repositories are isolated:
- `SPEC.md` acts as the single source of truth for all DTOs, enums, query parameters, and error envelopes.
- `app/src/types/api.ts` and `mobile/src/types/api.ts` maintain standalone TypeScript definitions matching the exact JSON shapes emitted by `api`.

---

## 3. System Architecture

```mermaid
flowchart LR
    subgraph Clients
        Web["app (Web)\nReact + Vite + shadcn (b7ClNFsdU)\nhttp://localhost:5173"]
        Mob["mobile (Phase 4)\nReact Native + Expo\niOS / Android"]
    end

    subgraph Backend["api (Express + TypeScript)\nhttp://localhost:4000"]
        Router["Express REST Router\n/api/*"]
        Auth["Bearer JWT Auth\nbcryptjs + jose/jsonwebtoken"]
        Uploads["Multer Upload Handler\n/api/uploads/photos"]
        Static["Static File Server\n/uploads/*"]
    end

    subgraph Storage["SQLite & Disk Storage"]
        DB[("SQLite DB\napi/data/property.sqlite\nWAL + FK ON")]
        Files["Local Image Files\napi/uploads/*"]
    end

    Web -->|"REST JSON + Bearer JWT"| Router
    Mob -->|"REST JSON + Bearer JWT"| Router
    Router --> Auth
    Router --> Uploads
    Router -->|"Prisma 7"| DB
    Uploads --> Files
    Static --> Files
    Web -->|"<img> GET /uploads/*"| Static
    Mob -->|"expo-image GET /uploads/*"| Static
```

### Architectural Decisions
1. **Stateless Bearer JWT Auth (`Authorization: Bearer <token>`):** Chosen over HTTP-only cookies so `app` (`localStorage`/memory) and `mobile` (`expo-secure-store`) share an identical authentication protocol without cross-origin cookie headaches or CSRF complexity.
2. **SQLite with Prisma 7 (`@prisma/adapter-better-sqlite3` + `better-sqlite3`):** Zero external database service needed during local development, transactional ACID guarantees, Prisma 7 `prisma.config.ts` + `prisma/schema.prisma` (`provider = "prisma-client"`), versioned SQL migrations, and full compile-time type safety.
3. **Local Multipart Photo Storage + Static Serving:** User-uploaded property images are saved to `api/uploads/` and served at `/uploads/<filename>`. Seeded sample listings use verified high-resolution Unsplash photography URLs (with optional local caching in `/uploads/seed/`).
4. **URL-Driven Search State on Web:** Every search filter (`city`, `township`, `listingType`, `propertyType`, `minPrice`, `maxPrice`, `bedrooms`, `sort`, `page`, `q`) is synchronized to URL query parameters so filtered search views are shareable, bookmarkable, and back-button friendly.

---

## 4. Design System & `shadcn` Preset (`b7ClNFsdU`)

The web repository (`app`) uses **`shadcn/ui`** configured with preset **`b7ClNFsdU`** (`https://ui.shadcn.com/create?preset=b7ClNFsdU`).

### Initialization Command (for Phase 2)
```bash
npx shadcn@latest init --preset b7ClNFsdU --template vite
```

### Decoded Preset Configuration
Inspected directly via `npx shadcn@latest preset decode b7ClNFsdU`:

| Token / Setting | Value | Implementation Rule |
| :--- | :--- | :--- |
| **Preset Code** | `b7ClNFsdU` | Official shadcn preset URL: `https://ui.shadcn.com/create?preset=b7ClNFsdU` |
| **Preset Version** | `b` | Base UI / modern shadcn CLI v4 structure |
| **Style** | `luma` | Use `luma` component variants & spacing |
| **Base Color** | `mist` | Cool slate-mist surfaces, subtle borders, crisp light-mode readability |
| **Theme / Accent** | `emerald` | Primary brand actions, active filters, "For Sale" / CTA accents |
| **Chart Color** | `mist` | Neutral mist palette for any analytics/price-summary visuals |
| **Icon Library** | `phosphor` | Use **`@phosphor-icons/react`** exclusively in `app`; **do NOT install or mix `lucide-react`** |
| **Font** | `inter` | Load `Inter` (`fontHeading`: `inherit`) across headings and body copy |
| **Radius** | `default` | Standard preset border radius tokens |
| **Menu Accent / Color** | `subtle` / `default` | Subtle navigation/dropdown hover and active states |

### Mobile Visual Alignment (Phase 4)
When implementing `mobile`, mirror the `b7ClNFsdU` visual language:
- **Primary Brand Accent:** Emerald (`#059669` / `#10B981` equivalent from shadcn `emerald` scale)
- **Surfaces & Neutrals:** Mist slate-gray backgrounds, white cards, hairline borders
- **Typography:** `Inter` via `@expo-google-fonts/inter`
- **Icons:** `phosphor-react-native` for icon parity with web

---

## 5. Domain Model & Business Rules

### 5.1 Supported Locations (Cities & Townships)

Locations are strictly scoped to three cities/regions with curated Myanmar townships:

| City Key | Display Name | Supported Townships |
| :--- | :--- | :--- |
| `yangon` | **Yangon** | Bahan, Yankin, Kamayut, Sanchaung, Hlaing, Mayangone, Dagon, Lanmadaw, Pazundaung, Thingangyun, South Okkalapa, Thanlyin (Star City), Hlaingthaya (Pun Hlaing) |
| `mandalay` | **Mandalay** | Chanayethazan, Chanmyathazi, Maha Aungmyay, Aungmyaythazan, Pyigyidagun, Amarapura, Patheingyi |
| `bago` | **Bago** | Bago Township, Pyay, Taungoo, Nyaunglebin, Waw, Thanatpin, Daik-U |

- The API exposes `GET /api/locations` as the canonical source for city slugs, display labels, township lists, and active listing counts per city.
- `city` is validated against `'yangon' | 'mandalay' | 'bago'`.
- `township` must belong to the chosen `city`.

### 5.2 Buy / Sell / Rent Transaction Model
- **Database enum (`listing_type`):** `'sale' | 'rent'`
- **Public Discovery UX:**
  - **Buy** tab/route queries `listingType=sale`
  - **Rent** tab/route queries `listingType=rent`
- **Seller / Landlord UX:**
  - **Sell / Post Listing** CTA routes authenticated users to `/listings/new`, where they choose whether they are posting a property **For Sale** (`sale`) or **For Rent** (`rent`).
- **Open Publishing Policy:** **Any registered user account** can immediately create, edit, mark as sold/rented, or delete their own listings. No admin moderation gate is required for MVP.

### 5.3 Property Types, Statuses & Furnishing
- **Property Types (`property_type`):**
  - `condo` — Condominium (high-rise with facilities/lift)
  - `apartment` — Walk-up or standard apartment / flat
  - `house` — Detached house, villa, townhouse, or RC residence
  - `land` — Residential, commercial, or garden land plot (`bedrooms` / `bathrooms` optional / `0`)
  - `commercial` — Shophouse, office floor, showroom, or warehouse
- **Listing Status (`status`):**
  - `active` — Visible in public search and featured sections
  - `sold` — Owner marked as sold (visible in owner's dashboard; hidden from default public active search)
  - `rented` — Owner marked as rented (visible in owner's dashboard; hidden from default public active search)
  - `archived` — Soft-hidden by owner
- **Furnishing (`furnishing`):**
  - `unfurnished`
  - `partially_furnished`
  - `fully_furnished`

### 5.4 Pricing Convention (MMK & Lakhs)
Myanmar real estate is universally quoted in **Lakhs MMK** (`1 Lakh = 100,000 MMK`).
- **Canonical Storage (`price_mmk`):** Stored as a 64-bit SQLite `INTEGER` in exact Myanmar Kyat (e.g., `350,000,000` MMK). SQLite integers support up to $2^{63}-1$ and JavaScript `number` is exact up to $9 \times 10^{15}$, well above any property price.
- **Rent Period (`rent_period`):** `'month' | 'year' | null`. Defaults to `'month'` when `listing_type === 'rent'`, and must be `null` when `listing_type === 'sale'`.
- **UI Display & Input Helper:**
  - Forms accept price in **Lakhs** (with live MMK preview, e.g. `3,500 Lakhs = 350,000,000 MMK`) and convert `lakhs * 100_000` before sending `priceMmk` to the API (or accept `priceMmk` directly).
  - Listing cards display formatted Lakhs prominently (e.g., `3,500 Lakhs` or `18 Lakhs / mo`) with optional exact MMK subtitle on the detail page.
  - Filter query params `minPrice` and `maxPrice` operate in `priceMmk` so SQL range queries are direct indexed integer comparisons.

### 5.5 Amenities Taxonomy
Stored in `listings.amenities_json` as a JSON array of canonical slugs:

| Slug | Display Label | Slug | Display Label |
| :--- | :--- | :--- | :--- |
| `lift` | Lift / Elevator | `gym` | Fitness Gym |
| `backup_generator` | Backup Generator | `solar_inverter` | Solar / Inverter |
| `security_24_7` | 24/7 Security | `water_heater` | Water Heater |
| `car_parking` | Car Parking | `garden` | Private Garden |
| `air_conditioning` | Air Conditioning | `balcony` | Balcony |
| `swimming_pool` | Swimming Pool | `fiber_internet` | Fiber Internet |

---

## 6. Database Schema (`api` — SQLite + Prisma 7)

SQLite database file location: `api/data/property.sqlite` (`DATABASE_URL="file:./data/property.sqlite"` configured in `api/prisma.config.ts` with `@prisma/adapter-better-sqlite3` and `api/prisma/schema.prisma` using `provider = "prisma-client"`).  
Required connection pragmas on startup:
```sql
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
```

### Entity-Relationship Diagram

```mermaid
erDiagram
    users ||--o{ listings : "owns"
    users ||--o{ favorites : "saves"
    users ||--o{ inquiries : "sends (optional)"
    listings ||--|{ listing_photos : "has"
    listings ||--o{ favorites : "bookmarked in"
    listings ||--o{ inquiries : "receives"

    users {
        text id PK
        text name
        text email UK
        text password_hash
        text phone
        text avatar_url
        text bio
        text created_at
        text updated_at
    }

    listings {
        text id PK
        text slug UK
        text user_id FK
        text title
        text description
        text listing_type
        text property_type
        text status
        integer price_mmk
        text rent_period
        text city
        text township
        text address
        real latitude
        real longitude
        integer bedrooms
        integer bathrooms
        integer area_sqft
        integer floor_level
        text furnishing
        text amenities_json
        text contact_name
        text contact_phone
        integer featured
        integer views_count
        text created_at
        text updated_at
    }

    listing_photos {
        text id PK
        text listing_id FK
        text url
        text caption
        integer sort_order
        integer is_cover
        text created_at
    }

    favorites {
        text user_id PK,FK
        text listing_id PK,FK
        text created_at
    }

    inquiries {
        text id PK
        text listing_id FK
        text sender_user_id FK
        text sender_name
        text sender_phone
        text sender_email
        text message
        text created_at
    }
```

### Table Definitions (SQL Reference)

#### 1. `users`
```sql
CREATE TABLE users (
  id            TEXT PRIMARY KEY,              -- UUID v4
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,          -- Stored lowercased
  password_hash TEXT NOT NULL,                 -- bcryptjs hash (cost 10)
  phone         TEXT NOT NULL,                 -- e.g. "+95 9 777 123 456"
  avatar_url    TEXT,
  bio           TEXT,
  created_at    TEXT NOT NULL,                 -- ISO-8601 UTC timestamp
  updated_at    TEXT NOT NULL                  -- ISO-8601 UTC timestamp
);
```

#### 2. `listings`
```sql
CREATE TABLE listings (
  id             TEXT PRIMARY KEY,             -- UUID v4
  slug           TEXT NOT NULL UNIQUE,         -- e.g. "modern-3br-condo-in-bahan-a8f3k2"
  user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title          TEXT NOT NULL,
  description    TEXT NOT NULL,
  listing_type   TEXT NOT NULL CHECK (listing_type IN ('sale', 'rent')),
  property_type  TEXT NOT NULL CHECK (property_type IN ('condo', 'apartment', 'house', 'land', 'commercial')),
  status         TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'sold', 'rented', 'archived')),
  price_mmk      INTEGER NOT NULL CHECK (price_mmk > 0),
  rent_period    TEXT CHECK (rent_period IN ('month', 'year') OR rent_period IS NULL),
  city           TEXT NOT NULL CHECK (city IN ('yangon', 'mandalay', 'bago')),
  township       TEXT NOT NULL,
  address        TEXT NOT NULL,
  latitude       REAL,
  longitude      REAL,
  bedrooms       INTEGER NOT NULL DEFAULT 0 CHECK (bedrooms >= 0),
  bathrooms      INTEGER NOT NULL DEFAULT 0 CHECK (bathrooms >= 0),
  area_sqft      INTEGER NOT NULL CHECK (area_sqft > 0),
  floor_level    INTEGER,                      -- NULL for land/houses where N/A
  furnishing     TEXT NOT NULL DEFAULT 'unfurnished' CHECK (furnishing IN ('unfurnished', 'partially_furnished', 'fully_furnished')),
  amenities_json TEXT NOT NULL DEFAULT '[]',   -- JSON string array of amenity slugs
  contact_name   TEXT NOT NULL,
  contact_phone  TEXT NOT NULL,
  featured       INTEGER NOT NULL DEFAULT 0 CHECK (featured IN (0, 1)),
  views_count    INTEGER NOT NULL DEFAULT 0,
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL
);

CREATE INDEX idx_listings_search
  ON listings (status, listing_type, city, township, property_type);

CREATE INDEX idx_listings_price
  ON listings (status, listing_type, price_mmk);

CREATE INDEX idx_listings_created
  ON listings (status, created_at DESC);

CREATE INDEX idx_listings_user
  ON listings (user_id, created_at DESC);
```

#### 3. `listing_photos`
```sql
CREATE TABLE listing_photos (
  id          TEXT PRIMARY KEY,                -- UUID v4
  listing_id  TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  url         TEXT NOT NULL,                   -- Full URL or /uploads/<filename>
  caption     TEXT,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  is_cover    INTEGER NOT NULL DEFAULT 0 CHECK (is_cover IN (0, 1)),
  created_at  TEXT NOT NULL
);

CREATE INDEX idx_listing_photos_order
  ON listing_photos (listing_id, sort_order ASC);
```

#### 4. `favorites`
```sql
CREATE TABLE favorites (
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  listing_id  TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  created_at  TEXT NOT NULL,
  PRIMARY KEY (user_id, listing_id)
);
```

#### 5. `inquiries`
```sql
CREATE TABLE inquiries (
  id             TEXT PRIMARY KEY,             -- UUID v4
  listing_id     TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  sender_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  sender_name    TEXT NOT NULL,
  sender_phone   TEXT NOT NULL,
  sender_email   TEXT,
  message        TEXT NOT NULL,
  created_at     TEXT NOT NULL
);

CREATE INDEX idx_inquiries_listing
  ON inquiries (listing_id, created_at DESC);
```

---

## 7. REST API Contract (`api`)

- **Base URL (Dev):** `http://localhost:4000`
- **Content-Type:** `application/json` (except `POST /api/uploads/photos` which uses `multipart/form-data`)
- **Authentication Header:** `Authorization: Bearer <jwt>`
- **CORS:** Allow configurable origins (`CORS_ORIGIN`, defaulting to `http://localhost:5173` for `app`, plus Expo dev URLs for `mobile`).

### 7.1 Standard Error Envelope
All `4xx` and `5xx` responses return a consistent JSON envelope:
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid listing input",
    "details": {
      "priceMmk": ["Price must be greater than 0"],
      "township": ["Township is not valid for city 'yangon'"]
    }
  }
}
```

Standard error codes: `VALIDATION_ERROR` (`400`), `UNAUTHORIZED` (`401`), `FORBIDDEN` (`403`), `NOT_FOUND` (`404`), `CONFLICT` (`409`), `PAYLOAD_TOO_LARGE` (`413`), `INTERNAL_ERROR` (`500`).

### 7.2 Endpoints Overview

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Health check & DB connectivity check |
| `GET` | `/api/locations` | Public | Cities (`yangon`, `mandalay`, `bago`), townships, and active listing counts |
| `POST` | `/api/auth/register` | Public | Create user account and return `{ user, token }` |
| `POST` | `/api/auth/login` | Public | Authenticate user and return `{ user, token }` |
| `GET` | `/api/auth/me` | Required | Get authenticated user profile |
| `PATCH` | `/api/auth/me` | Required | Update authenticated user's name, phone, avatarUrl, bio |
| `GET` | `/api/listings` | Public (opt. auth) | Search, filter, sort, and paginate active listings |
| `GET` | `/api/listings/:idOrSlug` | Public (opt. auth) | Fetch single listing details, photos, seller info & similar listings |
| `GET` | `/api/me/listings` | Required | List all listings owned by current user (all statuses) |
| `POST` | `/api/listings` | Required | Create a new property listing (`sale` or `rent`) |
| `PATCH` | `/api/listings/:id` | Required (Owner) | Update listing fields, status, or photos |
| `DELETE` | `/api/listings/:id` | Required (Owner) | Delete listing owned by current user |
| `POST` | `/api/uploads/photos` | Required | Upload up to 10 image files (`multipart/form-data`, field `photos`) |
| `GET` | `/api/me/favorites` | Required | Get current user's saved listings |
| `POST` | `/api/listings/:id/favorite` | Required | Bookmark a listing |
| `DELETE` | `/api/listings/:id/favorite` | Required | Remove bookmark from a listing |
| `POST` | `/api/listings/:id/inquiries` | Public / Opt. Auth | Send an inquiry message to the listing owner |
| `GET` | `/api/me/inquiries` | Required | List inquiries received on the current user's listings |
| `GET` | `/uploads/:filename` | Public | Static uploaded property images |

### 7.3 Detailed Endpoint Contracts

#### `GET /api/locations`
Returns city metadata, available townships, and active listing counts for Buy & Rent:
```json
{
  "locations": [
    {
      "slug": "yangon",
      "name": "Yangon",
      "townships": ["Bahan", "Yankin", "Kamayut", "..."],
      "activeCount": 8,
      "saleCount": 5,
      "rentCount": 3
    }
  ]
}
```

#### `POST /api/auth/register` & `POST /api/auth/login`
- **Register Request:** `{ "name": "Kyaw Zin", "email": "kyaw@example.mm", "password": "Password123!", "phone": "+95 9 777 123 456" }`
- **Login Request:** `{ "email": "demo@shwehome.mm", "password": "Password123!" }`
- **Response (`201` / `200`):**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": "uuid",
    "name": "Kyaw Zin",
    "email": "kyaw@example.mm",
    "phone": "+95 9 777 123 456",
    "avatarUrl": null,
    "bio": null,
    "createdAt": "2026-12-01T10:00:00.000Z"
  }
}
```
*(Never return `passwordHash` in any response.)*

#### `GET /api/listings` (Public Search & Filter)
Query parameters (all optional):
- `q` — Case-insensitive keyword search matching `title`, `description`, `township`, and `address`
- `listingType` — `'sale' | 'rent'`
- `city` — `'yangon' | 'mandalay' | 'bago'`
- `township` — Exact township name (e.g. `Bahan`)
- `propertyType` — `'condo' | 'apartment' | 'house' | 'land' | 'commercial'` (also supports comma-separated values)
- `minPrice` / `maxPrice` — Integer bounds in `price_mmk`
- `minBedrooms` / `minBathrooms` — Minimum integer count (`1`, `2`, `3`, `4+`)
- `minArea` / `maxArea` — Area range in `area_sqft`
- `furnishing` — `'unfurnished' | 'partially_furnished' | 'fully_furnished'`
- `featured` — `'true'` to return featured listings
- `sort` — `'newest'` (default) | `'price_asc'` | `'price_desc'` | `'area_desc'`
- `page` — Page number (default `1`)
- `limit` — Page size (default `12`, max `48`)

**Response (`200`):**
```json
{
  "data": [
    {
      "id": "uuid",
      "slug": "luxury-3br-condo-bahan-golden-valley-a1b2c3",
      "title": "Modern 3BR Condo in Golden Valley, Bahan",
      "listingType": "sale",
      "propertyType": "condo",
      "status": "active",
      "priceMmk": 450000000,
      "rentPeriod": null,
      "city": "yangon",
      "township": "Bahan",
      "address": "Golden Valley Road, Bahan Township",
      "bedrooms": 3,
      "bathrooms": 3,
      "areaSqft": 1850,
      "furnishing": "fully_furnished",
      "featured": true,
      "coverPhotoUrl": "https://images.unsplash.com/...",
      "photoCount": 4,
      "isFavorited": false,
      "createdAt": "2026-12-01T08:00:00.000Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 12,
    "total": 18,
    "totalPages": 2
  }
}
```

#### `GET /api/listings/:idOrSlug`
- Increments `views_count` atomically (`views_count = views_count + 1`).
- Returns full listing object including `description`, `floorLevel`, `amenities` (parsed array), `photos` (ordered by `sortOrder`), `owner` (`{ id, name, avatarUrl, bio }`), `contactName`, `contactPhone`, `isFavorited`, and `similarListings` (up to 4 active listings in the same `city` and `listingType`).

#### `POST /api/listings` & `PATCH /api/listings/:id`
- **Request Body:**
  - `title` (min 8 chars, max 120)
  - `description` (min 20 chars, max 5000)
  - `listingType` (`'sale' | 'rent'`)
  - `propertyType` (`'condo' | 'apartment' | 'house' | 'land' | 'commercial'`)
  - `priceMmk` (positive integer)
  - `rentPeriod` (`'month' | 'year' | null` — validated against `listingType`)
  - `city` (`'yangon' | 'mandalay' | 'bago'`)
  - `township` (must exist in `city`'s township list)
  - `address` (min 5 chars)
  - `bedrooms` (integer `>= 0`), `bathrooms` (integer `>= 0`), `areaSqft` (integer `> 0`), `floorLevel` (nullable integer)
  - `furnishing` (`'unfurnished' | 'partially_furnished' | 'fully_furnished'`)
  - `amenities` (array of valid amenity slugs)
  - `contactName`, `contactPhone`
  - `photos`: array of `{ url: string, caption?: string, isCover?: boolean }` (**1 to 10 photos required**)
  - (`PATCH` only) `status`: `'active' | 'sold' | 'rented' | 'archived'`
- **Authorization rule for `PATCH` and `DELETE`:** Verify `listing.userId === req.user.id`; return `403 FORBIDDEN` otherwise.

#### `POST /api/uploads/photos`
- Uses `multer` memory/disk filter accepting only `image/jpeg`, `image/png`, `image/webp`.
- Max file size: **5 MB** per file; max **10 files** per request.
- Generates collision-safe filenames (`<uuid>.<ext>`) saved to `api/uploads/`.
- Returns `{ "urls": ["/uploads/<uuid>.webp", ...] }`.
- Frontend note: `app` / `mobile` resolves relative `/uploads/...` URLs against `VITE_API_URL` / `EXPO_PUBLIC_API_URL`.

---

## 8. Web Application Specification (`app` — Phase 2 & 3)

### 8.1 Tech Stack (`app`)
- **Framework:** React 19 + TypeScript (`strict: true`) + Vite
- **UI & Design System:** Tailwind CSS + `shadcn/ui` (`npx shadcn@latest init --preset b7ClNFsdU --template vite`) + `@phosphor-icons/react`
- **Routing:** `react-router-dom` (v7)
- **Server State & Caching:** `@tanstack/react-query`
- **Forms & Validation:** `react-hook-form` + `@hookform/resolvers` + `zod`
- **Notifications:** `sonner` (via shadcn Sonner)

### 8.2 Web Routes & Pages

| Route | Access | Purpose |
| :--- | :--- | :--- |
| `/` | Public | **Home:** Hero search bar (Buy/Rent tabs, City, Property Type, Keyword), Explore Yangon/Mandalay/Bago cards with live counts, Featured For Sale, Featured For Rent, "Post Your Property" CTA |
| `/listings` | Public | **Public Search & Filter:** URL-synced sidebar/drawer filters + instant results grid + sorting + pagination |
| `/buy` | Public | Convenience route rendering `/listings` pre-filtered to `listingType=sale` |
| `/rent` | Public | Convenience route rendering `/listings` pre-filtered to `listingType=rent` |
| `/listings/:slug` | Public | **Property Detail:** Photo gallery + lightbox modal, Lakhs & MMK pricing, key specs, amenities badges, location details, Inquiry form, Save/Favorite toggle, Owner quick-actions, Similar Properties |
| `/login` | Public (Guest) | **Sign In:** Email/password login + quick "Use Demo Account" button (`demo@shwehome.mm`) |
| `/register` | Public (Guest) | **Create Account:** Name, email, phone, password registration |
| `/listings/new` | Protected | **Post a Listing:** Full multi-section form with Sale/Rent toggle, cascading City → Township select, Lakhs calculator, specs/amenities, multi-photo upload + drag/reorder/cover selection + image URL option |
| `/listings/:id/edit` | Protected (Owner) | **Edit Listing:** Pre-filled editor + status switcher (`active`, `sold`, `rented`, `archived`) |
| `/dashboard` | Protected | **Account Portal:** Tabs for **My Listings** (`listings`), **Saved Homes** (`favorites`), **Inquiries Received** (`inquiries`), and **Profile Settings** (`profile`) |

### 8.3 Key UX & Component Details
- **Navbar:** Brand logo (`ShweHome`), **Buy**, **Rent**, **Yangon / Mandalay / Bago** quick links, **Post Property** button (emerald primary), and Auth state (Sign In / Register when logged out; User menu with Dashboard & Sign Out when logged in).
- **Property Card (`ListingCard`):**
  - 16:10 cover photo with `object-cover`, badge overlay (`For Sale` in emerald / `For Rent` in slate-dark, plus `Featured` pill if featured), photo count badge, and Favorite heart button.
  - Formatted Lakhs price (e.g., `4,500 Lakhs` or `18 Lakhs/mo`), title (line-clamped to 1–2 lines), `Township, City`, and compact spec strip (`3 Beds · 3 Baths · 1,850 sqft`).
- **Search Filter Panel (`SearchFilters`):**
  - Transaction Type segmented control (`All` | `Buy` | `Rent`)
  - City selector (`All Cities` | `Yangon` | `Mandalay` | `Bago`)
  - Cascading Township dropdown (enabled/populated dynamically from the selected city)
  - Property Type multi-select / chips (`Condo`, `Apartment`, `House`, `Land`, `Commercial`)
  - Price Range in **Lakhs MMK** with quick presets (e.g., Sale: `< 1,500L`, `1,500L–5,000L`, `5,000L+`; Rent: `< 10L`, `10L–25L`, `25L+`) + custom Min/Max inputs
  - Minimum Bedrooms (`Any`, `1+`, `2+`, `3+`, `4+`), Bathrooms (`Any`, `1+`, `2+`, `3+`), Furnishing, and "Clear All Filters" button
  - Mobile-friendly filter Sheet/Drawer on `< md` viewports.

---

## 9. Mobile Application Specification (`mobile` — Phase 4: Later)

Implemented after the web portal (`api` + `app`) is complete and verified.

### 9.1 Tech Stack (`mobile`)
- **Framework:** React Native + Expo (Managed Workflow) + TypeScript
- **Navigation:** `expo-router` (file-based routing with Tabs + Stack)
- **Data Fetching:** `@tanstack/react-query`
- **Auth Persistence:** `expo-secure-store` (stores JWT securely on device)
- **Media:** `expo-image` (disk/memory caching for property galleries) & `expo-image-picker` (camera/library photo selection for posting listings)
- **Icons:** `phosphor-react-native`

### 9.2 Route Map (`mobile/app/`)
- `(tabs)/index.tsx` — Explore (Hero search, City cards for Yangon/Mandalay/Bago, Featured listings)
- `(tabs)/search.tsx` — Filterable Search list with bottom-sheet filters
- `(tabs)/post.tsx` — Post Listing flow (redirects to login prompt if unauthenticated)
- `(tabs)/saved.tsx` — Saved/Favorited properties
- `(tabs)/profile.tsx` — My Listings, Inquiries Received, Profile & Sign Out
- `listing/[slug].tsx` — Property Detail with swipeable photo carousel, one-tap Call (`tel:`) & Inquiry form
- `listing/edit/[id].tsx` — Edit Listing & status update
- `(auth)/login.tsx` & `(auth)/register.tsx` — Auth modals

### 9.3 Mobile Networking Considerations
- Configure `EXPO_PUBLIC_API_URL` per environment:
  - iOS Simulator: `http://localhost:4000`
  - Android Emulator: `http://10.0.2.2:4000`
  - Physical Device on LAN: `http://<host-lan-ip>:4000` (API binds to `0.0.0.0` in dev)

---

## 10. Sample Data & Proper Photos Strategy (`api` Seed Script)

The `api` repository will provide a deterministic, idempotent seed command: `npm run db:seed` (and `npm run db:reset` to wipe & re-seed cleanly).

### 10.1 Sample Users (5 Accounts)
All seeded accounts share the documented dev password `Password123!` (hashed with `bcryptjs`):

| Name | Email | Role Persona | City Base |
| :--- | :--- | :--- | :--- |
| **Aung Min** (Demo User) | `demo@shwehome.mm` | Homeowner & Landlord (primary demo login) | Yangon |
| **Su Myat Noe** | `sumyat@shwehome.mm` | Property Agent | Yangon |
| **Ko Htet** | `kohtet@shwehome.mm` | Residential Owner | Mandalay |
| **Daw Khin Mar** | `khinmar@shwehome.mm` | Commercial & Land Owner | Mandalay |
| **Zayar Linn** | `zayar@shwehome.mm` | Developer / Landlord | Bago |

### 10.2 Sample Listings Matrix (18 Properties Across 3 Cities)
Each city has a balanced mix of **Sale** (`sale`) and **Rent** (`rent`) across **Condo, Apartment, House, Land, and Commercial**:

#### Yangon (8 Listings)
1. **Modern 3BR Condo in Golden Valley, Bahan** — `sale` | `condo` | `4,800 Lakhs` (`480,000,000 MMK`) | 3 BR, 3 BA, 1,850 sqft | Featured
2. **Executive 2BR Residence at Yankin Center** — `rent` | `condo` | `22 Lakhs / mo` | 2 BR, 2 BA, 1,250 sqft | Featured
3. **2-Storey Luxury Villa in Pun Hlaing Estate, Hlaingthaya** — `sale` | `house` | `12,500 Lakhs` | 4 BR, 5 BA, 4,200 sqft | Featured
4. **Bright 2BR Corner Apartment in Sanchaung** — `rent` | `apartment` | `8.5 Lakhs / mo` | 2 BR, 1 BA, 950 sqft
5. **Spacious 3BR Family House near Inya Lake, Kamayut** — `rent` | `house` | `35 Lakhs / mo` | 3 BR, 4 BA, 2,800 sqft
6. **Prime Retail Shophouse on Pyay Road, Mayangone** — `sale` | `commercial` | `9,200 Lakhs` | 0 BR, 3 BA, 3,100 sqft
7. **2BR Garden-View Condo in Star City, Thanlyin** — `sale` | `condo` | `2,300 Lakhs` | 2 BR, 2 BA, 1,150 sqft
8. **Residential Freehold Corner Plot in South Okkalapa** — `sale` | `land` | `4,200 Lakhs` | 0 BR, 0 BA, 2,400 sqft

#### Mandalay (5 Listings)
9. **Contemporary 4BR RC House near 73rd Street, Chanayethazan** — `sale` | `house` | `6,800 Lakhs` | 4 BR, 4 BA, 3,200 sqft | Featured
10. **Fully Furnished 2BR Serviced Apartment in Chanmyathazi** — `rent` | `apartment` | `12 Lakhs / mo` | 2 BR, 2 BA, 1,100 sqft | Featured
11. **High-Visibility Commercial Showroom in Maha Aungmyay** — `rent` | `commercial` | `28 Lakhs / mo` | 0 BR, 2 BA, 2,600 sqft
12. **3BR Penthouse Condo with Mandalay Hill View, Aungmyaythazan** — `sale` | `condo` | `3,900 Lakhs` | 3 BR, 3 BA, 1,750 sqft
13. **Expansive Development Land Plot in Amarapura** — `sale` | `land` | `3,100 Lakhs` | 0 BR, 0 BA, 6,000 sqft

#### Bago (5 Listings)
14. **Newly Built 3BR Detached House in Bago Township** — `sale` | `house` | `2,600 Lakhs` | 3 BR, 3 BA, 2,200 sqft | Featured
15. **Cozy 2BR Upper-Floor Apartment near Shwemawdaw, Bago Township** — `rent` | `apartment` | `5.5 Lakhs / mo` | 2 BR, 1 BA, 900 sqft
16. **Main-Road Commercial Office & Shopfront in Pyay** — `rent` | `commercial` | `14 Lakhs / mo` | 0 BR, 2 BA, 1,800 sqft | Featured
17. **Quiet 3BR Garden Home in Taungoo** — `sale` | `house` | `1,950 Lakhs` | 3 BR, 2 BA, 2,000 sqft
18. **Cleared Highway-Access Land Lot in Nyaunglebin** — `sale` | `land` | `1,200 Lakhs` | 0 BR, 0 BA, 5,400 sqft

### 10.3 Proper Photos Requirements
- **Minimum Photos per Listing:** Every seeded listing includes **3 to 5 curated, high-resolution photos** (`sort_order` 0..4, with photo `0` marked `is_cover = 1`).
- **Contextual Visual Matching:** Photos must match the listing's `property_type` and room composition:
  - **House / Villa:** Architectural exterior + living room + kitchen + bedroom + garden/patio
  - **Condo / Apartment:** Modern building exterior/balcony + furnished living room + bedroom + bathroom/kitchen
  - **Commercial:** Glass storefront / modern office workspace / showroom interior
  - **Land:** Scenic cleared green plot / suburban parcel / tree-lined boundary view
- **Verified URL Standard:**
  - Use permanent, direct Unsplash image URLs (`https://images.unsplash.com/photo-<id>?auto=format&fit=crop&w=1200&q=80`).
  - **Prohibited:** Do **not** use deprecated `source.unsplash.com`, randomized `picsum.photos`, broken hotlinks, or generic SVG placeholders.
  - **Seed Verification Gate:** During Phase 1 implementation, run an automated check verifying that every seeded photo URL returns `HTTP 200` with an `image/*` content-type (with optional download to `api/uploads/seed/` if local offline fallback is desired).

---

## 11. Environment Variables Reference

### `api/.env`
```env
PORT=4000
HOST=0.0.0.0
DATABASE_URL="file:./data/property.sqlite"
JWT_SECRET=replace-with-strong-dev-secret-min-32-chars
JWT_EXPIRES_IN=7d
CORS_ORIGIN=http://localhost:5173
PUBLIC_BASE_URL=http://localhost:4000
```

### `app/.env`
```env
VITE_API_URL=http://localhost:4000
```

### `mobile/.env` (Phase 4)
```env
EXPO_PUBLIC_API_URL=http://localhost:4000
```

---

## 12. Phased Delivery Roadmap & Verification Checklists

### Phase 1 — Backend Repository (`api`)
- [x] Initialize standalone Git repo in `api/` with TypeScript (`strict: true`), Express, Prisma 7 (`@prisma/client`, `@prisma/adapter-better-sqlite3`, `better-sqlite3`), `zod`, `bcryptjs`, `jsonwebtoken`/`jose`, `multer`, `cors`.
- [x] Implement SQLite schema (`users`, `listings`, `listing_photos`, `favorites`, `inquiries`) + migrations.
- [x] Implement Auth endpoints (`/api/auth/register`, `/api/auth/login`, `/api/auth/me`) with Bearer JWT.
- [x] Implement Public Location & Search endpoints (`/api/locations`, `/api/listings`, `/api/listings/:idOrSlug`).
- [x] Implement Listing CRUD + Photo Uploads (`/api/listings`, `/api/uploads/photos`, `/api/me/listings`) with strict owner checks.
- [x] Implement Favorites & Inquiries endpoints.
- [x] Implement `npm run db:seed` with 5 users, 18 Yangon/Mandalay/Bago listings, and 3–5 verified property photos per listing.
- [x] Verify all endpoints via automated integration tests (`vitest` + `supertest`) and confirm every seed photo URL resolves cleanly.

### Phase 2 — Web Public Experience (`app` with `shadcn --preset b7ClNFsdU`)
- [x] Initialize standalone Git repo in `app/` using Vite + React + TypeScript.
- [x] Run `npx shadcn@latest init --preset b7ClNFsdU --template vite` and verify `@phosphor-icons/react`, `Inter` font, `mist`/`emerald`/`luma` CSS tokens.
- [x] Build layout shell (Navbar, Footer, Toast notifications, API client, Auth Context).
- [x] Build Home page (`/`) with Hero Search, Yangon/Mandalay/Bago explorer cards, Featured Sale & Featured Rent sections.
- [x] Build Search & Filter page (`/listings`, `/buy`, `/rent`) with URL-synced filters, cascading City → Township selector, Lakhs range filters, pagination, and empty states.
- [x] Build Listing Detail page (`/listings/:slug`) with photo gallery/lightbox, Lakhs + MMK breakdown, amenities, inquiry form, and similar listings.

### Phase 3 — Web Account Portal & Listing Publishing (`app`)
- [x] Build `/login` and `/register` pages (including one-click Demo User autofill).
- [x] Build `/listings/new` and `/listings/:id/edit` with image upload (`POST /api/uploads/photos`), cover photo picker, Lakhs calculator, and Zod validation.
- [x] Build `/dashboard` (My Listings with status toggles `active`/`sold`/`rented`, Saved Favorites, Received Inquiries, Profile editing).
- [x] Run end-to-end verification in browser: browse public filters across Yangon/Mandalay/Bago, register/login, upload photos, post a listing, edit status, send inquiry, and verify no console/network errors.

### Phase 4 — Mobile Application (`mobile`)
- [x] Initialize standalone Git repo in `mobile/` using `npx create-expo-app@latest` (Expo SDK 58, Expo Router, React 19, TypeScript strict).
- [x] Implement Expo Router tab & stack navigation, `expo-secure-store` JWT persistence (with web `localStorage` fallback), `phosphor-react-native` icons, EN/MY bilingual switching, and Light/Dark/System `emerald`/`mist` theme parity.
- [x] Implement Explore, Search/Filter, Listing Detail carousel & lightbox, Saved Favorites, Profile/My Listings/Inquiries, Auth (with Demo shortcut), and Post/Edit Listing with `expo-image-picker` uploads against `api`.
- [x] Verify `tsc --noEmit`, `npx expo export --platform web`, and full end-to-end flows in mobile viewport (`390×844`) against the live Prisma 7 API.
- [ ] Optional: Verify on physical device via Expo Go / iOS Simulator / Android Emulator.
