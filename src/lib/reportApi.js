import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
});

export const getReport = async (path) => {
  const response = await api.get(`/reports/${path}`);
  return response.data;
};
