import axios from 'axios';

const API_URL = `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001/api'}/pay-duration`;

export const getPayDuration = async () => (await axios.get(API_URL)).data;

export const savePayDuration = async (data) => {
  const token = localStorage.getItem('token');
  const response = await axios.put(API_URL, data, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  return response.data;
};
