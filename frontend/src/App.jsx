import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { EnquiryProvider } from "./context/EnquiryContext";
import { AdminAuthProvider } from "./admin/AdminAuthContext";
import RequireAdmin from "./admin/RequireAdmin";
import AdminLayout from "./admin/AdminLayout";
import AdminLogin from "./admin/pages/AdminLogin";
import ForgotPassword from "./admin/pages/ForgotPassword";
import ResetPassword from "./admin/pages/ResetPassword";
import Dashboard from "./admin/pages/Dashboard";
import ActivityLogs from "./admin/pages/ActivityLogs";
import ModulePlaceholder from "./admin/pages/ModulePlaceholder";
import { ADMIN_NAV } from "./admin/adminNav";
import Header from "./components/layout/Header";
import Footer from "./components/layout/Footer";
import EnquiryModal from "./components/layout/EnquiryModal";
import SearchOverlay from "./components/layout/SearchOverlay";
import AccessEntry from "./pages/AccessEntry";
import Home from "./pages/Home";
import NewArrivals from "./pages/NewArrivals";
import Clothing from "./pages/Clothing";
import CategoryPage from "./pages/CategoryPage";
import ProductDetail from "./pages/ProductDetail";
import Fabrics from "./pages/Fabrics";
import FabricDetail from "./pages/FabricDetail";
import BestSellers from "./pages/BestSellers";
import FallInLove from "./pages/FallInLove";
import About from "./pages/About";
import Contact from "./pages/Contact";
import NotFound from "./pages/NotFound";

// The public website. Unchanged from the Stage 1 build.
function PublicSite() {
  return (
    <div className="flex flex-col min-h-screen bg-brand-ivory text-brand-charcoal antialiased selection:bg-brand-gold/30 selection:text-brand-charcoal">
      <Header />
      <main className="flex-grow">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/new-arrivals" element={<NewArrivals />} />
          <Route path="/clothing" element={<Clothing />} />
          <Route path="/clothing/:category" element={<CategoryPage />} />
          <Route path="/clothing/:category/:slug" element={<ProductDetail />} />
          <Route path="/fabrics" element={<Fabrics />} />
          <Route path="/fabrics/:slug" element={<FabricDetail />} />
          <Route path="/best-sellers" element={<BestSellers />} />
          <Route path="/fall-in-love" element={<FallInLove />} />
          <Route path="/about-us" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
      <EnquiryModal />
      <SearchOverlay />
    </div>
  );
}

// Admin console. Every page here is also protected by the backend.
function AdminSite() {
  return (
    <Routes>
      <Route path="login" element={<AdminLogin />} />
      <Route path="forgot-password" element={<ForgotPassword />} />
      <Route path="reset-password" element={<ResetPassword />} />
      <Route
        element={
          <RequireAdmin>
            <AdminLayout />
          </RequireAdmin>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="activity" element={<ActivityLogs />} />
        {ADMIN_NAV.filter((item) => item.stage).map((item) => (
          <Route
            key={item.path}
            path={item.path.replace("/admin/", "")}
            element={<ModulePlaceholder title={item.label} stage={item.stage} />}
          />
        ))}
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <EnquiryProvider>
      <AdminAuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/access" element={<AccessEntry />} />
            <Route path="/admin/*" element={<AdminSite />} />
            <Route path="*" element={<PublicSite />} />
          </Routes>
        </BrowserRouter>
      </AdminAuthProvider>
    </EnquiryProvider>
  );
}
