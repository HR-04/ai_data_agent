import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Alert,
  CircularProgress,
  Chip,
  TextField,
  InputAdornment,
} from '@mui/material';
import {
  Search as SearchIcon,
} from '@mui/icons-material';
import { getSheetData, handleApiError } from '../services/api';

const DataTable = ({ sheetId }) => {
  const [data, setData] = useState([]);
  const [columns, setColumns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState({
    page: 0,
    per_page: 25,
    total_rows: 0,
    total_pages: 0,
  });
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (sheetId) {
      loadData(pagination.page + 1, pagination.per_page);
    }
  }, [sheetId]);

  const loadData = async (page = 1, perPage = 25) => {
    try {
      setLoading(true);
      const response = await getSheetData(sheetId, page, perPage);
      
      setData(response.data || []);
      setColumns(response.columns || []);
      setPagination({
        page: response.pagination.page - 1, // Material-UI uses 0-based indexing
        per_page: response.pagination.per_page,
        total_rows: response.pagination.total_rows,
        total_pages: response.pagination.total_pages,
      });
      setError(null);
    } catch (err) {
      const errorInfo = handleApiError(err);
      setError(errorInfo.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePageChange = (event, newPage) => {
    loadData(newPage + 1, pagination.per_page);
  };

  const handleRowsPerPageChange = (event) => {
    const newPerPage = parseInt(event.target.value, 10);
    loadData(1, newPerPage);
  };

  const filteredData = data.filter(row => {
    if (!searchTerm) return true;
    
    return Object.values(row).some(value => 
      String(value).toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  const formatCellValue = (value) => {
    if (value === null || value === undefined || value === '') {
      return <Typography variant="body2" sx={{ fontStyle: 'italic', color: 'text.disabled' }}>
        empty
      </Typography>;
    }
    
    if (typeof value === 'number') {
      return value.toLocaleString();
    }
    
    return String(value);
  };

  const getColumnType = (columnName) => {
    if (data.length === 0) return 'text';
    
    const firstValue = data[0][columnName];
    if (typeof firstValue === 'number') return 'number';
    if (firstValue instanceof Date) return 'date';
    return 'text';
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
      <Box sx={{ p: 3 }}>
        <Alert severity="error">{error}</Alert>
      </Box>
    );
  }

  if (columns.length === 0) {
    return (
      <Box sx={{ textAlign: 'center', py: 8 }}>
        <Typography variant="h6" color="text.secondary">
          No data available
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 2 }}>
      {/* Header with search */}
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 3, gap: 2 }}>
        <Typography variant="h6" sx={{ flexGrow: 1 }}>
          Data Preview
        </Typography>
        
        <Chip
          label={`${pagination.total_rows.toLocaleString()} rows`}
          color="primary"
          variant="outlined"
          size="small"
        />
        
        <TextField
          placeholder="Search in data..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          size="small"
          sx={{ minWidth: 200 }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon />
              </InputAdornment>
            ),
          }}
        />
      </Box>

      {/* Data Table */}
      <TableContainer component={Paper} elevation={1}>
        <Table stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell sx={{ minWidth: 50, fontWeight: 'bold', bgcolor: 'grey.50' }}>
                #
              </TableCell>
              {columns.map((column) => (
                <TableCell
                  key={column}
                  sx={{
                    minWidth: 120,
                    fontWeight: 'bold',
                    bgcolor: 'grey.50',
                  }}
                >
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 'bold' }}>
                      {column}
                    </Typography>
                    <Chip
                      label={getColumnType(column)}
                      size="small"
                      variant="outlined"
                      sx={{ mt: 0.5, height: 16, fontSize: '0.65rem' }}
                    />
                  </Box>
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredData.map((row, index) => (
              <TableRow
                key={index}
                hover
                sx={{
                  '&:nth-of-type(odd)': {
                    backgroundColor: 'action.hover',
                  },
                }}
              >
                <TableCell sx={{ fontWeight: 'bold', color: 'text.secondary' }}>
                  {pagination.page * pagination.per_page + index + 1}
                </TableCell>
                {columns.map((column) => (
                  <TableCell key={column} sx={{ maxWidth: 200 }}>
                    <Box sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {formatCellValue(row[column])}
                    </Box>
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Pagination */}
      <TablePagination
        component="div"
        count={pagination.total_rows}
        page={pagination.page}
        onPageChange={handlePageChange}
        rowsPerPage={pagination.per_page}
        onRowsPerPageChange={handleRowsPerPageChange}
        rowsPerPageOptions={[10, 25, 50, 100]}
        showFirstButton
        showLastButton
      />

      {/* Search Results Info */}
      {searchTerm && (
        <Box sx={{ mt: 2 }}>
          <Alert severity="info">
            Showing {filteredData.length} rows matching "{searchTerm}" out of {data.length} loaded rows.
            Note: Search is limited to currently loaded data page.
          </Alert>
        </Box>
      )}
    </Box>
  );
};

export default DataTable;