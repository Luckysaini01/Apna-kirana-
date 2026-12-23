import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import CustomerLayout from './layouts/CustomerLayout';
import OwnerLayout from './layouts/OwnerLayout';
import { ProtectedRoute } from './router/ProtectedRoute';

const Auth = lazy(() => import('./pages/customer/Auth'));
const Home = lazy(() => import('./pages/customer/Home'));
const Cart = lazy(() => import('./pages/customer/Cart'));
const Checkout = lazy(() => import('./pages/customer/Checkout'));
const Success = lazy(() => import('./pages/customer/Success'));
const MyOrders = lazy(() => import('./pages/customer/MyOrders'));
const Contact = lazy(() => import('./pages/customer/Contact'));
const Suggestion = lazy(() => import('./pages/customer/Suggestion'));
const Profile = lazy(() => import('./pages/customer/Profile'));

const OwnerLogin = lazy(() => import('./pages/owner/Login'));
const Dashboard = lazy(() => import('./pages/owner/Dashboard'));
const Orders = lazy(() => import('./pages/owner/Orders'));
const OrderDetail = lazy(() => import('./pages/owner/OrderDetail'));
const BillPreview = lazy(() => import('./pages/owner/BillPreview'));
const Products = lazy(() => import('./pages/owner/Products'));
const NewBill = lazy(() => import('./pages/owner/NewBill'));
const Customers = lazy(() => import('./pages/owner/Customers'));

function RouteLoading() {
  return (
    <div className="py-16 text-center text-gray-500" role="status" aria-live="polite">
      Loading page...
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteLoading />}>
        <Routes>
        {/* ============ CUSTOMER PANEL ============ */}
        <Route element={<CustomerLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/success/:id" element={<Success />} />
          <Route path="/my-orders" element={<MyOrders />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/suggestion" element={<Suggestion />} />
          <Route path="/profile" element={<Profile />} />
        </Route>

        {/* ============ OWNER PANEL ============ */}
        <Route path="/admin/login" element={<OwnerLogin />} />
        <Route
          path="/admin"
          element={
            <ProtectedRoute>
              <OwnerLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/admin/dashboard" />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="orders" element={<Orders />} />
          <Route path="orders/:id" element={<OrderDetail />} />
          <Route path="bills/:id" element={<BillPreview />} />
          <Route path="bills/new" element={<NewBill />} />
          <Route path="products" element={<Products />} />
          <Route path="customers" element={<Customers />} />
        </Route>

        <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}