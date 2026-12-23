import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import Product from '../models/Product.js';

dotenv.config();

const FALLBACK_FAKESTORE_PRODUCTS = [
  {
    name: 'Fjallraven - Foldsack No. 1 Backpack',
    description: 'Your perfect pack for everyday use and walks in the forest.',
    price: 109.95,
    category: "men's clothing",
    stock: 20,
    imageUrl: 'https://fakestoreapi.com/img/81fPKd-2AYL._AC_SL1500_.jpg',
  },
  {
    name: 'Mens Casual Premium Slim Fit T-Shirts',
    description: 'Slim-fitting style, contrast raglan long sleeve, three-button henley placket.',
    price: 22.3,
    category: "men's clothing",
    stock: 35,
    imageUrl: 'https://fakestoreapi.com/img/71-3HjGNDUL._AC_SY879._SX._UX._SY._UY_.jpg',
  },
  {
    name: 'WD 2TB Elements Portable External Hard Drive',
    description: 'USB 3.0 and USB 2.0 compatibility with fast data transfers.',
    price: 64.0,
    category: 'electronics',
    stock: 15,
    imageUrl: 'https://fakestoreapi.com/img/61IBBVJvSDL._AC_SY879_.jpg',
  },
  {
    name: 'SanDisk SSD PLUS 1TB Internal SSD',
    description: 'Easy upgrade for faster boot up, shutdown, application load and response.',
    price: 109.0,
    category: 'electronics',
    stock: 18,
    imageUrl: 'https://fakestoreapi.com/img/61U7T1koQqL._AC_SX679_.jpg',
  },
  {
    name: 'John Hardy Women Legends Naga Gold & Silver Bracelet',
    description: 'From our Legends Collection, the Naga was inspired by the mythical water dragon.',
    price: 695.0,
    category: 'jewelery',
    stock: 8,
    imageUrl: 'https://fakestoreapi.com/img/71pWzhdJNwL._AC_UL640_QL65_ML3_.jpg',
  },
  {
    name: 'BIYLACLESEN Women 3-in-1 Snowboard Jacket',
    description: 'Detachable liner fabric, warm fleece, adjustable and detachable hood.',
    price: 56.99,
    category: "women's clothing",
    stock: 25,
    imageUrl: 'https://fakestoreapi.com/img/51Y5NI-I5jL._AC_UX679_.jpg',
  },
];

async function seedProducts() {
  await connectDB();

  let productsToInsert = FALLBACK_FAKESTORE_PRODUCTS;

  try {
    const response = await fetch('https://fakestoreapi.com/products?limit=12');
    if (response.ok) {
      const apiProducts = await response.json();
      productsToInsert = apiProducts.map((item) => ({
        name: item.title,
        description: item.description,
        price: Number(item.price),
        category: item.category,
        stock: Math.max(5, Math.floor((item.rating?.count || 20) / 10)),
        imageUrl: item.image,
      }));
      console.log(`Fetched ${productsToInsert.length} products from FakeStore API.`);
    }
  } catch {
    console.log('Could not reach fakestoreapi.com; using built-in FakeStore image dataset.');
  }

  for (const prod of productsToInsert) {
    await Product.findOneAndUpdate(
      { name: prod.name },
      { $setOnInsert: prod },
      { upsert: true, new: true }
    );
  }

  console.log(`Seeded products with FakeStore API image URLs successfully.`);
  await mongoose.connection.close();
}

seedProducts().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
