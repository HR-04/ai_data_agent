import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  Paper,
  Grid,
  Alert,
  Chip,
  Button,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import {
  CloudUpload as UploadIcon,
  Analytics as AnalyticsIcon,
  Delete as DeleteIcon,
  Visibility as ViewIcon,
} from '@mui/icons-material';
import FileUpload from '../components/FileUpload';
import AIStatusIndicator from '../components/AIStatusIndicator';
import { getUploadedFiles, deleteFile, handleApiError } from '../services/api';

const HomePage = () => {
  const navigate = useNavigate();
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deleteDialog, setDeleteDialog] = useState({ open: false, file: null });

  useEffect(() => {
    loadFiles();
  }, []);

  const loadFiles = async () => {
    try {
      setLoading(true);
      const response = await getUploadedFiles();
      setFiles(response.files || []);
      setError(null);
    } catch (err) {
      const errorInfo = handleApiError(err);
      setError(errorInfo.message);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUploaded = (newFile) => {
    setFiles(prevFiles => [newFile.file_info, ...prevFiles]);
  };

  const handleDeleteFile = async (file) => {
    try {
      await deleteFile(file.id);
      setFiles(prevFiles => prevFiles.filter(f => f.id !== file.id));
      setDeleteDialog({ open: false, file: null });
    } catch (err) {
      const errorInfo = handleApiError(err);
      setError(errorInfo.message);
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <Box>
      {/* Header Section */}
      <Box sx={{ mb: 4, textAlign: 'center' }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Welcome to AI Data Agent
        </Typography>
        <Typography variant="h6" color="text.secondary" sx={{ mb: 2 }}>
          Upload your Excel files and ask questions about your data in natural language
        </Typography>
        <AIStatusIndicator />
      </Box>

      {/* Error Alert */}
      {error && (
        <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* File Upload Section */}
      <Paper elevation={2} sx={{ p: 3, mb: 4 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
          <UploadIcon sx={{ mr: 1 }} />
          <Typography variant="h6">Upload Excel File</Typography>
        </Box>
        <FileUpload onFileUploaded={handleFileUploaded} />
      </Paper>

      {/* Files List Section */}
      <Paper elevation={2} sx={{ p: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
          <AnalyticsIcon sx={{ mr: 1 }} />
          <Typography variant="h6">Your Files</Typography>
          <Chip
            label={`${files.length} files`}
            color="primary"
            size="small"
            sx={{ ml: 2 }}
          />
        </Box>

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress />
          </Box>
        ) : files.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 6 }}>
            <Typography variant="h6" color="text.secondary" gutterBottom>
              No files uploaded yet
            </Typography>
            <Typography color="text.secondary">
              Upload an Excel file to get started with AI-powered data analysis
            </Typography>
          </Box>
        ) : (
          <Grid container spacing={3}>
            {files.map((file) => (
              <Grid item xs={12} md={6} lg={4} key={file.id}>
                <Paper
                  elevation={1}
                  sx={{
                    p: 2,
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    transition: 'transform 0.2s, box-shadow 0.2s',
                    '&:hover': {
                      transform: 'translateY(-2px)',
                      boxShadow: 3,
                    },
                  }}
                >
                  <Typography variant="h6" noWrap sx={{ mb: 1 }}>
                    {file.original_filename}
                  </Typography>
                  
                  <Box sx={{ mb: 2, flexGrow: 1 }}>
                    <Typography variant="body2" color="text.secondary">
                      Size: {formatFileSize(file.file_size)}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Uploaded: {formatDate(file.upload_date)}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Sheets: {file.sheets_count}
                    </Typography>
                  </Box>

                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                    <Chip
                      label={file.processed ? 'Processed' : 'Processing...'}
                      color={file.processed ? 'success' : 'warning'}
                      size="small"
                    />
                  </Box>

                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <Button
                      variant="contained"
                      size="small"
                      startIcon={<ViewIcon />}
                      onClick={() => navigate(`/analysis/${file.id}`)}
                      disabled={!file.processed}
                      sx={{ flexGrow: 1 }}
                    >
                      Analyze
                    </Button>
                    <Button
                      variant="outlined"
                      size="small"
                      color="error"
                      onClick={() => setDeleteDialog({ open: true, file })}
                    >
                      <DeleteIcon />
                    </Button>
                  </Box>
                </Paper>
              </Grid>
            ))}
          </Grid>
        )}
      </Paper>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteDialog.open}
        onClose={() => setDeleteDialog({ open: false, file: null })}
      >
        <DialogTitle>Delete File</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete "{deleteDialog.file?.original_filename}"?
            This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialog({ open: false, file: null })}>
            Cancel
          </Button>
          <Button
            onClick={() => handleDeleteFile(deleteDialog.file)}
            color="error"
            variant="contained"
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default HomePage;