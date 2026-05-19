"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";

export interface ToastState {
  visible: boolean;
  title: string;
  sub: string;
  type: "success" | "error";
}

export interface ModalState {
  visible: boolean;
  title: string;
  hash: string | null;
  status: "broadcasting" | "confirmed" | "failed";
  progress: number;
}

interface UIContextType {
  toast: ToastState;
  modal: ModalState;
  showToast: (opts: Omit<ToastState, "visible">) => void;
  openModal: (opts: Omit<ModalState, "visible">) => void;
  updateModal: (updates: Partial<Omit<ModalState, "visible">>) => void;
  closeModal: () => void;
}

const UIContext = createContext<UIContextType | null>(null);

export function UIProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastState>({
    visible: false, title: "", sub: "", type: "success",
  });
  const [modal, setModal] = useState<ModalState>({
    visible: false, title: "", hash: null, status: "broadcasting", progress: 20,
  });
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((opts: Omit<ToastState, "visible">) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ visible: true, ...opts });
    toastTimer.current = setTimeout(
      () => setToast((prev) => ({ ...prev, visible: false })),
      4500
    );
  }, []);

  const openModal = useCallback((opts: Omit<ModalState, "visible">) => {
    setModal({ visible: true, ...opts });
  }, []);

  const updateModal = useCallback((updates: Partial<Omit<ModalState, "visible">>) => {
    setModal((prev) => ({ ...prev, ...updates }));
  }, []);

  const closeModal = useCallback(() => {
    setModal((prev) => ({ ...prev, visible: false }));
  }, []);

  return (
    <UIContext.Provider value={{ toast, modal, showToast, openModal, updateModal, closeModal }}>
      {children}
    </UIContext.Provider>
  );
}

export function useUI() {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error("useUI must be used within UIProvider");
  return ctx;
}
