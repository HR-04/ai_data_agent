import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  Paper,
  Grid,
  Alert,
  Chip,
  Button,
  CircularProgress,
  Divider,
  IconButton,
  Accordion,
  AccordionSummary,
  AccordionDetails,
} from '@mui/material';
import {
  ArrowBack as BackIcon,
  ExpandMore as ExpandMoreIcon,
  TableChart as TableIcon,
  BarChart as ChartIcon,
  Chat as ChatIcon,
} from '@mui/icons-material';
import ChatInterface from '../components/ChatInterface';
import DataVisualization from '../components/DataVisualization';
import DataTable from '../components/DataTable';
import FileInfoPanel from '../components/FileInfoPanel';
import { getFileInfo, handleApiError } from '../services/api';

const AnalysisPage = () => {
  const { fileId } = useParams();
  const navigate = useNavigate();
  
  const [fileInfo, setFileInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedSheet, setSelectedSheet] = useState(null);
  const [activeTab, setActiveTab] = useState('chat');

  useEffect(() => {
    loadFileInfo();
  }, [fileId]);

  useEffect(() => {
    // Auto-select first sheet when file info loads
    if (fileInfo && fileInfo.sheets && fileInfo.sheets.length > 0 && !selectedSheet) {
      setSelectedSheet(fileInfo.sheets[0]);
    }
  }, [fileInfo, selectedSheet]);

  const loadFileInfo = async () => {
    try {
      setLoading(true);
      const response = await getFileInfo(fileId);
      setFileInfo(response.file);
      setError(null);
    } catch (err) {
      const errorInfo = handleApiError(err);
      setError(errorInfo.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVisualizationGenerated = (vizData) => {
    // Switch to visualization tab when chart is generated
    if (vizData.chart_data || vizData.table_data) {
      setActiveTab('visualization');
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Box>
        <Button
          startIcon={<BackIcon />}
          onClick={() => navigate('/')}
          sx={{ mb: 3 }}
        >
          Back to Home
        </Button>
        <Alert severity="error">{error}</Alert>
      </Box>
    );
  }

  if (!fileInfo) {
    return (
      <Box>
        <Button
          startIcon={<BackIcon />}
          onClick={() => navigate('/')}
          sx={{ mb: 3 }}
        >
          Back to Home
        </Button>
        <Alert severity="warning">File not found</Alert>
      </Box>
    );
  }

  return (
    <Box>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
        <IconButton onClick={() => navigate('/')} sx={{ mr: 2 }}>
          <BackIcon />
        </IconButton>
        <Box sx={{ flexGrow: 1 }}>
          <Typography variant="h4" component="h1">
            {fileInfo.original_filename}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            File Analysis & AI Chat Interface
          </Typography>
        </Box>
        <Chip
          label={fileInfo.processed ? 'Ready for Analysis' : 'Processing...'}
          color={fileInfo.processed ? 'success' : 'warning'}
        />
      </Box>

      <Grid container spacing={3}>
        {/* Left Panel - File Info */}
        <Grid item xs={12} md={4}>
          <FileInfoPanel
            fileInfo={fileInfo}
            selectedSheet={selectedSheet}
            onSheetSelect={setSelectedSheet}
          />
        </Grid>

        {/* Right Panel - Analysis Interface */}
        <Grid item xs={12} md={8}>
          {/* Tab Navigation */}
          <Paper elevation={1} sx={{ mb: 2 }}>
            <Box sx={{ display: 'flex', borderBottom: 1, borderColor: 'divider' }}>
              <Button
                startIcon={<ChatIcon />}
                onClick={() => setActiveTab('chat')}
                variant={activeTab === 'chat' ? 'contained' : 'text'}
                sx={{ borderRadius: 0, flexGrow: 1 }}
              >
                AI Chat
              </Button>
              <Button
                startIcon={<ChartIcon />}
                onClick={() => setActiveTab('visualization')}
                variant={activeTab === 'visualization' ? 'contained' : 'text'}
                sx={{ borderRadius: 0, flexGrow: 1 }}
              >
                Visualizations
              </Button>
              <Button
                startIcon={<TableIcon />}
                onClick={() => setActiveTab('data')}
                variant={activeTab === 'data' ? 'contained' : 'text'}
                sx={{ borderRadius: 0, flexGrow: 1 }}
              >
                Data View
              </Button>
            </Box>
          </Paper>

          {/* Tab Content */}
          <Paper elevation={2} sx={{ minHeight: 600 }}>
            {activeTab === 'chat' && (
              <ChatInterface
                fileId={fileId}
                selectedSheet={selectedSheet}
                onVisualizationGenerated={handleVisualizationGenerated}
              />
            )}

            {activeTab === 'visualization' && (
              <DataVisualization fileId={fileId} />
            )}

            {activeTab === 'data' && selectedSheet && (
              <DataTable sheetId={selectedSheet.id} />
            )}
          </Paper>
        </Grid>
      </Grid>

      {/* Additional Info Sections */}
      <Box sx={{ mt: 4 }}>
        <Typography variant="h6" gutterBottom>
          Analysis Tips
        </Typography>
        
        <Accordion>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography>Sample Questions You Can Ask</Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Typography variant="body2" paragraph>
              • "What are the top 5 products by sales?"
            </Typography>
            <Typography variant="body2" paragraph>
              • "Show me the trend of revenue over time"
            </Typography>
            <Typography variant="body2" paragraph>
              • "Which region has the highest customer satisfaction?"
            </Typography>
            <Typography variant="body2" paragraph>
              • "Compare the performance of different categories"
            </Typography>
            <Typography variant="body2" paragraph>
              • "What insights can you provide about this data?"
            </Typography>
          </AccordionDetails>
        </Accordion>

        <Accordion>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography>How to Get Better Results</Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Typography variant="body2" paragraph>
              • Be specific about what you want to analyze
            </Typography>
            <Typography variant="body2" paragraph>
              • Mention specific column names from your data
            </Typography>
            <Typography variant="body2" paragraph>
              • Ask for comparisons, trends, or correlations
            </Typography>
            <Typography variant="body2" paragraph>
              • Request specific chart types (bar, line, pie, etc.)
            </Typography>
          </AccordionDetails>
        </Accordion>
      </Box>
    </Box>
  );
};

export default AnalysisPage;