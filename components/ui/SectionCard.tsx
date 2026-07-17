/**
 * SectionCard.tsx - Shared rounded card surface.
 *
 * SOLID: Single Responsibility Principle (SRP)
 * This primitive only provides a reusable visual surface. It does not decide
 * what content belongs inside a card.
 *
 * OOP: Encapsulation
 * Border, background, radius, and padding conventions are centralized here.
 */

import React, { ReactNode } from "react";
import { View } from "react-native";

type SectionCardProps = {
  children: ReactNode;
  className?: string;
};

/**
 * SectionCard - Renders a compact trading-style surface.
 *
 * WHAT it does:
 * Wraps children in a rounded dark-compatible card.
 *
 * WHY it exists:
 * Screens and modals repeat the same border/surface language; one primitive
 * keeps Block 5.5 visual polish consistent.
 *
 * HOW it stays reusable:
 * It accepts children and className only, with no app-domain dependencies.
 */
const SectionCard: React.FC<SectionCardProps> = ({ children, className }) => (
  <View
    className={`rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-neutral-900 px-4 py-4 ${className ?? ""}`}
  >
    {children}
  </View>
);

export default SectionCard;
