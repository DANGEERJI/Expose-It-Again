import React from "react";
import { Navbar } from "@/components/landing/Navbar";
import { Hero } from "@/components/landing/Hero";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { CategoryGrid } from "@/components/landing/CategoryGrid";
import { StatesTeaser } from "@/components/landing/StatesTeaser";
import { CtaBand } from "@/components/landing/CtaBand";
import { Footer } from "@/components/landing/Footer";

export default function LandingPage() {
  return (
    <div className="flex flex-col min-h-screen bg-canvas text-fg">
      <Navbar />
      <main className="flex-1">
        <Hero />
        <HowItWorks />
        <CategoryGrid />
        <StatesTeaser />
        <CtaBand />
      </main>
      <Footer />
    </div>
  );
}
