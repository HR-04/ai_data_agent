import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Paper,
  Alert,
  CircularProgress,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material';
import {
  BarChart,
  Line,
  PieChart,
  TableChart,
} from '@mui/icons-material';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar, Line as LineChart, Pie } from 'react-chartjs-2';
import { getQueryHistory } from '../services/api';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

const DataVisualization = ({ fileId }) => {
  const [visualizations, setVisualizations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedViz, setSelectedViz] = useState(0);

  useEffect(() => {
    loadVisualizations();
  }, [fileId]);

  const loadVisualizations = async () => {
    try {
      setLoading(true);
      const response = await getQueryHistory(fileId);
      
      // Extract visualizations from query history
      const vizData = response.queries
        .filter(query => query.chart_data || query.table_data)
        .map(query => ({
          id: query.id,
          question: query.user_question,
          type: query.chart_data ? 'chart' : 'table',
          data: query.chart_data || query.table_data,
          created_date: query.created_date,
        }));

      setVisualizations(vizData);
    } catch (err) {
      console.error('Error loading visualizations:', err);
    } finally {
      setLoading(false);
    }
  };

  const renderChart = (vizData) => {
    if (!vizData || !vizData.data) return null;

    const chartOptions = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'top',
        },
        title: {
          display: true,
          text: vizData.data.title || 'Chart',
        },
      },
    };

    switch (vizData.data.type) {
      case 'bar_chart':
        return (
          <Box sx={{ height: 400 }}>
            <Bar data={vizData.data.data} options={chartOptions} />
          </Box>
        );
      
      case 'line_chart':
        return (
          <Box sx={{ height: 400 }}>
            <LineChart data={vizData.data.data} options={chartOptions} />
          </Box>
        );
      
      case 'pie_chart':
        return (
          <Box sx={{ height: 400 }}>
            <Pie
              data={vizData.data.data}
              options={{
                ...chartOptions,
                plugins: {
                  ...chartOptions.plugins,
                  legend: {
                    position: 'right',
                  },
                },
              }}
            />
          </Box>
        );
      
      default:
        return (
          <Alert severity="info">
            Unsupported chart type: {vizData.data.type}
          </Alert>
        );
    }
  };

  const renderTable = (vizData) => {
    if (!vizData || !vizData.data || !vizData.data.columns || !vizData.data.rows) {
      return <Alert severity="warning">No table data available</Alert>;
    }

    return (
      <Box sx={{ overflow: 'auto', maxHeight: 400 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ backgroundColor: '#f5f5f5' }}>
              {vizData.data.columns.map((col, index) => (
                <th
                  key={index}
                  style={{
                    padding: '12px',
                    textAlign: 'left',
                    borderBottom: '2px solid #ddd',
                    fontWeight: 'bold',
                  }}
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {vizData.data.rows.map((row, rowIndex) => (
              <tr
                key={rowIndex}
                style={{
                  backgroundColor: rowIndex % 2 === 0 ? '#fafafa' : 'white',
                }}
              >
                {vizData.data.columns.map((col, colIndex) => (
                  <td
                    key={colIndex}
                    style={{
                      padding: '12px',
                      borderBottom: '1px solid #eee',
                    }}
                  >
                    {row[col] || ''}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Box>
    );
  };

  const getVizIcon = (type) => {
    switch (type) {
      case 'chart':
        return <BarChart />;
      case 'table':
        return <TableChart />;
      default:
        return <BarChart />;
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (visualizations.length === 0) {
    return (
      <Box sx={{ textAlign: 'center', py: 8 }}>
        <Typography variant="h6" color="text.secondary" gutterBottom>
          No visualizations yet
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Ask questions in the chat to generate charts and tables
        </Typography>
      </Box>
    );
  }

  const currentViz = visualizations[selectedViz];

  return (
    <Box sx={{ p: 2 }}>
      {/* Visualization Selector */}
      {visualizations.length > 1 && (
        <Box sx={{ mb: 3 }}>
          <Typography variant="h6" gutterBottom>
            Generated Visualizations
          </Typography>
          <ToggleButtonGroup
            value={selectedViz}
            exclusive
            onChange={(e, newValue) => newValue !== null && setSelectedViz(newValue)}
            size="small"
          >
            {visualizations.map((viz, index) => (
              <ToggleButton key={viz.id} value={index}>
                {getVizIcon(viz.type)}
                <Typography variant="caption" sx={{ ml: 1, maxWidth: 100 }} noWrap>
                  {viz.question}
                </Typography>
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        </Box>
      )}

      {/* Current Visualization */}
      {currentViz && (
        <Paper elevation={2} sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>
            {currentViz.question}
          </Typography>
          
          <Typography variant="caption" color="text.secondary" sx={{ mb: 2, display: 'block' }}>
            Generated on {new Date(currentViz.created_date).toLocaleString()}
          </Typography>

          {currentViz.type === 'chart' ? (
            renderChart(currentViz)
          ) : (
            renderTable(currentViz)
          )}
        </Paper>
      )}
    </Box>
  );
};

export default DataVisualization;