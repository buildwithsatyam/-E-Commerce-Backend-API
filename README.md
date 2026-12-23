# E-Commerce Backend API

A Node.js and Express API that stores products, shopping carts and orders in MongoDB. Customers can browse the catalogue, manage a cart and place orders. Administrators manage products and order status.

## Local setup

1. Start MongoDB and install Node.js 22 or later.
2. Run `cd backend` and `npm ci`.
3. Copy `.env.example` to `.env`. Set `MONGO_URI` and generate independent random values for `JWT_SECRET` and `ADMIN_SETUP_KEY`. Keep these values private.
4. Run `npm run seed:products` to add sample products, then run `npm start`.
5. Open [the local API](http://localhost:3000/) or [the product list](http://localhost:3000/api/products).

## Routes

| Method | Path | Access |
| --- | --- | --- |
| POST | `/api/auth/register`, `/api/auth/login` | Public |
| POST | `/api/auth/setup-admin` | First admin only, with the private `x-admin-setup-key` header |
| GET | `/api/auth/me` | Signed-in user |
| GET | `/api/products`, `/api/products/:id` | Public |
| POST | `/api/products` | Admin |
| PUT, DELETE | `/api/products/:id` | Admin |
| GET, POST | `/api/cart` | Signed-in user |
| PUT, DELETE | `/api/cart/:productId` | Signed-in user |
| POST | `/api/orders` | Signed-in user with a nonempty cart |
| GET | `/api/orders/my-orders` | Signed-in user |
| GET | `/api/orders/:id` | Order owner or admin |
| GET | `/api/orders` | Admin |
| PATCH | `/api/orders/:id/status` | Admin |

Send JSON request bodies. Register with `name`, `email` and `password`. Log in with `email` and `password`. Use the returned token as `Authorization: Bearer <token>` for protected requests. Add a cart item with `productId` and `quantity`. The server calculates the total from the product prices at checkout.
