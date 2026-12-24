"use client";

import { useEffect } from "react";
import { forgetOldCopies } from "./device-copy";

/** Clears unsaved class work that has been on this device for more than 48 hours, whoever is signed in now. */
export function ForgetOldCopies() {
  useEffect(forgetOldCopies, []);
  return null;
}
