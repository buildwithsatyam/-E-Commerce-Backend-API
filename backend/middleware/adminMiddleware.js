/**
 * Restricts route access to users with the 'admin' role.
 * Must be used after the `protect` middleware so req.user is populated.
 */
export const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Admin privileges required.',
    });
  }

  next();
};
