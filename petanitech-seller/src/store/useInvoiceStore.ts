import { create } from 'zustand';
import { Invoice, InvoiceFilterPeriod, InvoicePaperSize } from '@/types/invoice';
import { invoiceService } from '@/services/invoiceService';
import { printInvoiceHTML } from '@/utils/pdfGenerator';
import { useToastStore } from '@/store/useToastStore';

interface InvoiceState {
  invoices: Invoice[];
  isLoading: boolean;
  searchQuery: string;
  selectedPeriod: InvoiceFilterPeriod;
  selectedInvoice: Invoice | null;
  error: string | null;

  fetchInvoices: () => Promise<void>;
  setSearchQuery: (query: string) => void;
  setSelectedPeriod: (period: InvoiceFilterPeriod) => void;
  setSelectedInvoice: (invoice: Invoice | null) => void;
  printInvoice: (invoice: Invoice, paperSize?: InvoicePaperSize) => Promise<boolean>;
  reset: () => void;
}

export const useInvoiceStore = create<InvoiceState>((set, get) => ({
  invoices: [],
  isLoading: false,
  searchQuery: '',
  selectedPeriod: 'all',
  selectedInvoice: null,
  error: null,

  fetchInvoices: async () => {
    set({ isLoading: true, error: null });
    try {
      const { searchQuery, selectedPeriod } = get();
      const data = await invoiceService.getInvoices({
        search: searchQuery,
        period: selectedPeriod,
      });
      set({ invoices: data, isLoading: false });
    } catch (err: unknown) {
      set({
        isLoading: false,
        error: err instanceof Error ? err.message : 'Gagal memuat nota penjualan',
      });
    }
  },

  setSearchQuery: (query: string) => {
    set({ searchQuery: query });
    get().fetchInvoices();
  },

  setSelectedPeriod: (period: InvoiceFilterPeriod) => {
    set({ selectedPeriod: period });
    get().fetchInvoices();
  },

  setSelectedInvoice: (invoice: Invoice | null) => {
    set({ selectedInvoice: invoice });
  },

  printInvoice: async (invoice: Invoice, paperSize: InvoicePaperSize = '80mm') => {
    try {
      const sizeLabel = paperSize === 'a4' ? 'A4' : paperSize.toUpperCase();
      useToastStore
        .getState()
        .info(
          'Menyiapkan Cetak Nota',
          `Membuka dialog cetak (${sizeLabel}) untuk nota ${invoice.invoiceNumber}.`
        );
      const ok = await printInvoiceHTML(invoice, paperSize);
      if (!ok) {
        useToastStore
          .getState()
          .error('Gagal Mencetak Nota', 'Tidak dapat membuka antarmuka pencetakan.');
      }
      return ok;
    } catch {
      useToastStore
        .getState()
        .error('Gagal Mencetak Nota', 'Terjadi gangguan saat memproses pencetakan.');
      return false;
    }
  },

  reset: () => {
    set({
      invoices: [],
      isLoading: false,
      searchQuery: '',
      selectedPeriod: 'all',
      selectedInvoice: null,
      error: null,
    });
  },
}));
