"use client";

import React from "react";
import { useAuthModal, type AuthModalTab } from "@/components/auth/AuthModalProvider";

interface AuthTriggerButtonProps {
  tab?: AuthModalTab;
  className?: string;
  children: React.ReactNode;
}

export function AuthTriggerButton({
  tab = "login",
  className,
  children,
}: AuthTriggerButtonProps) {
  const { openAuthModal } = useAuthModal();

  return (
    <button
      type="button"
      onClick={() => openAuthModal(tab)}
      className={className}
    >
      {children}
    </button>
  );
}
