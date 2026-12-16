import React from "react";
import { ScrollOpening } from "@/components/landing/ScrollOpening";
import { FutureProjectionFlow } from "@/components/onboarding/FutureProjectionFlow";

export default function LandingPage() {
  return (
    <ScrollOpening>
      <FutureProjectionFlow embedded />
    </ScrollOpening>
  );
}
