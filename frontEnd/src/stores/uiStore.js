import { create } from 'zustand'

export const useUiStore = create((set) => ({
  mobileMenuOpen: false,
  toggleMobileMenu: () => set((state) => ({ mobileMenuOpen: !state.mobileMenuOpen })),
  closeMobileMenu: () => set({ mobileMenuOpen: false }),

  sidebarCollapsed: false,
  toggleSidebarCollapsed: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),

  mobileSidebarOpen: false,
  setMobileSidebarOpen: (open) => set({ mobileSidebarOpen: open }),
  toggleMobileSidebar: () => set((state) => ({ mobileSidebarOpen: !state.mobileSidebarOpen })),
  closeMobileSidebar: () => set({ mobileSidebarOpen: false }),

  notificationsOpen: false,
  setNotificationsOpen: (open) =>
    set((state) => ({ notificationsOpen: open, chatOpen: open ? false : state.chatOpen })),

  chatOpen: false,
  chatTarget: null,
  openChat: (conversationId = null) =>
    set({
      chatOpen: true,
      notificationsOpen: false,
      chatTarget: conversationId ?? null,
    }),
  setChatTarget: (conversationId) => set({ chatTarget: conversationId }),
  setChatOpen: (open) =>
    set((state) => ({
      chatOpen: open,
      notificationsOpen: open ? false : state.notificationsOpen,
    })),
}))
