import React from 'react';
import {
  Box,
  Typography,
  Paper,
  Divider,
  Chip,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  ListItemIcon,
  Accordion,
  AccordionSummary,
  AccordionDetails,
} from '@mui/material';
import {
  TableChart as SheetIcon,
  ExpandMore as ExpandMoreIcon,
  Info as InfoIcon,
  Storage as DataIcon,
} from '@mui/icons-material';

const FileInfoPanel = ({ fileInfo, selectedSheet, onSheetSelect }) => {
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

  const getDataTypeColor = (type) => {
    if (type.includes('int') || type.includes('float')) return 'primary';
    if (type.includes('object') || type.includes('string')) return 'secondary';
    if (type.includes('bool')) return 'success';
    if (type.includes('datetime')) return 'warning';
    return 'default';
  };

  return (
    <Box>
      {/* File Information */}
      <Paper elevation={2} sx={{ p: 3, mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
          <InfoIcon sx={{ mr: 1 }} />
          <Typography variant="h6">File Information</Typography>
        </Box>
        
        <Box sx={{ mb: 2 }}>
          <Typography variant="body2" color="text.secondary">
            File Size
          </Typography>
          <Typography variant="body1">
            {formatFileSize(fileInfo.file_size)}
          </Typography>
        </Box>

        <Box sx={{ mb: 2 }}>
          <Typography variant="body2" color="text.secondary">
            Uploaded
          </Typography>
          <Typography variant="body1">
            {formatDate(fileInfo.upload_date)}
          </Typography>
        </Box>

        <Box sx={{ mb: 2 }}>
          <Typography variant="body2" color="text.secondary">
            Sheets
          </Typography>
          <Typography variant="body1">
            {fileInfo.sheets_count} sheet{fileInfo.sheets_count !== 1 ? 's' : ''}
          </Typography>
        </Box>

        <Box>
          <Typography variant="body2" color="text.secondary">
            Status
          </Typography>
          <Chip
            label={fileInfo.processed ? 'Processed' : 'Processing...'}
            color={fileInfo.processed ? 'success' : 'warning'}
            size="small"
          />
        </Box>
      </Paper>

      {/* Sheets List */}
      <Paper elevation={2} sx={{ p: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
          <SheetIcon sx={{ mr: 1 }} />
          <Typography variant="h6">Sheets</Typography>
        </Box>

        <List dense>
          {fileInfo.sheets && fileInfo.sheets.map((sheet) => (
            <ListItem key={sheet.id} disablePadding>
              <ListItemButton
                selected={selectedSheet && selectedSheet.id === sheet.id}
                onClick={() => onSheetSelect(sheet)}
                sx={{ borderRadius: 1, mb: 1 }}
              >
                <ListItemIcon>
                  <DataIcon />
                </ListItemIcon>
                <ListItemText
                  primary={
                    <Typography variant="body2" noWrap>
                      {sheet.sheet_name}
                    </Typography>
                  }
                  secondary={
                    <Typography variant="caption" color="text.secondary">
                      {sheet.row_count.toLocaleString()} rows × {sheet.column_count} columns
                    </Typography>
                  }
                />
              </ListItemButton>
            </ListItem>
          ))}
        </List>
      </Paper>

      {/* Selected Sheet Details */}
      {selectedSheet && (
        <Paper elevation={2} sx={{ p: 2, mt: 3 }}>
          <Typography variant="h6" gutterBottom>
            Sheet Details: {selectedSheet.sheet_name}
          </Typography>

          <Divider sx={{ my: 2 }} />

          <Box sx={{ mb: 2 }}>
            <Typography variant="body2" color="text.secondary">
              Dimensions
            </Typography>
            <Typography variant="body1">
              {selectedSheet.row_count.toLocaleString()} rows × {selectedSheet.column_count} columns
            </Typography>
          </Box>

          {/* Columns Information */}
          <Accordion>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Typography variant="body2">
                Columns ({selectedSheet.column_count})
              </Typography>
            </AccordionSummary>
            <AccordionDetails>
              <List dense>
                {selectedSheet.columns_info && selectedSheet.columns_info.map((col, index) => (
                  <ListItem key={index}>
                    <ListItemText
                      primary={
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Typography variant="body2" sx={{ fontWeight: 'bold' }}>
                            {col.name}
                          </Typography>
                          <Chip
                            label={col.type}
                            size="small"
                            color={getDataTypeColor(col.type)}
                            variant="outlined"
                          />
                        </Box>
                      }
                      secondary={
                        <Box sx={{ mt: 0.5 }}>
                          <Typography variant="caption" display="block">
                            Unique: {col.unique_count} | Nulls: {col.null_count}
                          </Typography>
                          {col.sample_values && col.sample_values.length > 0 && (
                            <Typography variant="caption" color="text.secondary">
                              Sample: {col.sample_values.slice(0, 3).join(', ')}
                              {col.sample_values.length > 3 && '...'}
                            </Typography>
                          )}
                          {col.min !== undefined && col.max !== undefined && (
                            <Typography variant="caption" display="block" color="text.secondary">
                              Range: {col.min} - {col.max}
                              {col.mean !== undefined && ` (avg: ${col.mean.toFixed(2)})`}
                            </Typography>
                          )}
                        </Box>
                      }
                    />
                  </ListItem>
                ))}
              </List>
            </AccordionDetails>
          </Accordion>

          {/* Sample Data */}
          <Accordion>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Typography variant="body2">
                Sample Data
              </Typography>
            </AccordionSummary>
            <AccordionDetails>
              <Box sx={{ overflow: 'auto' }}>
                {selectedSheet.sample_data && selectedSheet.sample_data.length > 0 ? (
                  <table style={{ width: '100%', fontSize: '0.75rem', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#f5f5f5' }}>
                        {Object.keys(selectedSheet.sample_data[0]).map((key) => (
                          <th key={key} style={{ padding: '4px 8px', textAlign: 'left', border: '1px solid #ddd' }}>
                            {key}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {selectedSheet.sample_data.map((row, index) => (
                        <tr key={index}>
                          {Object.values(row).map((value, cellIndex) => (
                            <td key={cellIndex} style={{ padding: '4px 8px', border: '1px solid #ddd' }}>
                              {String(value || '').substring(0, 50)}
                              {String(value || '').length > 50 && '...'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    No sample data available
                  </Typography>
                )}
              </Box>
            </AccordionDetails>
          </Accordion>
        </Paper>
      )}
    </Box>
  );
};

export default FileInfoPanel;