import mongoose from 'mongoose';
import Cart from '../models/Cart.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';

const VALID_STATUSES = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];

/**
 * Executes the core order creation steps.
 * Uses the provided Mongoose session when running inside a transaction.
 */
const executeOrderCreation = async (userId, session = null) => {
  const sessionOpt = session ? { session } : {};

  const cart = await Cart.findOne({ user: userId }, null, sessionOpt).populate(
    'items.product'
  );

  if (!cart || cart.items.length === 0) {
    const err = new Error('Your cart is empty.');
    err.statusCode = 400;
    throw err;
  }

  const orderItems = [];
  let totalAmount = 0;

  for (const item of cart.items) {
    const product = item.product;

    if (!product) {
      const err = new Error('One or more products in your cart no longer exist.');
      err.statusCode = 404;
      throw err;
    }

    // Atomically verify stock and decrement it in one operation
    const updatedProduct = await Product.findOneAndUpdate(
      { _id: product._id, stock: { $gte: item.quantity } },
      { $inc: { stock: -item.quantity } },
      { new: true, ...sessionOpt }
    );

    if (!updatedProduct) {
      const err = new Error(
        `Insufficient stock for "${product.name}". Available: ${product.stock}.`
      );
      err.statusCode = 400;
      throw err;
    }

    // Always calculate price and totalAmount on the server
    const itemPrice = updatedProduct.price;
    totalAmount += itemPrice * item.quantity;

    orderItems.push({
      productId: updatedProduct._id,
      quantity: item.quantity,
      price: itemPrice,
    });
  }

  const [order] = await Order.create(
    [
      {
        customerId: userId,
        items: orderItems,
        totalAmount: Number(totalAmount.toFixed(2)),
        status: 'Pending',
      },
    ],
    sessionOpt
  );

  // Clear the customer's cart after successful order placement
  cart.items = [];
  await cart.save(sessionOpt);

  return order;
};

/**
 * @desc    Place an order from the logged-in customer's cart
 * @route   POST /api/orders
 * @access  Private
 */
export const placeOrder = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    let createdOrder;

    try {
      await session.withTransaction(async () => {
        createdOrder = await executeOrderCreation(req.user._id, session);
      });
    } catch (txError) {
      // Standalone MongoDB instances (without a replica set) do not support transactions.
      // Fall back to atomic conditional stock updates so local setups still work cleanly.
      const isStandaloneError =
        txError.code === 20 ||
        (txError.message &&
          txError.message.includes('Transaction numbers are only allowed'));

      if (!isStandaloneError) {
        throw txError;
      }

      createdOrder = await executeOrderCreation(req.user._id, null);
    }

    return res.status(201).json({
      success: true,
      message: 'Order placed successfully.',
      data: createdOrder,
    });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      message: error.message || 'Server error while placing order.',
    });
  } finally {
    await session.endSession();
  }
};

/**
 * @desc    Get all orders for the logged-in customer
 * @route   GET /api/orders/my-orders
 * @access  Private
 */
export const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ customerId: req.user._id })
      .populate('items.productId', 'name price imageUrl category')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: orders.length,
      data: orders,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Server error while fetching orders.',
    });
  }
};

/**
 * @desc    Get single order details belonging to the logged-in customer (or any order for admin)
 * @route   GET /api/orders/:id
 * @access  Private
 */
export const getOrderById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order ID format.',
      });
    }

    const order = await Order.findById(id).populate(
      'items.productId',
      'name price imageUrl category'
    );

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.',
      });
    }

    // Prevent customers from viewing other customers' orders
    const isOwner = order.customerId.toString() === req.user._id.toString();
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only view your own orders.',
      });
    }

    return res.status(200).json({
      success: true,
      data: order,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Server error while fetching order details.',
    });
  }
};

/**
 * @desc    Get all orders (Admin only)
 * @route   GET /api/orders
 * @access  Private (Admin only)
 */
export const getAllOrders = async (req, res) => {
  try {
    const orders = await Order.find()
      .populate('customerId', 'name email')
      .populate('items.productId', 'name price imageUrl category')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: orders.length,
      data: orders,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Server error while fetching all orders.',
    });
  }
};

/**
 * @desc    Update order status
 * @route   PATCH /api/orders/:id/status
 * @access  Private (Admin only)
 */
export const updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order ID format.',
      });
    }

    if (!status || !VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Allowed values: ${VALID_STATUSES.join(', ')}.`,
      });
    }

    const order = await Order.findByIdAndUpdate(
      id,
      { status },
      { new: true, runValidators: true }
    );

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Order status updated successfully.',
      data: order,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Server error while updating order status.',
    });
  }
};
