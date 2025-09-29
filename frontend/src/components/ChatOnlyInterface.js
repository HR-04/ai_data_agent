import React, { useState, useRef, useEffect, useCallback, memo } from 'react';
import {
  Box,
  TextField,
  IconButton,
  Typography,
  Paper,
  Alert,
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  Button,
  TableRow,
  Chip,
  Avatar,
  Tooltip,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  Divider,
  Card,
  CardContent,
  CardHeader,
  Grid,
  LinearProgress,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  List,
  ListItem,
  Stack,
  Badge,
} from '@mui/material';
import {
  Send as SendIcon,
  AttachFile as AttachFileIcon,
  Description as FileIcon,
  SmartToy as BotIcon,
  Person as PersonIcon,
  BarChart as BarChartIcon,
  ShowChart as LineChartIcon,
  PieChart as PieChartIcon,
  ScatterPlot as ScatterIcon,
  Timeline as TimelineIcon,
  DonutLarge as DonutIcon,
  TrendingUp as TrendingIcon,
  Analytics as AnalyticsIcon,
  Dashboard as DashboardIcon,
  BubbleChart as BubbleIcon,
  Visibility as VisualizationIcon,
  Assessment as ReportIcon,
  ExpandMore as ExpandMoreIcon,
  Warning as WarningIcon,
  CheckCircle as CheckIcon,
  Info as InfoIcon,
  TrendingDown as TrendingDownIcon,
} from '@mui/icons-material';
import { useDropzone } from 'react-dropzone';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip as ChartTooltip,
  Legend,
} from 'chart.js';
import { Bar, Line, Pie, Doughnut, Scatter, Bubble } from 'react-chartjs-2';
import { uploadFile, askQuestion, generateAllCharts, generateAnalysisReport, handleApiError } from '../services/api';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  ChartTooltip,
  Legend
);

const ChatOnlyInterface = () => {
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [attachedFile, setAttachedFile] = useState(null);
  const [vizMenuAnchor, setVizMenuAnchor] = useState(null);
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);

  const chartTypes = [
    { name: 'Analysis Report', icon: ReportIcon, prompt: 'Generate comprehensive analysis report', summary: 'Detailed data analysis with insights and quality assessment' },
    { name: 'Show Every Chart', icon: DashboardIcon, prompt: 'Show every chart type available for this data', summary: 'Display all visualization types at once' },
    { name: 'Bar Chart', icon: BarChartIcon, prompt: 'Create a bar chart', summary: 'Compare categories with vertical bars' },
    { name: 'Line Chart', icon: LineChartIcon, prompt: 'Create a line chart', summary: 'Show trends over time with connected points' },
    { name: 'Pie Chart', icon: PieChartIcon, prompt: 'Create a pie chart', summary: 'Display parts of a whole as slices' },
    { name: 'Scatter Plot', icon: ScatterIcon, prompt: 'Create a scatter plot', summary: 'Show correlation between two variables' },
    { name: 'Area Chart', icon: TimelineIcon, prompt: 'Create an area chart', summary: 'Line chart with filled area below' },
    { name: 'Donut Chart', icon: DonutIcon, prompt: 'Create a donut chart', summary: 'Pie chart with hollow center' },
    { name: 'Horizontal Bar', icon: TrendingIcon, prompt: 'Create a horizontal bar chart', summary: 'Compare categories with horizontal bars' },
    { name: 'Stacked Bar', icon: AnalyticsIcon, prompt: 'Create a stacked bar chart', summary: 'Show multiple data series stacked' },
    { name: 'Multi-Line', icon: AnalyticsIcon, prompt: 'Create a multi-line chart', summary: 'Compare multiple trends on same chart' },
    { name: 'Bubble Chart', icon: BubbleIcon, prompt: 'Create a bubble chart', summary: 'Three-dimensional data with bubble sizes' },
  ];

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const onDrop = useCallback(async (acceptedFiles) => {
    if (acceptedFiles.length === 0) return;

    const file = acceptedFiles[0];
    
    // Validate file type
    const validTypes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
    ];
    
    if (!validTypes.includes(file.type)) {
      setError('Please upload only Excel files (.xlsx or .xls)');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const response = await uploadFile(file);

      setAttachedFile({
        id: response.data.file_id,
        name: file.name,
        info: response.data.file_info,
        sheets: response.data.sheets
      });

      setError(null);

    } catch (err) {
      const errorInfo = handleApiError(err);
      setError(errorInfo.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
      'application/vnd.ms-excel': ['.xls'],
    },
    multiple: false,
    noClick: true,
  });

  const handleAttachClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback((event) => {
    const files = event.target.files;
    if (files && files.length > 0) {
      onDrop([files[0]]);
    }
    // Reset the file input
    event.target.value = '';
  }, [onDrop]);

  const handleVizClick = useCallback((event) => {
    setVizMenuAnchor(event.currentTarget);
  }, []);

  const handleVizClose = useCallback(() => {
    setVizMenuAnchor(null);
  }, []);

  const handleChartSelect = useCallback(async (chartPrompt, chartName) => {
    setVizMenuAnchor(null);
    
    // Handle special chart types that generate automatically
    if (chartName === 'Show Every Chart' || chartName === 'Analysis Report') {
      if (!attachedFile) {
        setError('Please attach an Excel file first');
        return;
      }

      try {
        setLoading(true);
        setError(null);

        // Add a user message
        const userMessage = {
          id: Date.now(),
          type: 'user',
          content: chartName === 'Analysis Report' 
            ? 'Generate comprehensive analysis report for this data'
            : 'Show me all available chart types for this data',
        };
        setMessages(prev => [...prev, userMessage]);

        let response;
        if (chartName === 'Analysis Report') {
          // Call the analysis report API
          response = await generateAnalysisReport(attachedFile.id);
          
          const aiMessage = {
            id: Date.now() + 1,
            type: 'assistant', 
            content: response.data.message || 'Here is the comprehensive analysis report for your data:',
            analysis_report: response.data.analysis_report,
            sample_charts: response.data.sample_charts
          };
          setMessages(prev => [...prev, aiMessage]);
        } else {
          // Call the generate all charts API
          response = await generateAllCharts(attachedFile.id);
          console.log('Generate All Charts Response:', response.data); // Debug log
          
          const aiMessage = {
            id: Date.now() + 1,
            type: 'assistant', 
            content: response.data.message || 'Here are all available chart types for your data:',
            chart_data: response.data.chart_data
          };
          setMessages(prev => [...prev, aiMessage]);
        }

      } catch (err) {
        const errorInfo = handleApiError(err);
        setError(errorInfo.message);
        
        const errorMessage = {
          id: Date.now() + 1,
          type: 'assistant',
          content: 'Sorry, I encountered an error while processing your request. Please try again.',
          isError: true
        };
        setMessages(prev => [...prev, errorMessage]);
      } finally {
        setLoading(false);
      }
    } else {
      // Handle regular chart selection - just set the input text
      setInputText(chartPrompt);
    }
  }, [attachedFile, generateAllCharts, generateAnalysisReport, handleApiError]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!inputText.trim() || loading) return;

    if (!attachedFile) {
      setError('Please attach an Excel file first');
      return;
    }

    const userMessage = {
      id: Date.now(),
      type: 'user',
      content: inputText.trim(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInputText('');
    setLoading(true);
    setError(null);

    try {
      const response = await askQuestion(
        userMessage.content,
        attachedFile.id
      );

      const aiMessage = {
        id: Date.now() + 1,
        type: 'ai',
        content: response.response,
        chart_data: response.chart_data,
        table_data: response.table_data,
      };

      setMessages(prev => [...prev, aiMessage]);

    } catch (err) {
      const errorInfo = handleApiError(err);
      setError(errorInfo.message);
      
      const errorMessage = {
        id: Date.now() + 1,
        type: 'ai',
        content: `Sorry, I encountered an error: ${errorInfo.message}`,
        isError: true,
      };
      
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const handleFilePreview = () => {
    // Preview functionality removed per user request
  };

  const renderChart = (chartData) => {
    console.log('renderChart called with:', chartData); // Debug log
    if (!chartData) return null;

    // Handle "all_charts" type - render multiple charts
    if (chartData.type === 'all_charts' && chartData.charts && Array.isArray(chartData.charts)) {
      console.log('Rendering all charts, charts array:', chartData.charts); // Debug log
      return (
        <Box sx={{ mb: 2 }}>
          <Typography variant="h6" sx={{ color: '#e0e0e0', mb: 2, textAlign: 'center' }}>
            📊 All Available Charts
          </Typography>
          <Box sx={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', 
            gap: 2 
          }}>
            {chartData.charts.filter(chart => chart && chart.data).map((chart, index) => (
              <Box key={index}>
                {renderSingleChart(chart)}
              </Box>
            ))}
          </Box>
        </Box>
      );
    }

    // Handle single chart
    return renderSingleChart(chartData);
  };

  const renderSingleChart = (chartData) => {
    if (!chartData || !chartData.data) return null;

    const chartOptions = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { 
          position: 'top',
          labels: {
            color: '#e0e0e0'
          }
        },
        title: { 
          display: !!chartData.title, 
          text: chartData.title || '',
          color: '#e0e0e0'
        },
      },
      scales: chartData.chart_type === 'pie_chart' || chartData.chart_type === 'donut_chart' ? {} : {
        x: {
          ticks: { color: '#e0e0e0' },
          grid: { color: '#444' },
          ...(chartData.options?.scales?.x || {})
        },
        y: {
          ticks: { color: '#e0e0e0' },
          grid: { color: '#444' },
          ...(chartData.options?.scales?.y || {})
        }
      },
      ...(chartData.options || {})
    };

    const ChartComponent = {
      'bar_chart': Bar,
      'line_chart': Line,
      'pie_chart': Pie,
      'scatter_plot': Scatter,
      'area_chart': Line, // Area chart uses Line component with fill
      'donut_chart': Doughnut,
      'horizontal_bar': Bar,
      'stacked_bar': Bar,
      'multi_line': Line,
      'bubble_chart': Bubble
    }[chartData.type || chartData.chart_type];

    if (!ChartComponent) return null;

    return (
      <Box sx={{ 
        height: 300, 
        mb: 2, 
        p: 2, 
        bgcolor: '#2a2a2a', 
        borderRadius: 2,
        border: '1px solid #444'
      }}>
        <ChartComponent data={chartData.data} options={chartOptions} />
      </Box>
    );
  };

  const renderAnalysisReport = (reportData) => {
    if (!reportData) return null;

    const { file_info, data_overview, columns_analysis, data_quality, recommendations } = reportData;

    return (
      <Box sx={{ mb: 3 }}>
        <Typography variant="h5" sx={{ color: '#e0e0e0', mb: 3, display: 'flex', alignItems: 'center' }}>
          <ReportIcon sx={{ mr: 1, color: '#2563eb' }} />
          📊 Comprehensive Data Analysis Report
        </Typography>

        {/* File Overview */}
        <Card sx={{ mb: 3, bgcolor: '#2a2a2a', border: '1px solid #444' }}>
          <CardHeader 
            title="📁 File Overview" 
            sx={{ color: '#e0e0e0', bgcolor: '#1a1a1a' }}
          />
          <CardContent>
            <Grid container spacing={2}>
              <Grid item xs={12} md={4}>
                <Typography variant="body2" color="#b0b0b0">Filename</Typography>
                <Typography variant="body1" color="#e0e0e0" fontWeight="bold">{file_info.filename}</Typography>
              </Grid>
              <Grid item xs={12} md={4}>
                <Typography variant="body2" color="#b0b0b0">Sheet</Typography>
                <Typography variant="body1" color="#e0e0e0" fontWeight="bold">{file_info.sheet_name}</Typography>
              </Grid>
              <Grid item xs={12} md={4}>
                <Typography variant="body2" color="#b0b0b0">Size</Typography>
                <Typography variant="body1" color="#e0e0e0" fontWeight="bold">{file_info.file_size}</Typography>
              </Grid>
            </Grid>
          </CardContent>
        </Card>

        {/* Data Overview */}
        <Card sx={{ mb: 3, bgcolor: '#2a2a2a', border: '1px solid #444' }}>
          <CardHeader 
            title="📈 Data Overview" 
            sx={{ color: '#e0e0e0', bgcolor: '#1a1a1a' }}
          />
          <CardContent>
            <Grid container spacing={3}>
              <Grid item xs={6} md={3}>
                <Box sx={{ textAlign: 'center' }}>
                  <Typography variant="h4" color="#2563eb" fontWeight="bold">
                    {data_overview.total_rows.toLocaleString()}
                  </Typography>
                  <Typography variant="body2" color="#b0b0b0">Total Rows</Typography>
                </Box>
              </Grid>
              <Grid item xs={6} md={3}>
                <Box sx={{ textAlign: 'center' }}>
                  <Typography variant="h4" color="#2563eb" fontWeight="bold">
                    {data_overview.total_columns}
                  </Typography>
                  <Typography variant="body2" color="#b0b0b0">Total Columns</Typography>
                </Box>
              </Grid>
              <Grid item xs={6} md={3}>
                <Box sx={{ textAlign: 'center' }}>
                  <Typography variant="h4" color="#10b981" fontWeight="bold">
                    {data_quality.overall_completeness}%
                  </Typography>
                  <Typography variant="body2" color="#b0b0b0">Data Completeness</Typography>
                </Box>
              </Grid>
              <Grid item xs={6} md={3}>
                <Box sx={{ textAlign: 'center' }}>
                  <Typography variant="h4" color="#f59e0b" fontWeight="bold">
                    {data_quality.dirty_rows.toLocaleString()}
                  </Typography>
                  <Typography variant="body2" color="#b0b0b0">Incomplete Rows</Typography>
                </Box>
              </Grid>
            </Grid>
          </CardContent>
        </Card>

        {/* Data Quality Assessment */}
        <Card sx={{ mb: 3, bgcolor: '#2a2a2a', border: '1px solid #444' }}>
          <CardHeader 
            title="🔍 Data Quality Assessment" 
            sx={{ color: '#e0e0e0', bgcolor: '#1a1a1a' }}
          />
          <CardContent>
            <Box sx={{ mb: 2 }}>
              <Typography variant="body2" color="#b0b0b0" gutterBottom>
                Overall Data Completeness
              </Typography>
              <LinearProgress 
                variant="determinate" 
                value={data_quality.overall_completeness} 
                sx={{ 
                  height: 8, 
                  borderRadius: 4,
                  bgcolor: '#444',
                  '& .MuiLinearProgress-bar': {
                    bgcolor: data_quality.overall_completeness > 80 ? '#10b981' : 
                           data_quality.overall_completeness > 60 ? '#f59e0b' : '#ef4444'
                  }
                }} 
              />
              <Typography variant="caption" color="#b0b0b0">
                {data_quality.completeness_ratio} cells complete
              </Typography>
            </Box>
            <Grid container spacing={2}>
              <Grid item xs={6}>
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  <CheckIcon sx={{ color: '#10b981', mr: 1 }} />
                  <Typography color="#e0e0e0">Clean Rows: {data_quality.clean_rows.toLocaleString()}</Typography>
                </Box>
              </Grid>
              <Grid item xs={6}>
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  <WarningIcon sx={{ color: '#f59e0b', mr: 1 }} />
                  <Typography color="#e0e0e0">Incomplete Rows: {data_quality.dirty_rows.toLocaleString()}</Typography>
                </Box>
              </Grid>
            </Grid>
          </CardContent>
        </Card>

        {/* Columns Analysis */}
        <Card sx={{ mb: 3, bgcolor: '#2a2a2a', border: '1px solid #444' }}>
          <CardHeader 
            title="📋 Columns Analysis" 
            sx={{ color: '#e0e0e0', bgcolor: '#1a1a1a' }}
          />
          <CardContent>
            {columns_analysis && Array.isArray(columns_analysis) ? columns_analysis.map((col, index) => (
              <Accordion key={index} sx={{ bgcolor: '#333', mb: 1, '&:before': { display: 'none' } }}>
                <AccordionSummary expandIcon={<ExpandMoreIcon sx={{ color: '#e0e0e0' }} />}>
                  <Box sx={{ display: 'flex', alignItems: 'center', width: '100%' }}>
                    <Typography sx={{ color: '#e0e0e0', fontWeight: 'bold', mr: 2 }}>
                      {col.column_name}
                    </Typography>
                    <Chip 
                      label={col.data_type} 
                      size="small" 
                      sx={{ mr: 1, bgcolor: '#2563eb', color: '#fff' }} 
                    />
                    {col.data_issues && Array.isArray(col.data_issues) && col.data_issues.length > 0 && (
                      <Badge badgeContent={col.data_issues.length} color="warning">
                        <WarningIcon sx={{ color: '#f59e0b' }} />
                      </Badge>
                    )}
                  </Box>
                </AccordionSummary>
                <AccordionDetails>
                  <Grid container spacing={2}>
                    <Grid item xs={12} md={6}>
                      <Typography variant="body2" color="#b0b0b0">Data Statistics</Typography>
                      <List dense>
                        <ListItem sx={{ py: 0 }}>
                          <Typography variant="body2" color="#e0e0e0">
                            Non-null: {col.non_null_count} ({100 - col.null_percentage}%)
                          </Typography>
                        </ListItem>
                        <ListItem sx={{ py: 0 }}>
                          <Typography variant="body2" color="#e0e0e0">
                            Missing: {col.null_count} ({col.null_percentage}%)
                          </Typography>
                        </ListItem>
                        <ListItem sx={{ py: 0 }}>
                          <Typography variant="body2" color="#e0e0e0">
                            Unique values: {col.unique_count} ({col.uniqueness_percentage}%)
                          </Typography>
                        </ListItem>
                      </List>
                    </Grid>
                    <Grid item xs={12} md={6}>
                      <Typography variant="body2" color="#b0b0b0">Sample Values</Typography>
                      <Stack direction="row" spacing={1} flexWrap="wrap" sx={{ mt: 1 }}>
                        {col.sample_values && Array.isArray(col.sample_values) ? col.sample_values.slice(0, 3).map((val, i) => (
                          <Chip 
                            key={i} 
                            label={val && val.toString && val.toString().length > 20 ? val.toString().substring(0, 20) + '...' : val || ''} 
                            size="small" 
                            variant="outlined"
                            sx={{ color: '#e0e0e0', borderColor: '#666' }}
                          />
                        )) : null}
                      </Stack>
                      {col.data_issues && Array.isArray(col.data_issues) && col.data_issues.length > 0 && (
                        <Box sx={{ mt: 2 }}>
                          <Typography variant="body2" color="#f59e0b">Data Issues:</Typography>
                          {col.data_issues.map((issue, i) => (
                            <Typography key={i} variant="caption" color="#f59e0b" display="block">
                              • {issue}
                            </Typography>
                          ))}
                        </Box>
                      )}
                    </Grid>
                  </Grid>
                </AccordionDetails>
              </Accordion>
            )) : (
              <Typography sx={{ color: '#e0e0e0', textAlign: 'center', py: 2 }}>
                No columns analysis available
              </Typography>
            )}
          </CardContent>
        </Card>

        {/* Recommendations */}
        {recommendations && Array.isArray(recommendations) && recommendations.length > 0 && (
          <Card sx={{ mb: 3, bgcolor: '#2a2a2a', border: '1px solid #444' }}>
            <CardHeader 
              title="💡 Recommendations" 
              sx={{ color: '#e0e0e0', bgcolor: '#1a1a1a' }}
            />
            <CardContent>
              {recommendations.map((rec, index) => (
                <Box key={index} sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                  <InfoIcon sx={{ color: '#2563eb', mr: 1 }} />
                  <Typography variant="body2" color="#e0e0e0">{rec}</Typography>
                </Box>
              ))}
            </CardContent>
          </Card>
        )}
      </Box>
    );
  };

  const renderTable = (tableData) => {
    if (!tableData || !tableData.columns || !tableData.rows || 
        !Array.isArray(tableData.columns) || !Array.isArray(tableData.rows)) return null;

    return (
      <TableContainer 
        component={Paper} 
        sx={{ 
          maxHeight: 300, 
          mb: 2, 
          bgcolor: '#2a2a2a',
          border: '1px solid #444'
        }}
      >
        <Table stickyHeader size="small">
          <TableHead>
            <TableRow>
              {tableData.columns.map((col, index) => (
                <TableCell 
                  key={index} 
                  sx={{ 
                    fontWeight: 'bold', 
                    bgcolor: '#1a1a1a',
                    color: '#e0e0e0',
                    borderBottom: '1px solid #444'
                  }}
                >
                  {col}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {tableData.rows.slice(0, 10).map((row, rowIndex) => (
              <TableRow key={rowIndex}>
                {tableData.columns.map((col, colIndex) => (
                  <TableCell 
                    key={colIndex}
                    sx={{ 
                      color: '#e0e0e0',
                      borderBottom: '1px solid #444',
                      bgcolor: '#2a2a2a'
                    }}
                  >
                    {row[col] || ''}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    );
  };

  const MessageBubble = memo(({ message }) => {
    const isUser = message.type === 'user';
    
    return (
      <Box
        sx={{
          display: 'flex',
          justifyContent: isUser ? 'flex-end' : 'flex-start',
          mb: 2,
          px: 2,
        }}
      >
        {!isUser && (
          <Avatar 
            sx={{ 
              bgcolor: '#333', 
              color: '#e0e0e0', 
              mr: 1, 
              mt: 0.5,
              width: 32,
              height: 32
            }}
          >
            <BotIcon fontSize="small" />
          </Avatar>
        )}
        
        <Box sx={{ maxWidth: '70%' }}>
          <Paper
            elevation={1}
            sx={{
              p: 2,
              bgcolor: isUser ? '#2563eb' : '#2a2a2a',
              color: isUser ? '#fff' : '#e0e0e0',
              borderRadius: 3,
              ...(isUser && {
                borderBottomRightRadius: 1,
              }),
              ...(!isUser && {
                borderBottomLeftRadius: 1,
                border: '1px solid #444'
              }),
            }}
          >
            <Box sx={{ 
              textAlign: 'left',
              '& h1, & h2, & h3': { color: '#e0e0e0', mb: 1, textAlign: 'left' },
              '& p': { mb: 1, textAlign: 'left' },
              '& ul, & ol': { pl: 2, mb: 1, textAlign: 'left' },
              '& strong': { fontWeight: 'bold' },
              '& table': {
                borderCollapse: 'collapse',
                width: '100%',
                mb: 1,
                border: '1px solid #444'
              },
              '& th, & td': {
                border: '1px solid #444',
                padding: '8px 12px',
                textAlign: 'left'
              },
              '& th': {
                backgroundColor: '#1a1a1a',
                fontWeight: 'bold',
                color: '#e0e0e0'
              },
              '& td': {
                color: '#e0e0e0'
              }
            }}>
              {isUser ? (
                <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>
                  {message.content}
                </Typography>
              ) : (
                <ReactMarkdown 
                  remarkPlugins={[remarkGfm]}
                  components={{
                    table: ({ children, ...props }) => (
                      <TableContainer component={Paper} sx={{ mt: 2, mb: 2, bgcolor: '#2a2a2a' }}>
                        <Table size="small" {...props}>
                          {children}
                        </Table>
                      </TableContainer>
                    ),
                    thead: ({ children, ...props }) => (
                      <TableHead {...props}>
                        {children}
                      </TableHead>
                    ),
                    tbody: ({ children, ...props }) => (
                      <TableBody {...props}>
                        {children}
                      </TableBody>
                    ),
                    tr: ({ children, ...props }) => (
                      <TableRow {...props}>
                        {children}
                      </TableRow>
                    ),
                    th: ({ children, ...props }) => (
                      <TableCell 
                        component="th"
                        sx={{ 
                          color: '#e0e0e0',
                          fontWeight: 'bold',
                          bgcolor: '#333',
                          borderBottom: '2px solid #555'
                        }}
                        {...props}
                      >
                        {children}
                      </TableCell>
                    ),
                    td: ({ children, ...props }) => (
                      <TableCell 
                        sx={{ 
                          color: '#e0e0e0',
                          borderBottom: '1px solid #444'
                        }}
                        {...props}
                      >
                        {children}
                      </TableCell>
                    ),
                    p: ({ children, ...props }) => (
                      <Typography variant="body1" sx={{ mb: 1, textAlign: 'left' }} {...props}>
                        {children}
                      </Typography>
                    ),
                    h1: ({ children, ...props }) => (
                      <Typography variant="h5" sx={{ mb: 1, mt: 2, textAlign: 'left', fontWeight: 'bold' }} {...props}>
                        {children}
                      </Typography>
                    ),
                    h2: ({ children, ...props }) => (
                      <Typography variant="h6" sx={{ mb: 1, mt: 1.5, textAlign: 'left', fontWeight: 'bold' }} {...props}>
                        {children}
                      </Typography>
                    ),
                    h3: ({ children, ...props }) => (
                      <Typography variant="subtitle1" sx={{ mb: 1, mt: 1, textAlign: 'left', fontWeight: 'bold' }} {...props}>
                        {children}
                      </Typography>
                    ),
                    ul: ({ children, ...props }) => (
                      <Box component="ul" sx={{ textAlign: 'left', pl: 2 }} {...props}>
                        {children}
                      </Box>
                    ),
                    ol: ({ children, ...props }) => (
                      <Box component="ol" sx={{ textAlign: 'left', pl: 2 }} {...props}>
                        {children}
                      </Box>
                    ),
                    li: ({ children, ...props }) => (
                      <Box component="li" sx={{ mb: 0.5 }} {...props}>
                        {children}
                      </Box>
                    ),
                    pre: ({ children, ...props }) => (
                      <Box 
                        component="pre" 
                        sx={{ 
                          bgcolor: '#1a1a1a', 
                          color: '#e0e0e0', 
                          p: 2, 
                          borderRadius: 2,
                          overflow: 'auto',
                          fontSize: '0.9em',
                          my: 1
                        }} 
                        {...props}
                      >
                        {children}
                      </Box>
                    )
                  }}
                >
                  {message.content}
                </ReactMarkdown>
              )}
            </Box>
            
            {message.isError && (
              <Alert severity="error" sx={{ mt: 1, bgcolor: '#5a1a1a' }}>
                Error occurred. Please try again.
              </Alert>
            )}
          </Paper>
          
          {/* Render charts, tables, and analysis reports only for AI messages */}
          {!isUser && (
            <Box sx={{ mt: 1 }}>
              {message.analysis_report && renderAnalysisReport(message.analysis_report)}
              {message.sample_charts && message.sample_charts.length > 0 && (
                <Box sx={{ mt: 2 }}>
                  <Typography variant="h6" sx={{ color: '#e0e0e0', mb: 2 }}>
                    📊 Sample Visualizations
                  </Typography>
                  <Box sx={{ 
                    display: 'grid', 
                    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', 
                    gap: 2 
                  }}>
                    {message.sample_charts && Array.isArray(message.sample_charts) ? message.sample_charts.map((chart, index) => (
                      <Box key={index}>
                        {renderSingleChart(chart)}
                      </Box>
                    )) : null}
                  </Box>
                </Box>
              )}
              {message.chart_data && renderChart(message.chart_data)}
              {message.table_data && renderTable(message.table_data)}
            </Box>
          )}
        </Box>
        
        {isUser && (
          <Avatar 
            sx={{ 
              bgcolor: '#2563eb', 
              color: '#fff', 
              ml: 1, 
              mt: 0.5,
              width: 32,
              height: 32
            }}
          >
            <PersonIcon fontSize="small" />
          </Avatar>
        )}
      </Box>
    );
  });

  return (
    <Box 
      sx={{ 
        height: '100vh', 
        display: 'flex', 
        flexDirection: 'column',
        bgcolor: '#1a1a1a',
        color: '#e0e0e0'
      }}
    >
      {/* Professional Header */}
      <Paper 
        elevation={3}
        sx={{ 
          p: 3, 
          borderBottom: '1px solid #444',
          bgcolor: 'linear-gradient(135deg, #1a1a1a 0%, #2a2a2a 100%)',
          position: 'sticky',
          top: 0,
          zIndex: 10,
          borderRadius: 0
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <Box 
              sx={{ 
                background: 'linear-gradient(135deg, #2563eb 0%, #3b82f6 100%)',
                borderRadius: 2,
                p: 1,
                mr: 2
              }}
            >
              <AnalyticsIcon sx={{ color: '#fff', fontSize: 28 }} />
            </Box>
            <Box>
              <Typography variant="h5" sx={{ color: '#e0e0e0', fontWeight: 'bold' }}>
                AI Data Analytics Platform
              </Typography>
              <Typography variant="body2" sx={{ color: '#b0b0b0' }}>
                Intelligent Excel Analysis & Visualization
              </Typography>
            </Box>
          </Box>
          
          {attachedFile && (
            <Chip
              icon={<FileIcon />}
              label={attachedFile.name}
              variant="outlined"
              sx={{ 
                color: '#10b981', 
                borderColor: '#10b981',
                bgcolor: 'rgba(16, 185, 129, 0.1)'
              }}
            />
          )}
        </Box>
      </Paper>

      {/* Scrollable Messages Area */}
      <Box 
        sx={{ 
          flex: 1, 
          overflow: 'auto',
          py: 2,
          ...(isDragActive && {
            bgcolor: 'rgba(37, 99, 235, 0.1)',
            border: '2px dashed #2563eb',
          })
        }}
        {...getRootProps()}
      >
        <input {...getInputProps()} />
        {messages.length === 0 && !attachedFile && (
          <Box 
            sx={{ 
              display: 'flex', 
              flexDirection: 'column', 
              alignItems: 'center', 
              justifyContent: 'center', 
              height: '100%',
              textAlign: 'center',
              px: 4
            }}
          >
            <Box 
              sx={{ 
                background: 'linear-gradient(135deg, #2563eb 0%, #3b82f6 100%)',
                borderRadius: '50%',
                p: 3,
                mb: 3
              }}
            >
              <AnalyticsIcon sx={{ color: '#fff', fontSize: 48 }} />
            </Box>
            
            <Typography variant="h4" sx={{ mb: 2, color: '#e0e0e0', fontWeight: 'bold' }}>
              Welcome to AI Data Analytics
            </Typography>
            <Typography variant="h6" sx={{ mb: 3, color: '#b0b0b0', maxWidth: 600 }}>
              Transform your Excel data into actionable insights with AI-powered analysis, 
              automated reporting, and intelligent visualizations.
            </Typography>
            
            <Grid container spacing={3} sx={{ mb: 4, maxWidth: 800 }}>
              <Grid item xs={12} md={4}>
                <Card sx={{ bgcolor: '#2a2a2a', border: '1px solid #444', textAlign: 'center', p: 2 }}>
                  <ReportIcon sx={{ color: '#2563eb', fontSize: 40, mb: 1 }} />
                  <Typography variant="h6" color="#e0e0e0">Smart Analysis</Typography>
                  <Typography variant="body2" color="#b0b0b0">
                    Comprehensive data quality assessment and insights
                  </Typography>
                </Card>
              </Grid>
              <Grid item xs={12} md={4}>
                <Card sx={{ bgcolor: '#2a2a2a', border: '1px solid #444', textAlign: 'center', p: 2 }}>
                  <DashboardIcon sx={{ color: '#10b981', fontSize: 40, mb: 1 }} />
                  <Typography variant="h6" color="#e0e0e0">Rich Visualizations</Typography>
                  <Typography variant="body2" color="#b0b0b0">
                    10+ chart types with automatic generation
                  </Typography>
                </Card>
              </Grid>
              <Grid item xs={12} md={4}>
                <Card sx={{ bgcolor: '#2a2a2a', border: '1px solid #444', textAlign: 'center', p: 2 }}>
                  <BotIcon sx={{ color: '#f59e0b', fontSize: 40, mb: 1 }} />
                  <Typography variant="h6" color="#e0e0e0">AI Conversation</Typography>
                  <Typography variant="body2" color="#b0b0b0">
                    Natural language queries about your data
                  </Typography>
                </Card>
              </Grid>
            </Grid>
            
            <Button
              variant="contained"
              size="large"
              startIcon={<AttachFileIcon />}
              onClick={handleAttachClick}
              sx={{
                bgcolor: '#2563eb',
                color: '#fff',
                px: 4,
                py: 1.5,
                fontSize: '1.1rem',
                '&:hover': { bgcolor: '#1d4ed8' }
              }}
            >
              Upload Excel File to Start
            </Button>
            <Typography variant="caption" sx={{ mt: 2, color: '#666' }}>
              Supports .xlsx and .xls files • Drag & drop enabled
            </Typography>
          </Box>
        )}

        {messages.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}

        {loading && (
          <Box sx={{ display: 'flex', justifyContent: 'flex-start', px: 2, mb: 2 }}>
            <Avatar 
              sx={{ 
                bgcolor: '#333', 
                color: '#e0e0e0', 
                mr: 1, 
                width: 32,
                height: 32
              }}
            >
              <BotIcon fontSize="small" />
            </Avatar>
            <Paper
              elevation={1}
              sx={{
                p: 2,
                bgcolor: '#2a2a2a',
                color: '#e0e0e0',
                borderRadius: 3,
                borderBottomLeftRadius: 1,
                border: '1px solid #444',
                display: 'flex',
                alignItems: 'center'
              }}
            >
              <CircularProgress size={16} sx={{ mr: 1, color: '#2563eb' }} />
              <Typography variant="body2">Thinking...</Typography>
            </Paper>
          </Box>
        )}

        <div ref={messagesEndRef} />
      </Box>

      {/* Fixed Input Area */}
      <Box 
        sx={{ 
          p: 2, 
          borderTop: '1px solid #444',
          bgcolor: '#1a1a1a',
          position: 'sticky',
          bottom: 0,
          zIndex: 10
        }}
      >
        {error && (
          <Alert 
            severity="error" 
            sx={{ mb: 2, bgcolor: '#5a1a1a', color: '#fff' }}
            onClose={() => setError(null)}
          >
            {error}
          </Alert>
        )}

        {attachedFile && (
          <Box sx={{ mb: 2 }}>
            <Chip
              icon={<FileIcon />}
              label={`📎 ${attachedFile.name}`}
              onDelete={() => setAttachedFile(null)}
              sx={{
                bgcolor: '#2a2a2a',
                color: '#e0e0e0',
                border: '1px solid #444',
                '& .MuiChip-deleteIcon': { color: '#e0e0e0' },
                '&:hover': { bgcolor: '#333' }
              }}
            />
          </Box>
        )}

        <form onSubmit={handleSubmit}>
          <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 1 }}>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".xlsx,.xls"
              style={{ display: 'none' }}
            />
            
            <Tooltip title="Attach Excel file">
              <IconButton
                onClick={handleAttachClick}
                disabled={loading}
                sx={{ 
                  color: '#e0e0e0',
                  '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.1)' }
                }}
              >
                <AttachFileIcon />
              </IconButton>
            </Tooltip>

            <Tooltip title="Visualization Charts">
              <IconButton
                onClick={handleVizClick}
                disabled={loading || !attachedFile}
                sx={{ 
                  color: attachedFile ? '#2563eb' : '#666',
                  '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.1)' }
                }}
              >
                <VisualizationIcon />
              </IconButton>
            </Tooltip>

            <TextField
              fullWidth
              multiline
              maxRows={4}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={attachedFile ? "Ask me anything about your Excel data..." : "Please attach an Excel file first"}
              disabled={loading || !attachedFile}
              variant="outlined"
              sx={{
                '& .MuiOutlinedInput-root': {
                  bgcolor: '#2a2a2a',
                  color: '#e0e0e0',
                  borderRadius: 3,
                  '& fieldset': { borderColor: '#444' },
                  '&:hover fieldset': { borderColor: '#666' },
                  '&.Mui-focused fieldset': { borderColor: '#2563eb' },
                },
                '& .MuiInputBase-input::placeholder': {
                  color: '#999',
                  opacity: 1
                }
              }}
            />

            <IconButton
              type="submit"
              disabled={!inputText.trim() || loading || !attachedFile}
              sx={{
                bgcolor: '#2563eb',
                color: '#fff',
                '&:hover': { bgcolor: '#1d4ed8' },
                '&:disabled': { 
                  bgcolor: '#444', 
                  color: '#999' 
                }
              }}
            >
              <SendIcon />
            </IconButton>
          </Box>
        </form>

        {/* Visualization Menu */}
        <Menu
          anchorEl={vizMenuAnchor}
          open={Boolean(vizMenuAnchor)}
          onClose={handleVizClose}
          PaperProps={{
            sx: {
              bgcolor: '#2a2a2a',
              border: '1px solid #444',
              maxHeight: 400,
              width: 300
            }
          }}
        >
          <Typography variant="subtitle2" sx={{ px: 2, py: 1, color: '#e0e0e0', fontWeight: 'bold' }}>
            📊 Chart Types
          </Typography>
          <Divider sx={{ borderColor: '#444' }} />
          {chartTypes.map((chart, index) => {
            const IconComponent = chart.icon;
            return (
              <MenuItem 
                key={index}
                onClick={() => handleChartSelect(chart.prompt, chart.name)}
                sx={{ 
                  color: '#e0e0e0',
                  '&:hover': { bgcolor: '#333' },
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  py: 1.5
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}>
                  <ListItemIcon sx={{ color: '#2563eb', minWidth: 32 }}>
                    <IconComponent fontSize="small" />
                  </ListItemIcon>
                  <ListItemText 
                    primary={chart.name}
                    sx={{ color: '#e0e0e0' }}
                  />
                </Box>
                <Typography variant="caption" sx={{ color: '#b0b0b0', ml: 4 }}>
                  {chart.summary}
                </Typography>
              </MenuItem>
            );
          })}
        </Menu>
      </Box>
    </Box>
  );
};

export default ChatOnlyInterface;