# Event Ticket Booking System

## 1. Project Overview

EventHub is a full-stack Event Ticket Booking System built with the MERN stack and Test-Driven Development (TDD). It allows users to register and log in securely with JWT authentication, browse and search upcoming events, book tickets with atomic seat reservation, manage their personal bookings, and enables administrators to create, update, delete events, and manage seat capacity.

## 2. Features

- **User Registration & Login**: Account creation and authentication with bcrypt password hashing and signed JWT Bearer tokens (stored in `localStorage` on the frontend).
- **Event Listing & Search/Filtering**: Browse upcoming events sorted chronologically, and filter by name, venue, category (`concert`, `conference`, `sports`, `theatre`, `other`), date range, and price range.
- **Ticket Booking**: Select ticket quantities up to available capacity with server-side price calculation and atomic seat updates to prevent concurrent overselling.
- **My Bookings & Cancellation**: View personal booking history (`confirmed` / `cancelled`) and cancel eligible bookings before an event starts using MongoDB transactions to restore seats.
- **Admin Event Management**: Create, edit, and delete events, and add seats (`POST /api/events/:id/add-seats`) with capacity invariant checks.
- **Role-Based Access Control (RBAC)**: Backend JWT middleware (`authenticateToken`, `authorizeRoles`) and frontend route guards (`ProtectedRoute`, `AdminRoute`) separating `user` and `admin` capabilities.

## 3. Tech Stack

- **Frontend**: React, Vite, React Router DOM, Axios, Tailwind CSS, shadcn/ui, Lucide React, Sonner
- **Backend**: Node.js, Express.js, Mongoose, bcryptjs, jsonwebtoken, Helmet, CORS, dotenv
- **Database**: MongoDB Atlas
- **Testing**: Jest, Supertest, React Testing Library

## 4. Project Structure

```text
event_ticket_booking_system/
├── backend/
│   ├── api/                # Vercel serverless entry point (index.js)
│   ├── src/
│   │   ├── config/         # Environment loader & cached MongoDB connection
│   │   ├── controllers/    # HTTP request handlers (auth, event, booking)
│   │   ├── middleware/     # JWT auth, role checks, error handling
│   │   ├── models/         # Mongoose schemas (User, Event, Booking)
│   │   ├── routes/         # Express route definitions
│   │   ├── seed/           # Idempotent database seeder
│   │   ├── services/       # Business logic & transactional operations
│   │   ├── app.js          # Express app setup
│   │   └── server.js       # Local HTTP server with graceful shutdown
│   ├── tests/              # Unit and integration test suites
│   ├── .env.example
│   ├── package.json
│   └── vercel.json
├── frontend/
│   ├── src/
│   │   ├── __tests__/      # Frontend Jest + React Testing Library tests
│   │   ├── components/     # Layout, event, admin, and shadcn/ui components
│   │   ├── context/        # AuthContext for JWT session state
│   │   ├── hooks/          # Custom hooks (useDebounce)
│   │   ├── lib/            # Axios client, env helper, className utils
│   │   ├── pages/          # Home, Login, Register, MyBookings, Admin pages
│   │   ├── routes/         # Route config & ProtectedRoute / AdminRoute
│   │   ├── services/       # API service modules
│   │   └── utils/          # Currency and date formatters
│   ├── .env.example
│   └── package.json
└── README.md
```

## 5. Setup and Installation

### 1. Clone the repository

```bash
git clone <your-repository-url>
cd event_ticket_booking_system
```

### 2. Install backend dependencies

```bash
cd backend
npm install
```

### 3. Configure backend `.env`

Create `backend/.env` based on `backend/.env.example`:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/event_ticket_booking?retryWrites=true&w=majority
JWT_SECRET=change-this-to-a-secure-secret
JWT_EXPIRES_IN=1h
CORS_ORIGIN=http://localhost:5173
```

*(Optional)* Seed sample users, upcoming events, and bookings:

```bash
npm run seed
```

### 4. Start the backend

```bash
npm run dev
```

### 5. Install frontend dependencies

In a new terminal from the repository root:

```bash
cd frontend
npm install
```

### 6. Configure frontend `.env`

Create `frontend/.env` based on `frontend/.env.example`:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

### 7. Start the frontend

```bash
npm run dev
```

## 6. Running Tests

### Backend Tests

```bash
cd backend
npm test          # Unit and middleware tests
npm run test:db   # Route integration tests
npm run test:all  # All backend tests
```

### Frontend Tests & Build

```bash
cd frontend
npm test          # Jest + React Testing Library tests
npm run build     # Vite production build
```

### Test Report

| Area | Command | Suites | Tests | Status |
|---|---|---|---|---|
| Backend (All) | `cd backend && npm run test:all` | 17 passed / 17 total | 193 passed / 193 total | Passing |
| Frontend Tests | `cd frontend && npm test` | 6 passed / 6 total | 28 passed / 28 total | Passing |
| Frontend Build | `cd frontend && npm run build` | — | — | Passing (`1.41s`) |

## 7. Screenshots

Add screenshots of the running application to `docs/screenshots/`:

- Events Discovery & Search: `![Events Dashboard](docs/screenshots/events-dashboard.png)` *(placeholder — image not added yet)*
- Login & Registration: `![Login Page](docs/screenshots/login-page.png)` *(placeholder — image not added yet)*
- Ticket Booking Dialog: `![Booking Dialog](docs/screenshots/booking-dialog.png)` *(placeholder — image not added yet)*
- My Bookings & Cancellation: `![My Bookings](docs/screenshots/my-bookings.png)` *(placeholder — image not added yet)*
- Admin Dashboard: `![Admin Dashboard](docs/screenshots/admin-dashboard.png)` *(placeholder — image not added yet)*

## 8. My AI Usage

- **AI Tool Used**: Antigravity (AI coding assistant).
- **How AI Was Used**:
  - **Planning & Architecture**: Used Antigravity to structure the layered Express backend, MongoDB schema boundaries, and staged React SPA architecture.
  - **TDD & Testing**: Used Antigravity to draft unit and integration test suites (RED) before writing model, service, controller, middleware, seeder, and frontend component implementations (GREEN), followed by targeted cleanup (REFACTOR).
  - **Implementation & Debugging**: Used Antigravity to implement atomic seat updates, transactional booking cancellation, Vercel serverless connection caching, and shadcn/ui frontend flows, as well as to diagnose Jest/jsdom and React `act(...)` test issues.
- **Manual Review & Decision-Making**:
  - I reviewed every generated file, enforced design constraints (such as MongoDB Atlas-only configuration, locking down registration to `role: 'user'`, server-side price calculation, and transactional cancellations), verified all test runs before approving each TDD stage commit, and kept all secrets out of version control.
- **Reflection**:
  - Using AI within a strict Red-Green-Refactor workflow accelerated boilerplate, edge-case test coverage, and UI scaffolding while keeping changes modular and reviewable. Manual verification of security boundaries, MongoDB update invariants, and test outputs remained essential to ensure correctness.

## 9. Deployment

- **Frontend (Vercel)**: https://event-ticket-booking-system-black.vercel.app/
- **Backend (Vercel Serverless)**: https://event-ticket-booking-system-backend.vercel.app/api
