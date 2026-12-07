// Role names are stored in the Role table. Permissions are enforced on the backend.
export const ROLES = {
  OWNER: "Owner Admin",
  CONTENT: "Content Manager",
  PRODUCT: "Product Manager",
  SALES: "Sales Manager",
  ENQUIRY: "Enquiry Manager",
};

export const ROLE_DEFINITIONS = [
  { name: ROLES.OWNER, description: "Full access to every module and to user management." },
  { name: ROLES.CONTENT, description: "Manages website content, homepage and banners." },
  { name: ROLES.PRODUCT, description: "Manages products, fabrics, categories and collections." },
  { name: ROLES.SALES, description: "Manages sales, offers and festival campaigns." },
  { name: ROLES.ENQUIRY, description: "Handles customer enquiries." },
];
