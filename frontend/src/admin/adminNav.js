// Sidebar modules. `stage` marks when each module is built; until then it shows a placeholder.
export const ADMIN_NAV = [
  { label: "Dashboard", path: "/admin", stage: null },
  { label: "Looks Management", path: "/admin/looks", stage: null },
  { label: "Product Management", path: "/admin/products", stage: 3 },
  { label: "Fabric Management", path: "/admin/fabrics", stage: 3 },
  { label: "Categories", path: "/admin/categories", stage: 3 },
  { label: "Collections", path: "/admin/collections", stage: 3 },
  { label: "Sales & Offers", path: "/admin/sales", stage: 5 },
  { label: "Festival & Wishes", path: "/admin/festivals", stage: 6 },
  { label: "Homepage Management", path: "/admin/homepage", stage: 6 },
  { label: "Banner Management", path: "/admin/banners", stage: 6 },
  { label: "Media Library", path: "/admin/media", stage: 4 },
  { label: "Customer Enquiries", path: "/admin/enquiries", stage: 7 },
  { label: "Website Content", path: "/admin/content", stage: 7 },
  { label: "Admin Users & Roles", path: "/admin/users", stage: 8 },
  { label: "Activity Logs", path: "/admin/activity", stage: null },
  { label: "Settings", path: "/admin/settings", stage: 8 },
];
