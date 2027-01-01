import { getStore } from "@netlify/blobs";
import { handle } from "../lib/handle.mjs";

export default (req) => handle(req, getStore({ name: "steps", consistency: "strong" }), process.env.FAMILY_CODE);

export const config = { path: "/api/steps" };
