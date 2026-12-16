# kofi

A web app for a coffee shop where you can place orders and pick them up in three locations in Berlin.

![kofi homepage](docs/home.png)

## Features

- **Menu:** 13 drinks, pastries and coffee beans with search, category filtering, sorting, size options and nutrition facts.
- **Cart & checkout:** Persistent cart, location and pickup time choice, stock checking and Stripe checkout.
- **Email receipts:** Pickup confirmation emails sent through Resend after payment.
- **Locations map:** Interactive Leaflet map with opening hours and OpenStreetMap for directions.
- **Accounts & reviews:** Cookie based login, profile and password updates, order history and item reviews.
- **Admin dashboard:** Sales charts, item management, order status updates and review moderation.
- **Newsletter:** Footer email signup saved to MongoDB.

![kofi admin dashboard](docs/admin.png)

## Tech Stack

| Layer        | Tools                                                               |
| :----------- | :------------------------------------------------------------------ |
| **Frontend** | Vue 3, Vite, Vue Router, Chart.js, Leaflet, CSS                     |
| **Backend**  | Node.js 22, Express, Mongoose, `bcryptjs`, `jsonwebtoken`, `helmet` |
| **Database** | MongoDB Atlas                                                       |
| **APIs**     | Stripe Checkout, Resend Email API, Leaflet + Esri / OpenStreetMap   |

## Project Structure

```text
kofi/
├── package.json            # Root scripts (dev, build, start, seed)
├── .env.example            # Environment variable template
├── docs/                   # README screenshots
├── server/
│   ├── index.js            # Express server, auth and API routes
│   ├── models.js           # MongoDB schemas and shared constants
│   ├── email.js            # Resend receipt emails
│   └── seed.js             # Sample data script
└── client/
    ├── index.html          # HTML entry and font
    ├── vite.config.js      # Vite config and /api proxy
    ├── public/images/      # Product and hero photos
    └── src/
        ├── main.js         # App entry
        ├── App.vue         # Page layout
        ├── main.css        # Global styles
        ├── router.js       # Page routes and access checks
        ├── api.js          # Fetch wrapper
        ├── data.js         # Cafés, categories, sizes and nutrition data
        ├── store.js        # Auth state, cart and helpers
        ├── components/     # Navbar, Footer, CartDrawer
        └── pages/          # 10 page views (Home, Menu, Product, Locations, Checkout, Account, Admin...)
```

## Environment Variables
| Variable            | Description                                   |
| :------------------ | :-------------------------------------------- |
| `MONGODB_URI`       | MongoDB Atlas URI       |
| `JWT_SECRET`        | Random secret code for login cookies |
| `STRIPE_SECRET_KEY` | Stripe Test Mode key          |
| `RESEND_API_KEY`    | Resend API key                     |

## Run

Requires Node.js 22, npm 10+, MongoDB Atlas, a Stripe test account and a free Resend account.

```bash
git clone https://github.com/30-A/kofi.git
cd kofi
cp .env.example .env # add your keys to .env
npm install
npm run seed
npm run dev
```

Open `http://localhost:5173`.

## Image Credits

- **Hero:** [ISO Republic — Minimal Coffee](https://isorepublic.com/photo/minimal-coffee/)
- **Espresso, Cappuccino, Flat White, Decaf Coffee, Iced Latte, Cold Brew, Butter Croissant, Cardamom Bun:** [Caribou Coffee](https://order.cariboucoffee.com/)
- **Oat Cappuccino, Iced Oat Latte:** [Blank Street Coffee](https://www.blankstreet.com/)
- **Banana Bread:** [Peet's Coffee](https://order.peets.com/location/773-market/menu/baked-goods/banana-nut-bread)
- **House Espresso Beans, Ethiopia Filter Beans:** Pouch base adapted from [Blue Bottle Coffee](https://bluebottlecoffee.com/us/eng/shop/coffee)