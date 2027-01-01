import { getStore } from "@netlify/blobs";
import { handleIcons } from "../lib/icons.mjs";

export default (req) => handleIcons(req, getStore({ name: "icons", consistency: "strong" }), process.env.FAMILY_CODE, process.env.ADMIN_CODE);

export const config = { path: "/api/icons" };
