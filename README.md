# Task Management SPA - React Frontend

This repository contains the frontend Single Page Application (SPA) for the Task Management Platform, built with React, Vite, and Tailwind CSS.

## 🚀 Key Features
* **Interactive Kanban Board**: Dynamic board columns with immediate status updates.
* **Instant Edit Transitions**: Zero-spinner page transitions when editing tasks by preloading card details and using animated skeleton loaders for late-bound values.
* **Optimistic Batch Operations**: Tick checkboxes and execute mass updates or deletions instantly without blocking loading modals.
* **"Syncing..." Indicator**: Active header badge showing when background jobs are processing and sync callbacks complete.
* **All Teams Filtering**: Scopes and lists tasks across all teams (scoped to role-based visibility), joining multiple Socket.io rooms simultaneously for real-time changes.
* **Interactive Developer Documentation**: Developer sandbox page to read REST routes, parameter specs, request bodies, and run live API tests.

## Requirements
- Node.js v18+
- npm or yarn

## Local Setup Instructions

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-username/task-management-react-frontend.git
   cd task-management-react-frontend
   ```

2. **Install Dependencies**
   ```bash
   npm install
   ```

3. **Environment Setup**
   Create a `.env` file based on the provided configuration:
   ```bash
   cp .env.example .env
   ```
   *Make sure `VITE_LARAVEL_API_URL` and `VITE_NODE_SERVICE_URL` correctly point to your local or live backend services.*

4. **Start the Development Server**
   ```bash
   npm run dev
   ```
   The application will be available at `http://localhost:5173`.

## Test Credentials
You can log in to the application using the following test credentials seeded in the backend:
- **Admin**: `admin@test.com` / `password123`
- **Manager**: `manager@test.com` / `password123`
- **Team Member (John Doe)**: `member1@test.com` / `password123`
- **Team Member (Jane Smith)**: `member2@test.com` / `password123`

## Deployment Strategy
This frontend application is intended to be deployed on **Vercel** or **Render** (as a Static Site). Vercel is highly recommended due to its edge-network caching, zero-config deployment for Vite, and professional delivery speeds.
