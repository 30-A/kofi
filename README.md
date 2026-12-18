# Kofi: Online Ordering Web Application

A coffee shop web app. Order online and pick up at one of three cafés in Berlin.

![kofi homepage](docs/home.png)

### Features

- **Menu:** 13 items with search, category filter, sorting, sizes and nutrition facts.
- **Checkout:** Saved cart, café and pickup time choice, Stripe payment.
- **Email receipts:** Sent with Resend after payment.
- **Locations:** Leaflet map with OpenStreetMap directions.
- **Accounts:** Order history, profile and password updates, reviews.
- **Admin:** Sales charts, low stock alerts, item management, order status, review moderation.
- **Responsive:** Mobile, tablet and desktop.
- **Newsletter:** Email signup saved to MongoDB.

![kofi admin dashboard](docs/admin.png)

## Tech Stack

| Layer    | Tools                                              |
| :------- | :------------------------------------------------- |
| Frontend | Vue 3, Vite, Vue Router, Chart.js, Leaflet         |
| Backend  | Node.js 22, Express, Mongoose, bcryptjs, JWT, helmet |
| Database | MongoDB Atlas                                      |
| APIs     | Stripe, Resend, OpenStreetMap                      |

## Run

Require Node.js 22, MongoDB Atlas, a Stripe test account and a Resend account.

```bash
git clone https://github.com/30-A/kofi.git
cd kofi
cp .env.example .env   # add your keys
npm install
npm run seed           # sample data
npm run dev
```

Open `http://localhost:5173`. Use the demo buttons on the login page. Use the Stripe test card `4242 4242 4242 4242` with any future date and any CVC.

Production: `npm run build` then `npm start`, with `NODE_ENV=production`.

| Variable            | Description                        |
| :------------------ | :--------------------------------- |
| `MONGODB_URI`       | MongoDB Atlas connection string    |
| `JWT_SECRET`        | Secret for login cookies           |
| `STRIPE_SECRET_KEY` | Stripe test key                    |
| `RESEND_API_KEY`    | Resend key (optional)              |
| `CLIENT_URL`        | Frontend URL for CORS and Stripe   |

## How It Works

- **Database:** 5 collections: users, products, orders, reviews, newsletter subscribers.
- **Orders** keep a copy of their items, so receipts stay correct and stock returns on cancel.
- **Checkout:** The server checks stock and calculates the total, then creates a Stripe session.
- **After payment:** The server confirms with Stripe, reduces stock once and sends the receipt.
- **Security:** bcryptjs passwords, JWT in HttpOnly cookies, keys only on the server, helmet and CORS.

## API Routes

| Area      | Routes                                                    | Access       |
| :-------- | :-------------------------------------------------------- | :----------- |
| Auth      | `register`, `login`, `logout`, `session`                  | Public       |
| Auth      | `profile`, `password`                                     | User         |
| Products  | `GET /api/products`, `GET /api/products/:id`              | Public       |
| Products  | `POST`, `PUT`, `DELETE /api/products/:id`                 | Admin        |
| Orders    | `POST /checkout`, `GET /verify-session/:id`, `GET /mine`  | User         |
| Orders    | `GET /api/orders`, `PATCH /api/orders/:id/status`         | Admin        |
| Reviews   | `GET`, `POST /api/reviews/product/:id`, `DELETE /:id`     | Public, User |
| Admin     | `GET /api/analytics`, `/api/auth/users`, `/api/reviews`   | Admin        |
| Other     | `POST /api/newsletter`, `GET /api/health`                 | Public       |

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
        └── pages/          # 10 page views (Home, Menu, Product, Admin...)
```

## Image Credits

- **Hero:** [ISO Republic](https://isorepublic.com/photo/minimal-coffee/)
- **Espresso, Cappuccino, Flat White, Decaf, Iced Latte, Cold Brew, Croissant, Cardamom Bun:** [Caribou Coffee](https://order.cariboucoffee.com/)
- **Oat Cappuccino, Iced Oat Latte:** [Blank Street Coffee](https://www.blankstreet.com/)
- **Banana Bread:** [Peet's Coffee](https://order.peets.com/location/773-market/menu/baked-goods/banana-nut-bread)
- **Coffee bean bags:** [Blue Bottle Coffee](https://bluebottlecoffee.com/us/eng/shop/coffee)
