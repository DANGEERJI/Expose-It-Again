import {
  GraduationCap,
  Trash2,
  Construction,
  Droplets,
  ShieldAlert,
  Bus,
  CircleHelp,
  type LucideIcon,
} from "lucide-react";
import type { PostCategory } from "./types";

export interface CategoryMeta {
  value: PostCategory;
  label: string;
  icon: LucideIcon;
  color: string;
}

export const CATEGORIES: readonly CategoryMeta[] = [
  {
    value: "EDUCATION",
    label: "Education",
    icon: GraduationCap,
    color: "#60A5FA",
  },
  {
    value: "GARBAGE",
    label: "Garbage & Sanitation",
    icon: Trash2,
    color: "#34D399",
  },
  {
    value: "INFRASTRUCTURE",
    label: "Roads & Infrastructure",
    icon: Construction,
    color: "#FBBF24",
  },
  {
    value: "WATER_SUPPLY",
    label: "Water Supply",
    icon: Droplets,
    color: "#22D3EE",
  },
  {
    value: "CORRUPTION",
    label: "Corruption",
    icon: ShieldAlert,
    color: "#F87171",
  },
  {
    value: "PUBLIC_TRANSPORT",
    label: "Public Transport",
    icon: Bus,
    color: "#A78BFA",
  },
  {
    value: "OTHER",
    label: "Other",
    icon: CircleHelp,
    color: "#94A3B8",
  },
] as const;

export const CATEGORY_MAP: Record<PostCategory, CategoryMeta> = CATEGORIES.reduce(
  (acc, cat) => {
    acc[cat.value] = cat;
    return acc;
  },
  {} as Record<PostCategory, CategoryMeta>
);

export function getCategoryMeta(category: string): CategoryMeta {
  const upper = category.toUpperCase() as PostCategory;
  if (upper in CATEGORY_MAP) {
    return CATEGORY_MAP[upper];
  }
  return {
    value: "OTHER",
    label: category,
    icon: CircleHelp,
    color: "#94A3B8",
  };
}

export function isValidCategory(category: string): category is PostCategory {
  return category.toUpperCase() in CATEGORY_MAP;
}

