import React, { useState, useEffect } from 'react';
import {
  Box,
  Chip,
  Tooltip,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  Typography,
  List,
  ListItem,
  ListItemText,
  Alert,
} from '@mui/material';
import {
  Circle as CircleIcon,
  Info as InfoIcon,
} from '@mui/icons-material';
import { checkAIStatus, handleApiError } from '../services/api';

const AIStatusIndicator = () => {
  const [aiStatus, setAiStatus] = useState({
    available: false,
    model: 'qwen3:4b',
    details: null,
    loading: true,
  });
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    checkStatus();
    // Check status every 30 seconds
    const interval = setInterval(checkStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  const checkStatus = async () => {
    try {
      const response = await checkAIStatus();
      setAiStatus({
        available: response.ai_available,
        model: response.model,
        details: response.details,
        loading: false,
      });
    } catch (err) {
      const errorInfo = handleApiError(err);
      setAiStatus(prev => ({
        ...prev,
        available: false,
        loading: false,
        error: errorInfo.message,
      }));
    }
  };

  const getStatusColor = () => {
    if (aiStatus.loading) return 'default';
    return aiStatus.available ? 'success' : 'error';
  };

  const getStatusText = () => {
    if (aiStatus.loading) return 'Checking AI Status...';
    if (aiStatus.available) return `AI Ready (${aiStatus.model})`;
    return 'AI Unavailable';
  };

  const getStatusIcon = () => {
    return (
      <CircleIcon
        sx={{
          fontSize: 12,
          color: aiStatus.loading
            ? 'grey.400'
            : aiStatus.available
            ? 'success.main'
            : 'error.main',
        }}
      />
    );
  };

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
      <Chip
        icon={getStatusIcon()}
        label={getStatusText()}
        color={getStatusColor()}
        variant="outlined"
        size="small"
      />
      
      <Tooltip title="View AI Status Details">
        <IconButton size="small" onClick={() => setDialogOpen(true)}>
          <InfoIcon fontSize="small" />
        </IconButton>
      </Tooltip>

      {/* Status Details Dialog */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>AI Service Status</DialogTitle>
        <DialogContent>
          <Box sx={{ mb: 2 }}>
            <Chip
              icon={getStatusIcon()}
              label={getStatusText()}
              color={getStatusColor()}
              sx={{ mb: 2 }}
            />
          </Box>

          {aiStatus.error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {aiStatus.error}
            </Alert>
          )}

          {!aiStatus.available && !aiStatus.loading && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              AI service is not available. Please ensure Ollama is running with the qwen3:4b model.
            </Alert>
          )}

          {aiStatus.details && (
            <Box>
              <Typography variant="h6" gutterBottom>
                Connection Details
              </Typography>
              
              <List dense>
                <ListItem>
                  <ListItemText
                    primary="Service Connected"
                    secondary={aiStatus.details.connected ? 'Yes' : 'No'}
                  />
                </ListItem>
                
                <ListItem>
                  <ListItemText
                    primary="Target Model"
                    secondary={aiStatus.model}
                  />
                </ListItem>
                
                <ListItem>
                  <ListItemText
                    primary="Model Available"
                    secondary={aiStatus.details.target_model_available ? 'Yes' : 'No'}
                  />
                </ListItem>

                {aiStatus.details.models_available && (
                  <ListItem>
                    <ListItemText
                      primary="Available Models"
                      secondary={
                        aiStatus.details.models_available.length > 0
                          ? aiStatus.details.models_available.join(', ')
                          : 'None'
                      }
                    />
                  </ListItem>
                )}
              </List>

              {!aiStatus.details.target_model_available && aiStatus.details.connected && (
                <Alert severity="info" sx={{ mt: 2 }}>
                  Model configuration: Using remote gpt-oss:120b model via API
                </Alert>
              )}
            </Box>
          )}

          <Box sx={{ mt: 3 }}>
            <Typography variant="h6" gutterBottom>
              Model Information
            </Typography>
            <Typography variant="body2" paragraph>
              Using GPT-OSS 120B model hosted remotely
            </Typography>
            <Typography variant="body2" paragraph>
              This model provides advanced natural language understanding for data analysis
            </Typography>
          </Box>
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default AIStatusIndicator;