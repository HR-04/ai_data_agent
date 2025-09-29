import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

// Create axios instance with default config
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000, // 30 seconds timeout
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor for debugging
api.interceptors.request.use(
  (config) => {
    console.log(`API Request: ${config.method?.toUpperCase()} ${config.url}`);
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    console.error('API Error:', error.response?.data || error.message);
    return Promise.reject(error);
  }
);

// File Upload API
export const uploadFile = async (file, onProgress) => {
  const formData = new FormData();
  formData.append('file', file);

  return api.post('/upload/file', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    onUploadProgress: (progressEvent) => {
      if (onProgress) {
        const percentCompleted = Math.round(
          (progressEvent.loaded * 100) / progressEvent.total
        );
        onProgress(percentCompleted);
      }
    },
  });
};

export const getUploadedFiles = async () => {
  const response = await api.get('/upload/files');
  return response.data;
};

export const deleteFile = async (fileId) => {
  const response = await api.delete(`/upload/file/${fileId}`);
  return response.data;
};

// Data API
export const getFileInfo = async (fileId) => {
  const response = await api.get(`/data/file/${fileId}`);
  return response.data;
};

export const getSheetInfo = async (sheetId) => {
  const response = await api.get(`/data/sheet/${sheetId}`);
  return response.data;
};

export const getSheetData = async (sheetId, page = 1, perPage = 100) => {
  const response = await api.get(`/data/sheet/${sheetId}/data`, {
    params: { page, per_page: perPage }
  });
  return response.data;
};

export const getFileSheets = async (fileId) => {
  const response = await api.get(`/data/file/${fileId}/sheets`);
  return response.data;
};

export const searchData = async (query, fileId = null) => {
  const response = await api.post('/data/search', {
    query,
    file_id: fileId
  });
  return response.data;
};

export const getStatistics = async () => {
  const response = await api.get('/data/statistics');
  return response.data;
};

// Query API
export const askQuestion = async (question, fileId, sheetName = null) => {
  const response = await api.post('/query/ask', {
    question,
    file_id: fileId,
    sheet_name: sheetName
  });
  return response.data;
};

export const getQueryHistory = async (fileId) => {
  const response = await api.get(`/query/history/${fileId}`);
  return response.data;
};

export const checkAIStatus = async () => {
  const response = await api.get('/query/ai/status');
  return response.data;
};

// Health Check
export const healthCheck = async () => {
  const response = await api.get('/health');
  return response.data;
};

// Error handling utility
export const handleApiError = (error) => {
  if (error.response) {
    // Server responded with error status
    const message = error.response.data?.error || error.response.data?.message || 'Server error';
    return {
      message,
      status: error.response.status,
      type: 'server'
    };
  } else if (error.request) {
    // Request was made but no response received
    return {
      message: 'Unable to connect to server. Please check your connection.',
      type: 'network'
    };
  } else {
    // Something else happened
    return {
      message: error.message || 'An unexpected error occurred',
      type: 'unknown'
    };
  }
};

// Generate All Charts API
export const generateAllCharts = async (fileId, sheetName = null) => {
  return api.post('/query/generate-all-charts', {
    file_id: fileId,
    sheet_name: sheetName
  });
};

// Generate Analysis Report API
export const generateAnalysisReport = async (fileId, sheetName = null) => {
  return api.post('/query/generate-analysis-report', {
    file_id: fileId,
    sheet_name: sheetName
  });
};

export default api;