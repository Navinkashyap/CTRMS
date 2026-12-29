import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
});

const LOCAL_STORAGE_KEY = 'admin_master_invoice_details';

export const DEFAULT_INVOICE_MASTER = {
  fromCompany: 'Convaq Technologies Pvt. Ltd.',
  fromAddress: 'B-11, Sector 65, Noida, IN 2001301',
  fromPhone: '+91-120-4280-274',
  fromEmail: 'accounts@perfectrans.com',
  fromWebsite: 'www.perfectrans.com',
  fromGSTIN: '09AAGCC0048P1ZD',
  panNo: 'AAGCC0048P',
  accountHolderName: 'CONVAQ TECHNOLOGIES PRIVATE LIMITED',
  accountNumber: '000705041421',
  bankName: 'ICICI Bank',
  branchAddress: '9A Phelps, Connaught Place, New Delhi-110001',
  ifscCode: 'ICIC0000007',
  swiftCode: 'ICICINBBCTS',
  micrCode: '110229002',
  accountType: 'Current',
  paypalEmail: 'paypal@perfectrans.com',
  payoneerEmail: '',
};

const readLocalMaster = () => {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return { ...DEFAULT_INVOICE_MASTER, ...parsed };
      }
    }
  } catch {
    // ignore invalid JSON
  }
  return { ...DEFAULT_INVOICE_MASTER };
};

const writeLocalMaster = (data) => {
  try {
    const merged = { ...DEFAULT_INVOICE_MASTER, ...(data || {}) };
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(merged));
    return merged;
  } catch {
    return { ...DEFAULT_INVOICE_MASTER, ...(data || {}) };
  }
};

const shouldFallbackToLocal = (err) => {
  if (!err?.response) return true;
  return err.response.status === 404 || err.response.status >= 500;
};

export const getInvoiceMaster = async () => {
  try {
    const response = await api.get('/invoice-master');
    if (response.data && typeof response.data === 'object' && !Array.isArray(response.data)) {
      return writeLocalMaster(response.data);
    }
    return readLocalMaster();
  } catch (err) {
    if (shouldFallbackToLocal(err)) {
      return readLocalMaster();
    }
    throw err;
  }
};

export const saveInvoiceMaster = async (data) => {
  const token = localStorage.getItem('token');
  try {
    const response = await api.put('/invoice-master', data, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    return writeLocalMaster(response.data);
  } catch (err) {
    if (shouldFallbackToLocal(err)) {
      return writeLocalMaster(data);
    }
    throw err;
  }
};
