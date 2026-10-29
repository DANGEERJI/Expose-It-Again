"use client";

import React, { useState } from "react";
import { notFound } from "next/navigation";
import {
  Button,
  IconButton,
  Input,
  Textarea,
  Badge,
  Chip,
  Avatar,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Skeleton,
  Spinner,
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  ConfirmDialog,
  Tooltip,
  Segmented,
  EmptyState,
  ErrorState,
  Logo,
} from "@/components/ui";
import { CATEGORIES } from "@/lib/categories";
import {
  Heart,
  Share2,
  Trash2,
  Search,
  MapPin,
  Filter,
  Info,
} from "lucide-react";

export default function UiKitPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  // Interactive demo states
  const [inputText, setInputText] = useState("");
  const [textareaText, setTextareaText] = useState("");
  const [activeChip, setActiveChip] = useState("all");
  const [chipList, setChipList] = useState(["Delhi", "Punjab", "Garbage"]);
  const [sortOption, setSortOption] = useState<"latest" | "top" | "relevance">("latest");
  const [exploreView, setExploreView] = useState<"near" | "state">("near");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [sheetRightOpen, setSheetRightOpen] = useState(false);
  const [sheetBottomOpen, setSheetBottomOpen] = useState(false);

  return (
    <div className="min-h-screen bg-canvas text-fg p-4 md:p-8 max-w-[120rem] mx-auto px-[clamp(1rem,2vw,2.5rem)] space-y-12">
      {/* Header */}
      <div className="border-b border-line pb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <Logo size="lg" />
            <Badge variant="accent">Design System v1.0</Badge>
          </div>
          <p className="text-fg-muted mt-2 text-sm">
            ExposeIt Component & Primitive Gallery. Accessible in development only.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="secondary" size="sm" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
            Top
          </Button>
        </div>
      </div>

      {/* 1. Logos */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight border-b border-line pb-2">
          1. Brand & Logo
        </h2>
        <div className="flex flex-wrap items-center gap-6 p-5 bg-surface border border-line rounded-[--radius-card]">
          <div className="flex flex-col gap-1 items-start">
            <span className="text-xs text-fg-muted">Small</span>
            <Logo size="sm" />
          </div>
          <div className="flex flex-col gap-1 items-start">
            <span className="text-xs text-fg-muted">Medium (Default)</span>
            <Logo size="md" />
          </div>
          <div className="flex flex-col gap-1 items-start">
            <span className="text-xs text-fg-muted">Large</span>
            <Logo size="lg" />
          </div>
          <div className="flex flex-col gap-1 items-start">
            <span className="text-xs text-fg-muted">Mark Only</span>
            <Logo size="md" showText={false} />
          </div>
        </div>
      </section>

      {/* 2. Buttons */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight border-b border-line pb-2">
          2. Buttons & Icon Buttons
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Button Variants</CardTitle>
              <CardDescription>Primary, secondary, ghost and danger</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-3 items-center">
                <Button variant="primary">Primary Action</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="danger">Danger</Button>
              </div>
              <div className="flex flex-wrap gap-3 items-center">
                <Button size="sm">Small (h-9)</Button>
                <Button size="md">Medium (h-11, 44px target)</Button>
                <Button size="lg">Large (h-12)</Button>
              </div>
              <div className="flex flex-wrap gap-3 items-center">
                <Button loading>Loading...</Button>
                <Button disabled>Disabled</Button>
                <Button variant="secondary" loading>Saving...</Button>
                <Button variant="danger" disabled>Disabled Danger</Button>
              </div>
              <div>
                <Button fullWidth variant="primary">
                  Full Width Button
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Icon Buttons</CardTitle>
              <CardDescription>With explicit aria-labels and touch targets</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-3 items-center">
                <IconButton aria-label="Upvote" variant="primary">
                  <Heart className="w-5 h-5 fill-current" />
                </IconButton>
                <IconButton aria-label="Share" variant="secondary">
                  <Share2 className="w-5 h-5" />
                </IconButton>
                <IconButton aria-label="Search" variant="ghost">
                  <Search className="w-5 h-5" />
                </IconButton>
                <IconButton aria-label="Delete issue" variant="danger">
                  <Trash2 className="w-5 h-5" />
                </IconButton>
              </div>
              <div className="flex flex-wrap gap-3 items-center">
                <IconButton aria-label="Small" size="sm" variant="secondary">
                  <Filter className="w-4 h-4" />
                </IconButton>
                <IconButton aria-label="Medium" size="md" variant="secondary">
                  <Filter className="w-5 h-5" />
                </IconButton>
                <IconButton aria-label="Large" size="lg" variant="secondary">
                  <Filter className="w-6 h-6" />
                </IconButton>
              </div>
              <div className="flex flex-wrap gap-3 items-center">
                <IconButton aria-label="Loading" loading variant="secondary">
                  <Share2 className="w-5 h-5" />
                </IconButton>
                <IconButton aria-label="Disabled" disabled variant="secondary">
                  <Share2 className="w-5 h-5" />
                </IconButton>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* 3. Inputs & Textareas */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight border-b border-line pb-2">
          3. Form Controls (Input & Textarea)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Text Inputs</CardTitle>
              <CardDescription>Default, with icons, helper text, and validation error states</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                label="Standard Input"
                placeholder="Enter title..."
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                helperText="Keep titles concise and specific."
              />
              <Input
                label="Search with Icon"
                placeholder="Search issues, keywords..."
                leftIcon={<Search className="w-4 h-4" />}
                rightIcon={<Filter className="w-4 h-4" />}
              />
              <Input
                label="Location Coordinates"
                leftIcon={<MapPin className="w-4 h-4" />}
                defaultValue="30.7046, 76.7179"
              />
              <Input
                label="Invalid State Example"
                defaultValue="invalid_coord"
                error="Location must be within India"
              />
              <Input
                label="Disabled Input"
                disabled
                defaultValue="Cannot edit this field"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Textareas</CardTitle>
              <CardDescription>With live character limit counter and error styles</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea
                label="Issue Description"
                placeholder="Describe the issue in detail..."
                maxLength={200}
                showCount
                value={textareaText}
                onChange={(e) => setTextareaText(e.target.value)}
                helperText="Provide context such as landmarks and duration."
              />
              <Textarea
                label="Near Limit State Demo"
                defaultValue="This is an issue description that has reached close to its limit to demonstrate the warning colour threshold."
                maxLength={140}
                showCount
              />
              <Textarea
                label="Error State Textarea"
                defaultValue=""
                error="Description cannot be empty"
              />
              <Textarea
                label="Disabled Textarea"
                disabled
                defaultValue="Disabled description text area."
              />
            </CardContent>
          </Card>
        </div>
      </section>

      {/* 4. Badges & Chips */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight border-b border-line pb-2">
          4. Categories, Badges & Chips
        </h2>
        <Card>
          <CardHeader>
            <CardTitle>Canonical Categories (Section 5.3)</CardTitle>
            <CardDescription>
              Each with distinct color, 14% alpha bg, 30% alpha border, and Lucide icon
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex flex-wrap gap-2.5">
              {CATEGORIES.map((cat) => (
                <Badge
                  key={cat.value}
                  color={cat.color}
                  icon={cat.icon}
                >
                  {cat.label}
                </Badge>
              ))}
            </div>

            <div className="pt-3 border-t border-line">
              <h4 className="text-sm font-semibold mb-2 text-fg">Status Badges</h4>
              <div className="flex flex-wrap gap-2.5">
                <Badge variant="default">Default</Badge>
                <Badge variant="accent">Accent Active</Badge>
                <Badge variant="success">Verified / Resolved</Badge>
                <Badge variant="danger">High Priority / Error</Badge>
              </div>
            </div>

            <div className="pt-3 border-t border-line">
              <h4 className="text-sm font-semibold mb-2 text-fg">Interactive & Removable Chips</h4>
              <div className="flex flex-wrap gap-2 items-center">
                <Chip
                  active={activeChip === "all"}
                  onClick={() => setActiveChip("all")}
                >
                  All Issues
                </Chip>
                <Chip
                  active={activeChip === "near"}
                  onClick={() => setActiveChip("near")}
                  icon={MapPin}
                >
                  Nearby (10 km)
                </Chip>
                {chipList.map((c) => (
                  <Chip
                    key={c}
                    removable
                    onRemove={() =>
                      setChipList((prev) => prev.filter((item) => item !== c))
                    }
                  >
                    {c}
                  </Chip>
                ))}
                {chipList.length < 3 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setChipList(["Delhi", "Punjab", "Garbage"])}
                  >
                    Reset Chips
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* 5. Avatars */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight border-b border-line pb-2">
          5. Avatars (Deterministic 8-Hue Palette)
        </h2>
        <Card>
          <CardHeader>
            <CardTitle>Deterministic Colour by Username Hash</CardTitle>
            <CardDescription>
              First letter capitalized, deterministic AA contrast hues across sizes (28, 36, 48, 72)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex flex-wrap items-center gap-6">
              <div className="flex flex-col items-center gap-1">
                <Avatar username="rahul_sharma" size={28} />
                <span className="text-xs text-fg-muted">28px</span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <Avatar username="danger_user" size={36} />
                <span className="text-xs text-fg-muted">36px (default)</span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <Avatar username="priya_civic" size={48} />
                <span className="text-xs text-fg-muted">48px</span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <Avatar username="amritsar_watch" size={72} />
                <span className="text-xs text-fg-muted">72px (Profile)</span>
              </div>
            </div>

            <div className="pt-3 border-t border-line">
              <h4 className="text-sm font-semibold mb-3 text-fg">Sample Usernames in Palette</h4>
              <div className="flex flex-wrap gap-4 items-center">
                {["Aarav", "Bhavna", "Chirag", "Deepa", "Esha", "Farhan", "Geeta", "Harsh"].map((name) => (
                  <div key={name} className="flex items-center gap-2 p-2 bg-surface-2 rounded-full border border-line pr-3">
                    <Avatar username={name} size={28} />
                    <span className="text-xs font-medium">{name}</span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* 6. Controls (Segmented, Tooltip, Skeletons, Spinners) */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight border-b border-line pb-2">
          6. Controls, Tooltips, Spinners & Skeletons
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Segmented Controls & Tooltips</CardTitle>
              <CardDescription>Segmented toggles with radio semantics</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div>
                <span className="text-xs text-fg-muted block mb-2">Sort Toggle</span>
                <Segmented
                  value={sortOption}
                  onChange={(v) => setSortOption(v as typeof sortOption)}
                  options={[
                    { value: "latest", label: "Latest" },
                    { value: "top", label: "Top" },
                    { value: "relevance", label: "Relevance", disabled: false },
                  ]}
                />
              </div>

              <div>
                <span className="text-xs text-fg-muted block mb-2">Explore Mode</span>
                <Segmented
                  size="sm"
                  value={exploreView}
                  onChange={(v) => setExploreView(v as typeof exploreView)}
                  options={[
                    { value: "near", label: "Near a place", icon: MapPin },
                    { value: "state", label: "By state" },
                  ]}
                />
              </div>

              <div className="pt-3 border-t border-line flex items-center gap-4">
                <Tooltip content="Hover or keyboard focus shows this tooltip">
                  <Button variant="secondary" size="sm">
                    Hover for Tooltip
                  </Button>
                </Tooltip>

                <Tooltip content="Helpful information about civic reporting">
                  <IconButton aria-label="Information" variant="ghost" size="sm">
                    <Info className="w-4 h-4 text-fg-muted" />
                  </IconButton>
                </Tooltip>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Spinners & Skeletons</CardTitle>
              <CardDescription>Layout-matching placeholders with shimmer</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4">
                <Spinner size="sm" className="text-accent" />
                <Spinner size="md" className="text-accent" />
                <Spinner size="lg" className="text-accent" />
                <span className="text-xs text-fg-muted">Accent Spinners</span>
              </div>

              <div className="space-y-2 pt-2">
                <div className="flex items-center gap-3">
                  <Skeleton className="w-9 h-9 rounded-full" />
                  <div className="space-y-1.5 flex-1">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                </div>
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-12 w-full" />
                <div className="flex gap-2 pt-1">
                  <Skeleton className="h-6 w-20 rounded-full" />
                  <Skeleton className="h-6 w-24 rounded-full" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* 7. Dialogs & Sheets */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight border-b border-line pb-2">
          7. Modals, Confirm Dialogs & Sheets
        </h2>
        <Card>
          <CardHeader>
            <CardTitle>Overlays & Drawers</CardTitle>
            <CardDescription>Radix-backed focus trapping with responsive sheets</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-4">
              {/* Modal Dialog */}
              <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="secondary">Open Modal Dialog</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Issue Location Details</DialogTitle>
                    <DialogDescription>
                      Review the coordinates and state boundary information for this report.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="py-3 text-sm text-fg-muted space-y-2">
                    <p>Latitude: 30.7046 | Longitude: 76.7179</p>
                    <p>State: Punjab (IN-PB)</p>
                  </div>
                  <DialogFooter>
                    <Button variant="primary" onClick={() => setDialogOpen(false)}>
                      Close
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              {/* Confirm Dialog */}
              <Button variant="danger" onClick={() => setConfirmOpen(true)}>
                Open Confirm Dialog
              </Button>
              <ConfirmDialog
                open={confirmOpen}
                onOpenChange={setConfirmOpen}
                title="Delete this issue?"
                description="This also removes its comments and upvotes. This action cannot be undone."
                confirmLabel="Delete Issue"
                cancelLabel="Cancel"
                variant="danger"
                onConfirm={() => {
                  setConfirmOpen(false);
                }}
              />

              {/* Right Sheet */}
              <Sheet open={sheetRightOpen} onOpenChange={setSheetRightOpen}>
                <SheetTrigger asChild>
                  <Button variant="secondary">Open Right Sheet (Filter Drawer)</Button>
                </SheetTrigger>
                <SheetContent side="right">
                  <SheetHeader>
                    <SheetTitle>Filter Issues</SheetTitle>
                    <SheetDescription>Filter by state, category, and radius</SheetDescription>
                  </SheetHeader>
                  <div className="py-4 text-sm space-y-3 flex-1">
                    <p className="text-fg-muted">Right drawer used on desktop screens (≥ md, 420px).</p>
                    <div className="p-3 bg-surface-2 rounded-[--radius-control] border border-line">
                      Active: Punjab (IN-PB)
                    </div>
                  </div>
                  <SheetFooter>
                    <Button variant="secondary" onClick={() => setSheetRightOpen(false)}>
                      Reset
                    </Button>
                    <Button variant="primary" onClick={() => setSheetRightOpen(false)}>
                      Show results
                    </Button>
                  </SheetFooter>
                </SheetContent>
              </Sheet>

              {/* Bottom Sheet */}
              <Sheet open={sheetBottomOpen} onOpenChange={setSheetBottomOpen}>
                <SheetTrigger asChild>
                  <Button variant="secondary">Open Bottom Sheet (Mobile View)</Button>
                </SheetTrigger>
                <SheetContent side="bottom">
                  <SheetHeader>
                    <SheetTitle>Filter Issues</SheetTitle>
                    <SheetDescription>Bottom sheet drawer used on mobile devices (&lt; md)</SheetDescription>
                  </SheetHeader>
                  <div className="py-4 text-sm space-y-2">
                    <p className="text-fg-muted">Includes drag handle at top, scrollable content and sticky footer.</p>
                  </div>
                  <SheetFooter>
                    <Button variant="primary" fullWidth onClick={() => setSheetBottomOpen(false)}>
                      Apply Filters
                    </Button>
                  </SheetFooter>
                </SheetContent>
              </Sheet>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* 8. Empty & Error States */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight border-b border-line pb-2">
          8. Empty & Error States (Section 5.5)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <EmptyState
            title="No issues match these filters"
            description="Try changing the selected category, clearing the search query, or widening the radius."
            actionLabel="Clear filters"
            onAction={() => alert("Filters cleared")}
          />

          <ErrorState
            message="Can't reach the server. Please check your internet connection."
            retryLabel="Try again"
            onRetry={() => alert("Retrying request")}
          />
        </div>
      </section>
    </div>
  );
}
