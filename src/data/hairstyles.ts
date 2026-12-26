import type { Hairstyle } from "@/types";
import rawStyles from "./hairstyles.json";

/** Typed access to the curated 22-style dataset (bundled in the static export). */
export const hairstyles = rawStyles as Hairstyle[];
export default hairstyles;
