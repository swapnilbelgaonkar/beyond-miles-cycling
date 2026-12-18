# Beyond Miles – Pune to Bhutan Cycling Expedition

- `web/` – Next.js expedition portal (leader control centre, team map, route, itinerary, safety/SOS, expenses, milestones, family view, admin). Runs on clearly labelled demo data with a GPS simulator.
  - `npm --prefix web install && npm --prefix web run dev` · tests: `npm --prefix web test`
- `rider_app/` – Flutter rider app, **work in progress**: shared domain logic in Dart with unit tests (`flutter test`); screens not built yet.

All people, phone numbers and records are fictional demo data. The route is an illustrative straight-line corridor, not a verified or safe cycling route. Demo SOS never contacts anyone. Firebase backend is not connected yet.
