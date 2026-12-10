import { useProductStore } from '@/store/useProductStore';
import { useOrderStore } from '@/store/useOrderStore';
import { useInventoryStore } from '@/store/useInventoryStore';
import { useFinanceStore } from '@/store/useFinanceStore';
import { useInvoiceStore } from '@/store/useInvoiceStore';
import { useChatStore } from '@/store/useChatStore';
import { useNotificationStore } from '@/store/useNotificationStore';

/**
 * Clears all seller-scoped Zustand stores when switching, logging out, or registering an account
 * so data from a previous seller session never leaks into another account.
 */
export function resetAllSellerStores(): void {
  useProductStore.getState().reset();
  useOrderStore.getState().reset();
  useInventoryStore.getState().reset();
  useFinanceStore.getState().reset();
  useInvoiceStore.getState().reset();
  useChatStore.getState().reset();
  useNotificationStore.getState().reset();
}
