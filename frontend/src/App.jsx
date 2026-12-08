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
import ChangePassword from "./admin/pages/ChangePassword";
import LooksManagement from "./admin/looks/LooksManagement";
import LookEditor from "./admin/looks/LookEditor";
import ProductsManagement from "./admin/catalog/ProductsManagement";
import ProductEditor from "./admin/catalog/ProductEditor";
import TaxonomyManagement from "./admin/catalog/TaxonomyManagement";
import MediaLibrary from "./admin/media/MediaLibrary";
import HomepageManagement from "./admin/cms/HomepageManagement";
import BannerManagement from "./admin/cms/BannerManagement";
import FestivalManagement from "./admin/cms/FestivalManagement";
import ModulePlaceholder from "./admin/pages/ModulePlaceholder";
import { ADMIN_NAV } from "./admin/adminNav";
import Header from "./components/layout/Header";
import Footer from "./components/layout/Footer";
import EnquiryModal from "./components/layout/EnquiryModal";
import SearchOverlay from "./components/layout/SearchOverlay";
import AccessEntry from "./pages/AccessEntry";
import Home from "./pages/Home";
import CategoryPage from "./pages/CategoryPage";
import ProductDetail from "./pages/ProductDetail";
import About from "./pages/About";
import Looks from "./pages/Looks";
import LookDetail from "./pages/LookDetail";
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
          <Route path="/new-arrivals" element={<Navigate to="/" replace />} />
          {/* Removed sections redirect to the homepage so existing links do not break. */}
          <Route path="/clothing" element={<Navigate to="/" replace />} />
          <Route path="/clothing/:category" element={<CategoryPage />} />
          <Route path="/clothing/:category/:slug" element={<ProductDetail />} />
          <Route path="/looks" element={<Looks />} />
          <Route path="/looks/:slug" element={<LookDetail />} />
          <Route path="/best-sellers" element={<Navigate to="/" replace />} />
          <Route path="/fall-in-love" element={<Navigate to="/" replace />} />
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
        <Route path="account/password" element={<ChangePassword />} />
        <Route path="looks" element={<LooksManagement />} />
        <Route path="looks/:id" element={<LookEditor />} />
        <Route path="products" element={<ProductsManagement />} />
        <Route path="products/:id" element={<ProductEditor />} />
        <Route path="categories" element={<TaxonomyManagement kind="categories" />} />
        <Route path="collections" element={<TaxonomyManagement kind="collections" />} />
        <Route path="fabrics" element={<TaxonomyManagement kind="fabrics" />} />
        <Route path="media" element={<MediaLibrary />} />
        <Route path="homepage" element={<HomepageManagement />} />
        <Route path="banners" element={<BannerManagement />} />
        <Route path="festivals" element={<FestivalManagement />} />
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
