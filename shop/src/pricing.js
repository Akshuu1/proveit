import { config } from './config.js';

// Coupon rules (agreed with the business team):
//   SAVE10  - 10% off the subtotal, never more than ₹500
//   FLAT200 - ₹200 off when the subtotal is ₹1,000 or more
// Tax is added after the discount.
export function quote(subtotal, coupon) {
  let discount = 0;
  if (coupon === 'SAVE10') {
    const tenPercent = Math.round(subtotal * 0.1);
    discount = Math.min(tenPercent, 500_00);
  }
  if (coupon === 'FLAT200' && subtotal >= 1000_00) discount = 200_00;
  const tax = Math.round((subtotal - discount) * config.taxRate);
  return { subtotal, discount, tax, total: subtotal - discount + tax };
}
