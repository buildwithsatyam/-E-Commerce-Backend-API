import mongoose from 'mongoose';
import Cart from '../models/Cart.js';
import Product from '../models/Product.js';

/**
 * Populates product details in a cart and calculates totalAmount on the server.
 */
const buildCartResponse = async (cart) => {
  await cart.populate('items.product', 'name price category stock imageUrl');

  // Filter out items whose product may have been deleted
  const validItems = cart.items.filter((item) => item.product !== null);
  if (validItems.length !== cart.items.length) {
    cart.items = validItems;
    await cart.save();
  }

  const totalAmount = validItems.reduce((sum, item) => {
    return sum + item.product.price * item.quantity;
  }, 0);

  return {
    _id: cart._id,
    user: cart.user,
    items: validItems,
    totalAmount: Number(totalAmount.toFixed(2)),
  };
};

/**
 * @desc    Add a product to the logged-in user's cart
 * @route   POST /api/cart
 * @access  Private
 */
export const addToCart = async (req, res) => {
  try {
    const { productId, quantity = 1 } = req.body;

    if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({
        success: false,
        message: 'A valid productId is required.',
      });
    }

    const parsedQuantity = Number(quantity);
    if (!Number.isInteger(parsedQuantity) || parsedQuantity < 1) {
      return res.status(400).json({
        success: false,
        message: 'Quantity must be a positive whole number.',
      });
    }

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.',
      });
    }

    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      cart = new Cart({ user: req.user._id, items: [] });
    }

    const existingItemIndex = cart.items.findIndex(
      (item) => item.product.toString() === productId
    );

    const currentQuantity =
      existingItemIndex > -1 ? cart.items[existingItemIndex].quantity : 0;
    const newQuantity = currentQuantity + parsedQuantity;

    if (newQuantity > product.stock) {
      return res.status(400).json({
        success: false,
        message: `Insufficient stock. Only ${product.stock} unit(s) available.`,
      });
    }

    if (existingItemIndex > -1) {
      cart.items[existingItemIndex].quantity = newQuantity;
    } else {
      cart.items.push({ product: productId, quantity: parsedQuantity });
    }

    await cart.save();
    const cartData = await buildCartResponse(cart);

    return res.status(200).json({
      success: true,
      message: 'Product added to cart.',
      data: cartData,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Server error while adding to cart.',
    });
  }
};

/**
 * @desc    View the logged-in user's cart
 * @route   GET /api/cart
 * @access  Private
 */
export const getCart = async (req, res) => {
  try {
    const cart = await Cart.findOne({ user: req.user._id });

    if (!cart) {
      return res.status(200).json({
        success: true,
        data: {
          user: req.user._id,
          items: [],
          totalAmount: 0,
        },
      });
    }

    const cartData = await buildCartResponse(cart);

    return res.status(200).json({
      success: true,
      data: cartData,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Server error while retrieving cart.',
    });
  }
};

/**
 * @desc    Update quantity of a product in the logged-in user's cart
 * @route   PUT /api/cart/:productId
 * @access  Private
 */
export const updateCartItem = async (req, res) => {
  try {
    const { productId } = req.params;
    const { quantity } = req.body;

    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid product ID format.',
      });
    }

    const parsedQuantity = Number(quantity);
    if (!Number.isInteger(parsedQuantity) || parsedQuantity < 1) {
      return res.status(400).json({
        success: false,
        message: 'Quantity must be a positive whole number.',
      });
    }

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.',
      });
    }

    if (parsedQuantity > product.stock) {
      return res.status(400).json({
        success: false,
        message: `Insufficient stock. Only ${product.stock} unit(s) available.`,
      });
    }

    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      return res.status(404).json({
        success: false,
        message: 'Cart not found.',
      });
    }

    const itemIndex = cart.items.findIndex(
      (item) => item.product.toString() === productId
    );

    if (itemIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Product not found in cart.',
      });
    }

    cart.items[itemIndex].quantity = parsedQuantity;
    await cart.save();

    const cartData = await buildCartResponse(cart);

    return res.status(200).json({
      success: true,
      message: 'Cart updated successfully.',
      data: cartData,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Server error while updating cart.',
    });
  }
};

/**
 * @desc    Remove a product from the logged-in user's cart
 * @route   DELETE /api/cart/:productId
 * @access  Private
 */
export const removeCartItem = async (req, res) => {
  try {
    const { productId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid product ID format.',
      });
    }

    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      return res.status(404).json({
        success: false,
        message: 'Cart not found.',
      });
    }

    const initialLength = cart.items.length;
    cart.items = cart.items.filter(
      (item) => item.product.toString() !== productId
    );

    if (cart.items.length === initialLength) {
      return res.status(404).json({
        success: false,
        message: 'Product not found in cart.',
      });
    }

    await cart.save();
    const cartData = await buildCartResponse(cart);

    return res.status(200).json({
      success: true,
      message: 'Product removed from cart.',
      data: cartData,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Server error while removing item from cart.',
    });
  }
};
