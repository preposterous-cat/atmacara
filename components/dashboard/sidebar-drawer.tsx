"use client";

import { createContext, useContext } from "react";

/**
 * Lets the navigation close the mobile drawer without receiving a callback
 * prop directly. The shell owns the drawer state; the nav is a server-rendered
 * slot that wraps a client component, so a context is the cleanest bridge.
 */
const DrawerCloseContext = createContext<() => void>(() => {});

export const DrawerCloseProvider = DrawerCloseContext.Provider;

export function useDrawerClose(): () => void {
  return useContext(DrawerCloseContext);
}
