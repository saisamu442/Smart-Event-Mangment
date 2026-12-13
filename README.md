# EventEase — Smart Event Management & Venue Booking System

A centralized platform for discovering venues, planning events, checking live slot availability, managing bookings, and estimating costs.

## Project Structure

```text
Smart-Event-Mangment/
├── frontend/               # React.js + Tailwind CSS (Vite)
│   ├── src/
│   │   ├── components/     # Reusable UI components (Navbar, Footer, VenueCard, BillSummary, Toast)
│   │   ├── context/        # Global state & CRUD actions (AppContext)
│   │   ├── data/           # PRD-aligned sample data
│   │   ├── pages/          # Landing, Discovery, VenueDetail, Login, Register, Bookings, Admin
│   │   ├── services/       # REST API endpoint configuration
│   │   └── utils/          # Bill calculation, availability conflict detection, suitability scoring
│   └── package.json
│
└── backend/                # Express.js + MongoDB + Mongoose (Ready for backend implementation)
    ├── controllers/
    ├── middleware/
    ├── models/
    └── routes/
```

## Running the Frontend



sakchaam has built backend also just the database left good job!!

```bash
cd frontend
npm install
npm run dev
```
