# Project: Complete Online Grocery Shopping Website

Act as a professional Full-Stack Developer, UI/UX Designer, and Software Architect. I want you to build a complete, modern, responsive, and fully functional online grocery shopping website.

## 1. Reference Website

Use the following website as your primary design and layout reference:

https://grocery-delivery-gs.vercel.app/

First, carefully analyze the reference website, including its:
- Overall layout and design.
- Header and navigation.
- Homepage sections.
- Product cards.
- Product categories.
- Product details.
- Shopping cart experience.
- Colors, typography, spacing, and responsiveness.

Create a similar shopping experience while maintaining an original, professional design. Do not simply copy the website. Improve the UI/UX wherever necessary.

## 2. Technology Stack

Use the following technologies:

**Frontend:**
- React.js with Vite.
- Tailwind CSS.
- JavaScript.
- React Router DOM.
- Lucide React icons.

**Backend:**
- Node.js.
- Express.js.
- REST API architecture.

**Database:**
- MongoDB with Mongoose.

**Authentication:**
- JWT authentication.
- Secure password hashing using bcrypt.
- User registration and login.

**Payment Gateway:**
- eSewa Payment Gateway (Nepal).
- Use the official eSewa ePay V2 integration.
- Implement server-side payment signature generation and verification.

## 3. Website Design and UI/UX

Create a clean, attractive, modern grocery shopping interface.

Use:
- Green as the primary brand color.
- White backgrounds.
- Light gray secondary backgrounds.
- Modern typography.
- Rounded product cards.
- Attractive product images.
- Smooth hover effects.
- Consistent spacing and alignment.
- Responsive layouts.

The website must work perfectly on:
- Desktop.
- Laptop.
- Tablet.
- Mobile devices.

Avoid unnecessary boxes, excessive shadows, and cluttered layouts. Keep the interface clean and user-friendly.

## 4. Homepage

Create a professional homepage containing:

1. Header:
   - Grocery store logo.
   - Navigation menu.
   - Home.
   - Shop.
   - Categories.
   - About Us.
   - Contact.
   - Search bar.
   - Shopping cart icon with item count.
   - Login/Register or user profile.

2. Hero Section:
   - Attractive grocery banner.
   - Main heading: "Fresh Groceries Delivered to Your Doorstep".
   - Short description.
   - Shop Now button.
   - High-quality grocery images.

3. Product Categories:
   - Fruits & Vegetables.
   - Dairy Products.
   - Meat & Seafood.
   - Bakery.
   - Beverages.
   - Snacks.
   - Rice & Grains.
   - Household Essentials.

4. Featured Products:
   - Display product image.
   - Product name.
   - Price.
   - Original price and discount if available.
   - Rating.
   - Add to Cart button.
   - Product details button.

5. Best Selling Products.

6. Special Offers and Discounts.

7. Why Choose Us:
   - Fresh Products.
   - Fast Delivery.
   - Secure Payment.
   - Best Prices.

8. Newsletter subscription section.

9. Footer:
   - About the store.
   - Quick links.
   - Customer support.
   - Contact information.
   - Social media links.
   - Payment methods.

## 5. User Authentication

Implement a complete authentication system.

Registration:
- Full name.
- Email address.
- Phone number.
- Password.
- Confirm password.

Login:
- Email and password.
- Form validation.
- Proper error messages.

Additional features:
- Logout.
- Protected routes.
- User profile.
- Update profile.
- Change password.

Users must be authenticated before placing an order.

Use secure authentication practices and never store plain-text passwords.

## 6. Product Management and Shopping

Implement complete product browsing functionality.

Product listing:
- Display all available products.
- Product image.
- Product name.
- Price.
- Discount.
- Rating.
- Availability.

Product filtering:
- Filter by category.
- Filter by price.
- Filter by availability.
- Sort by price (low to high).
- Sort by price (high to low).
- Sort by popularity.

Search:
- Search products by name.
- Search products by category.
- Show relevant search results.

Product details page:
- Large product image.
- Product name.
- Description.
- Price.
- Discount.
- Rating.
- Stock availability.
- Quantity selector.
- Add to Cart button.
- Related products.

## 7. Shopping Cart

Implement a fully functional shopping cart.

Features:
- Add products to cart.
- Remove products from cart.
- Increase quantity.
- Decrease quantity.
- Display product subtotal.
- Display total quantity.
- Calculate total price automatically.
- Display discounts.
- Display final amount.
- Continue Shopping button.
- Proceed to Checkout button.

Persist the cart for logged-in users using the database so that cart items remain available after logout and login.

Validate product stock and current prices on the server before checkout.

## 8. Checkout System

Create a complete checkout page.

Include:
- Customer name.
- Phone number.
- Email address.
- Delivery address.
- City.
- Area.
- Optional delivery instructions.
- Order summary.
- Product quantities.
- Subtotal.
- Delivery charge.
- Discount.
- Grand total.

Payment options:
1. eSewa Payment.
2. Cash on Delivery.

Allow users to review their order before confirming.

## 9. eSewa Payment Gateway Integration

This is one of the most important requirements.

Integrate the official eSewa ePay V2 payment gateway.

Requirements:
- Use the official eSewa sandbox environment during development.
- Implement the payment initiation process.
- Generate the required HMAC SHA256 signature securely on the backend.
- Redirect the customer to the eSewa payment page.
- Handle successful payment callbacks.
- Handle failed or cancelled payments.
- Verify transactions using eSewa's transaction verification endpoint.
- Verify the transaction amount, transaction UUID, product code, and payment status.
- Update the order status only after successful server-side verification.
- Store the transaction details in MongoDB.
- Prevent duplicate payment processing.
- Show payment success and failure pages.

IMPORTANT SECURITY REQUIREMENTS:
- Never expose eSewa secret keys in frontend code.
- Store credentials in backend environment variables.
- Never trust frontend payment success responses.
- Verify payments on the backend before marking an order as paid.
- Use unique transaction IDs for every payment.
- Follow the official eSewa ePay V2 documentation.

Use sandbox credentials initially. Keep the system configurable so that production credentials can be added later.

Official documentation:
https://developer.esewa.com.np/

## 10. Order Management

Users should be able to:
- Place orders.
- View order history.
- View order details.
- Check order status.
- View payment status.
- Cancel orders when cancellation is allowed.

Order statuses:
- Pending.
- Confirmed.
- Processing.
- Shipped.
- Delivered.
- Cancelled.

Payment statuses:
- Pending.
- Paid.
- Failed.
- Refunded.

## 11. Admin Dashboard

Create a separate admin dashboard.

Admin should be able to:

Dashboard:
- Total sales.
- Total orders.
- Total customers.
- Total products.
- Recent orders.
- Sales overview.

Product Management:
- Add new products.
- Edit products.
- Delete products.
- Upload product images.
- Manage stock.
- Manage product categories.
- Set product prices and discounts.

Order Management:
- View all orders.
- View customer details.
- Update order status.
- Check payment status.

Customer Management:
- View registered users.
- View customer order history.

Protect admin routes using role-based authentication. Normal customers must not access admin functionality.

## 12. Database Design

Create appropriate MongoDB models:

- User.
- Product.
- Category.
- Cart.
- Order.
- Payment.

Use proper relationships, validation, timestamps, and secure database operations.

## 13. Project Structure

Organize the application professionally.

Use separate folders for:
- Frontend.
- Backend.
- Components.
- Pages.
- Routes.
- Controllers.
- Models.
- Middleware.
- Services.
- Configuration.
- Utilities.

Keep the code modular, readable, reusable, and maintainable.

## 14. Important Functional Requirements

Do not create only a static UI or frontend prototype.

Every major feature must work:
- Registration and login.
- Product browsing.
- Product search.
- Product filtering.
- Product details.
- Add to cart.
- Cart quantity management.
- Checkout.
- eSewa integration.
- Cash on Delivery.
- Order placement.
- Order history.
- Admin dashboard.
- Product CRUD operations.

Use real API connections between frontend and backend.

Create sample grocery products and categories so the website has realistic content when first launched.

## 15. Development Instructions

I am using VS Code, and I want you to build this project directly inside my current VS Code workspace.

Follow these instructions:

1. First inspect my current workspace and existing files.
2. Check whether the required dependencies are installed.
3. Create the frontend and backend structure.
4. Install and configure necessary dependencies.
5. Build the website step by step.
6. Connect the frontend to the backend.
7. Configure MongoDB.
8. Implement authentication.
9. Implement shopping cart and checkout.
10. Integrate eSewa sandbox payments.
11. Implement admin dashboard.
12. Test all major functionalities.
13. Fix errors before moving to the next stage.

Do not overwrite existing files without checking their contents.

Do not leave buttons, forms, or navigation links non-functional.

If any credentials or configuration values are required, create a `.env.example` file and explain what I need to provide.

Do not invent API credentials or pretend that payment integration is working without testing it.

## 16. Final Expected Result

I want a complete, professional, production-oriented online grocery shopping website with a modern UI/UX similar to my reference website.

The final application should have:
- A beautiful customer-facing grocery website.
- Secure user authentication.
- Fully functional shopping cart.
- Complete product management.
- Checkout functionality.
- eSewa payment integration.
- Cash on Delivery.
- Customer order management.
- Admin dashboard.
- Responsive design.

**IMPORTANT:**

Work directly in my VS Code workspace using the available tools. Do not just give me code snippets or explanations. Create the actual project files and implement the features.

Build the project in manageable stages. First complete the project foundation and frontend design, then backend and database, then authentication and shopping functionality, and finally payment integration and testing.

After completing each stage, explain what you implemented, which files you created, and how I can run and test it.

If something is unclear, make sensible professional development decisions instead of stopping unnecessarily.